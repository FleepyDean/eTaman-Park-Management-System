"""Role-separated, database-grounded eTaman AI assistants."""
import json
import os
import urllib.error
import urllib.request

from django.db.models import Q
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods

from .authz import error_response, get_api_user, get_role, require_user, ROLE_ADMIN, ROLE_OFFICER
from .models import Taman

MAX_MESSAGE_LENGTH = 3000
MAX_HISTORY = 8


def _language(value):
    return 'English' if str(value or '').lower().startswith('en') else 'Bahasa Melayu'


def _park_context(message):
    """Retrieve relevant park facts from the database; never use frontend mock data."""
    qs = Taman.objects.all().prefetch_related('facility_records__facility_type')
    words = [w for w in ''.join(c if c.isalnum() or c.isspace() else ' ' for c in message).split() if len(w) > 2]
    if words:
        query = Q()
        for word in words[:8]:
            query |= Q(nama__icontains=word) | Q(lokasi__icontains=word) | Q(daerah__icontains=word) | Q(jenis__icontains=word) | Q(pbt__icontains=word)
        matched = qs.filter(query).distinct()
        if matched.exists():
            qs = matched
    parks = []
    for park in qs.order_by('nama')[:60]:
        facilities = []
        for record in park.facility_records.all()[:30]:
            facilities.append({
                'name': record.facility_type.nama,
                'quantity': record.quantity,
                'condition': record.condition,
                'last_inspected': record.last_inspected.isoformat() if record.last_inspected else None,
            })
        legacy = [name for enabled, name in [
            (park.tandas, 'Tandas'), (park.playground, 'Taman Permainan'),
            (park.parking, 'Tempat Letak Kereta'), (park.surau, 'Surau / Tempat Ibadat')
        ] if enabled]
        parks.append({
            'id': park.id, 'name': park.nama, 'address': park.lokasi,
            'district': park.daerah, 'park_type': park.jenis, 'pbt': park.pbt,
            'area_acre': str(park.keluasan) if park.keluasan is not None else None,
            'latitude': str(park.latitude) if park.latitude is not None else None,
            'longitude': str(park.longitude) if park.longitude is not None else None,
            'description': park.deskripsi or None,
            'available_facilities': legacy, 'facility_records': facilities,
            'has_boundary': bool(park.boundary_geojson),
        })
    return {'total_matching_records': qs.count(), 'records_in_context': len(parks), 'parks': parks}


def _call_gemini(system_instruction, user_prompt):
    api_key = os.getenv('GEMINI_API_KEY', '').strip()
    if not api_key:
        raise RuntimeError('GEMINI_API_KEY belum ditetapkan. Tambahkan API key pada fail .env backend.')
    model = os.getenv('GEMINI_MODEL', 'gemini-2.5-flash').strip()
    url = f'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}'
    payload = {
        'system_instruction': {'parts': [{'text': system_instruction}]},
        'contents': [{'role': 'user', 'parts': [{'text': user_prompt}]}],
        'generationConfig': {'temperature': 0.25, 'maxOutputTokens': 900},
    }
    request = urllib.request.Request(url, data=json.dumps(payload).encode(), headers={'Content-Type': 'application/json'}, method='POST')
    try:
        with urllib.request.urlopen(request, timeout=35) as response:
            result = json.loads(response.read().decode())
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode(errors='replace')[:500]
        raise RuntimeError(f'Gemini API menolak permintaan ({exc.code}): {detail}') from exc
    except urllib.error.URLError as exc:
        raise RuntimeError('Tidak dapat menyambung ke perkhidmatan AI. Semak sambungan internet pelayan.') from exc
    return ''.join(part.get('text', '') for part in result.get('candidates', [{}])[0].get('content', {}).get('parts', [])).strip()


@csrf_exempt
@require_http_methods(['POST'])
def api_public_chat(request):
    try:
        data = json.loads(request.body or '{}')
        message = str(data.get('message', '')).strip()
    except (ValueError, AttributeError):
        return error_response('Permintaan tidak sah.')
    if not message or len(message) > MAX_MESSAGE_LENGTH:
        return error_response('Sila masukkan soalan (maksimum 3,000 aksara).')
    language = _language(data.get('language'))
    context = _park_context(message)
    system = (
        f'You are eTaman Public Park Information Assistant. Reply in {language}. '
        'Answer park questions using ONLY the supplied eTaman database context. '
        'Never invent facilities, opening hours, fees, safety conditions, accessibility, or directions. '
        'If a fact is missing, say it is not recorded in eTaman. If no matching park is found, ask for a clearer park name or district. '
        'Do not reveal personal, account, staff, or internal administrative data. Be clear and helpful.'
    )
    history = data.get('history', []) if isinstance(data.get('history', []), list) else []
    history_text = '\n'.join(f"{str(item.get('role', 'user'))[:12]}: {str(item.get('content', ''))[:1200]}" for item in history[-MAX_HISTORY:] if isinstance(item, dict))
    prompt = f'DATABASE CONTEXT (JSON):\n{json.dumps(context, ensure_ascii=False)}\n\nRECENT CHAT:\n{history_text}\n\nUSER QUESTION:\n{message}'
    try:
        answer = _call_gemini(system, prompt)
        if not answer:
            raise RuntimeError('AI tidak memulangkan jawapan. Sila cuba lagi.')
        return JsonResponse({'success': True, 'answer': answer, 'source': 'etaman_database', 'records_considered': context['records_in_context']})
    except RuntimeError as exc:
        return error_response(str(exc), 503)


@csrf_exempt
@require_http_methods(['POST'])
@require_user
def api_admin_chat(request):
    user = get_api_user(request)
    if get_role(user) not in (ROLE_ADMIN, ROLE_OFFICER):
        return error_response('Akses chatbot pentadbir tidak dibenarkan.', 403)
    try:
        data = json.loads(request.body or '{}')
        message = str(data.get('message', '')).strip()
        import_context = data.get('import_context') or {}
    except (ValueError, AttributeError):
        return error_response('Permintaan tidak sah.')
    if not message or len(message) > MAX_MESSAGE_LENGTH:
        return error_response('Sila masukkan soalan (maksimum 3,000 aksara).')
    if not isinstance(import_context, dict):
        import_context = {}
    # Keep context bounded; do not accept file contents or arbitrary oversized payloads.
    import_context = {
        'file_name': str(import_context.get('file_name', ''))[:180],
        'total_rows': import_context.get('total_rows'),
        'parsed_rows': import_context.get('parsed_rows'),
        'issues': import_context.get('issues', [])[:80] if isinstance(import_context.get('issues', []), list) else [],
        'unmapped_columns': import_context.get('unmapped_columns', [])[:40] if isinstance(import_context.get('unmapped_columns', []), list) else [],
        'sheet_names': import_context.get('sheet_names', [])[:20] if isinstance(import_context.get('sheet_names', []), list) else [],
    }
    language = _language(data.get('language'))
    system = (
        f'You are eTaman Administrator Data Import Assistant. Reply in {language}. '
        'Analyse only the supplied import summary and validation details. Explain issues in plain language, '
        'refer to row numbers and field names when provided, and suggest safe corrections. '
        'Do not claim to have changed, saved, imported, or approved data. Never reveal secrets or API keys. '
        'If no import context is available, explain that the administrator should upload a file first.'
    )
    history = data.get('history', []) if isinstance(data.get('history', []), list) else []
    history_text = '\n'.join(f"{str(item.get('role', 'user'))[:12]}: {str(item.get('content', ''))[:1200]}" for item in history[-MAX_HISTORY:] if isinstance(item, dict))
    prompt = f'CURRENT IMPORT ANALYSIS (JSON):\n{json.dumps(import_context, ensure_ascii=False)}\n\nRECENT CHAT:\n{history_text}\n\nADMIN QUESTION:\n{message}'
    try:
        answer = _call_gemini(system, prompt)
        if not answer:
            raise RuntimeError('AI tidak memulangkan jawapan. Sila cuba lagi.')
        return JsonResponse({'success': True, 'answer': answer, 'source': 'import_analysis'})
    except RuntimeError as exc:
        return error_response(str(exc), 503)


@csrf_exempt
@require_http_methods(['POST'])
@require_user
def api_admin_generate(request):
    """Server-side Gemini helper for existing admin-only AI text-generation features."""
    user = get_api_user(request)
    if get_role(user) not in (ROLE_ADMIN, ROLE_OFFICER):
        return error_response('Akses AI tidak dibenarkan.', 403)
    try:
        data = json.loads(request.body or '{}')
        prompt = str(data.get('prompt', '')).strip()
    except (ValueError, AttributeError):
        return error_response('Permintaan tidak sah.')
    if not prompt or len(prompt) > 8000:
        return error_response('Arahan AI tidak sah atau terlalu panjang.')
    try:
        answer = _call_gemini(
            'You are an assistant for the eTaman park management system. Follow the requested output language and format. '
            'Use only facts supplied in the prompt; do not invent real-world park facts. Be concise and professional.',
            prompt,
        )
        return JsonResponse({'success': True, 'answer': answer})
    except RuntimeError as exc:
        return error_response(str(exc), 503)
