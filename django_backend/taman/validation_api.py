"""Server-side validation and duplicate/merge preview for AD2 imports."""
import json
from decimal import Decimal, InvalidOperation
from difflib import SequenceMatcher

from django.db.models import Q
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST
from django.http import JsonResponse

from .authz import error_response, get_api_user, get_role, require_user, ROLE_ADMIN, ROLE_OFFICER, can_manage_park
from .models import Taman

MAX_ROWS = 1000


def _text(value):
    return str(value or '').strip()


def _validate(record, row):
    issues = []
    def add(field, severity, message, suggestion):
        issues.append({'row': row, 'field': field, 'severity': severity, 'message': message, 'suggestion': suggestion})
    for field, label in [('nama', 'Nama Taman'), ('daerah', 'Daerah'), ('jenis', 'Jenis Taman'), ('PBT', 'PBT')]:
        if not _text(record.get(field)):
            add(field, 'error', f'{label} wajib diisi.', f'Isi {label.lower()} sebelum meneruskan.')
    if not _text(record.get('lokasi')):
        add('lokasi', 'warning', 'Alamat/lokasi belum diisi.', 'Tambah alamat jika maklumat tersedia.')
    for field, label, low, high in [('latitude', 'Latitud', -90, 90), ('longitude', 'Longitud', -180, 180)]:
        value = record.get(field)
        if value not in (None, ''):
            try:
                number = Decimal(str(value))
                if not number.is_finite() or number < low or number > high:
                    raise InvalidOperation
            except (InvalidOperation, ValueError, TypeError):
                add(field, 'error', f'{label} tidak sah atau di luar julat.', f'Gunakan nilai antara {low} hingga {high}.')
    value = record.get('keluasan')
    if value not in (None, ''):
        try:
            if Decimal(str(value)) <= 0: raise InvalidOperation
        except (InvalidOperation, ValueError, TypeError):
            add('keluasan', 'error', 'Keluasan mesti nombor positif.', 'Masukkan nilai keluasan dalam ekar.')
    if bool(record.get('latitude')) != bool(record.get('longitude')):
        add('coordinates', 'warning', 'Latitud dan longitud perlu dilengkapkan bersama.', 'Isi kedua-dua koordinat atau kosongkan kedua-duanya.')
    for index, facility in enumerate(record.get('facility_records') or []):
        try:
            if int(facility.get('quantity', 0)) < 1: raise ValueError
        except (ValueError, TypeError):
            add(f'facility_records[{index}].quantity', 'error', 'Kuantiti kemudahan mesti integer sekurang-kurangnya 1.', 'Masukkan kuantiti positif.')
        if facility.get('condition') not in ('Baik', 'Perlu Dibaiki', 'Rosak'):
            add(f'facility_records[{index}].condition', 'error', 'Keadaan kemudahan tidak sah.', 'Pilih Baik, Perlu Dibaiki atau Rosak.')
    return issues


@csrf_exempt
@require_POST
@require_user
def api_validate_import(request):
    user = get_api_user(request)
    if get_role(user) not in (ROLE_ADMIN, ROLE_OFFICER):
        return error_response('Akses tidak dibenarkan.', 403)
    try:
        data = json.loads(request.body or '{}')
        records = data.get('records', [])
        if not isinstance(records, list) or len(records) > MAX_ROWS:
            return error_response(f'Senarai rekod tidak sah. Maksimum {MAX_ROWS} rekod setiap semakan.')
    except (ValueError, AttributeError):
        return error_response('Data import tidak sah.')

    all_issues, duplicate_groups = [], []
    seen = {}
    for index, record in enumerate(records):
        if not isinstance(record, dict):
            all_issues.append({'row': index + 2, 'field': 'record', 'severity': 'error', 'message': 'Format rekod tidak sah.', 'suggestion': 'Semak baris Excel.'})
            continue
        issues = _validate(record, index + 2)
        all_issues.extend(issues)
        name = _text(record.get('nama')).casefold()
        district = _text(record.get('daerah')).casefold()
        if name:
            key = (name, district)
            if key in seen:
                duplicate_groups.append({'type': 'within_file', 'row': index + 2, 'matched_row': seen[key] + 2, 'name': _text(record.get('nama')), 'message': 'Nama taman dan daerah berulang dalam fail.'})
            else: seen[key] = index
            candidates = Taman.objects.filter(nama__iexact=_text(record.get('nama')))
            for park in candidates[:10]:
                if not can_manage_park(user, park):
                    continue
                ratio = SequenceMatcher(None, name, park.nama.casefold()).ratio()
                same_district = park.daerah.casefold() == district
                if same_district or ratio >= 0.86:
                    comparisons = []
                    for field, label, existing in [('nama', 'Nama Taman', park.nama), ('lokasi', 'Lokasi', park.lokasi), ('daerah', 'Daerah', park.daerah), ('keluasan', 'Keluasan', str(park.keluasan or '')), ('jenis', 'Jenis Taman', park.jenis), ('PBT', 'PBT', park.pbt), ('latitude', 'Latitud', str(park.latitude or '')), ('longitude', 'Longitud', str(park.longitude or ''))]:
                        incoming = _text(record.get(field))
                        if incoming and incoming != _text(existing):
                            comparisons.append({'field': label, 'existing': _text(existing) or '—', 'incoming': incoming})
                    duplicate_groups.append({'type': 'database', 'row': index + 2, 'park_id': park.id, 'existing_name': park.nama, 'existing_district': park.daerah, 'similarity': round(ratio, 2), 'differences': comparisons, 'message': 'Rekod mungkin sepadan dengan taman sedia ada.'})
    return JsonResponse({'success': True, 'checked': len(records), 'issues': all_issues, 'duplicates': duplicate_groups, 'summary': {'errors': sum(x['severity']=='error' for x in all_issues), 'warnings': sum(x['severity']=='warning' for x in all_issues), 'duplicates': len(duplicate_groups)}})
