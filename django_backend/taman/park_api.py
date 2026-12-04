"""New Park Profile and Mapping endpoints: facilities, quality, boundaries, map explorer, documents."""
import json
import os

from django.conf import settings
from django.db import transaction
from django.db.models import Exists, OuterRef, Q
from django.http import FileResponse, JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods

from .authz import (
    can_manage_park, error_response, get_api_user, is_admin, require_park_manager, require_user,
)
from .constants import LEGACY_FACILITIES, PBT_NAMES, normalize_pbt, pbt_full_name
from .models import Daerah, Facility, ParkFacility, Taman, TamanDocument
from .services import facilities, touch_park
from .services.completeness import PREFETCH, evaluate_park, has_valid_coordinates
from .services.geometry import (
    BoundaryError, check_district, geodesic_area_m2, parse_boundary, pin_inside, validate_boundary,
    verify_area,
)


def read_json(request):
    try:
        data = json.loads(request.body or b'{}')
    except ValueError:
        return None
    return data if isinstance(data, dict) else None


def get_park(pk):
    return Taman.objects.filter(pk=pk).first()


def boundary_error_response(exc):
    return error_response(' '.join(e['message'] for e in exc.errors), errors=exc.errors)


def apply_boundary(park, result, zoom_level=None):
    """Copy a validate_boundary() result (or None to remove the boundary) onto a park instance."""
    if result is None:
        park.boundary_geojson = park.boundary_area_m2 = park.center_point = park.zoom_level = None
        return
    park.boundary_geojson = result['boundary_geojson']
    park.boundary_area_m2 = result['boundary_area_m2']
    park.center_point = result['center_point']
    if isinstance(zoom_level, int) and not isinstance(zoom_level, bool) and 1 <= zoom_level <= 22:
        park.zoom_level = zoom_level


# --- Facilities (PARK-02) ---

def _facility_payload(park, include_internal):
    park = Taman.objects.prefetch_related('facility_records__facility_type').get(pk=park.pk)
    return {
        'success': True,
        'records': [facilities.serialize_record(r, include_internal) for r in park.facility_records.all()],
        'summary': facilities.summarize_park(park),
    }


@csrf_exempt
@require_http_methods(["GET", "POST"])
def api_park_facilities(request, pk):
    park = get_park(pk)
    if park is None:
        return error_response('Taman tidak ditemukan', 404)
    user = get_api_user(request)
    manager = user is not None and can_manage_park(user, park)
    if request.method == 'GET':
        return JsonResponse(_facility_payload(park, manager))

    if user is None:
        return error_response('Sila log masuk semula untuk meneruskan.', 401)
    if not manager:
        return error_response('Taman ini di luar bidang kuasa anda.', 403)
    data = read_json(request)
    if data is None:
        return error_response('JSON tidak sah')
    cleaned, errors = facilities.clean_record(data, park=park)
    if errors:
        return error_response(' '.join(errors), errors=errors)
    with transaction.atomic():
        record = ParkFacility.objects.create(taman=park, **cleaned)
        facilities.sync_legacy_flags(park)
        touch_park(park)
    return JsonResponse({**_facility_payload(park, True), 'id': record.id}, status=201)


@csrf_exempt
@require_http_methods(["PUT", "DELETE"])
@require_park_manager
def api_park_facility_item(request, pk, record_id):
    park = request.park
    record = park.facility_records.select_related('facility_type').filter(pk=record_id).first()
    if record is None:
        return error_response('Rekod kemudahan tidak ditemukan', 404)
    before = facilities.legacy_keys_with_records(park)
    with transaction.atomic():
        if request.method == 'DELETE':
            record.delete()
        else:
            data = read_json(request)
            if data is None:
                return error_response('JSON tidak sah')
            cleaned, errors = facilities.clean_record(data, park=park, existing=record)
            if errors:
                return error_response(' '.join(errors), errors=errors)
            for field, value in cleaned.items():
                setattr(record, field, value)
            record.save()
        facilities.sync_legacy_flags(park, removed_keys=before - facilities.legacy_keys_with_records(park))
        touch_park(park)
    return JsonResponse(_facility_payload(park, True))


def _filter_by_pbt(query, value):
    code = normalize_pbt(value)
    if code in PBT_NAMES:
        return query.filter(Q(pbt__iexact=code) | Q(pbt__iexact=PBT_NAMES[code]) | Q(pbt__iexact=pbt_full_name(code)))
    return query.filter(pbt__iexact=value.strip())


def scope_to_user(query, user):
    """Limit a Taman queryset to the parks a user may manage."""
    if is_admin(user):
        return query
    profile = getattr(user, 'profile', None)
    if profile and profile.pbt_code:
        return _filter_by_pbt(query, profile.pbt_code)
    if profile and profile.district:
        return query.filter(daerah__iexact=profile.district.nama)
    return query.none()


@require_http_methods(["GET"])
@require_user
def api_facility_aggregate(request):
    """Facility quantity/condition data for the Visualization and Analytics subsystem."""
    parks = scope_to_user(Taman.objects.all(), get_api_user(request))
    params = request.GET
    try:
        if params.get('taman'):
            parks = parks.filter(pk=int(params['taman']))
        type_id = int(params['facility_type']) if params.get('facility_type') else None
    except ValueError:
        return error_response('Parameter taman/facility_type mestilah nombor.')
    if params.get('daerah'):
        parks = parks.filter(daerah__iexact=params['daerah'])
    if params.get('pbt'):
        parks = _filter_by_pbt(parks, params['pbt'])
    condition = params.get('condition') or None
    if condition and condition not in ParkFacility.CONDITIONS:
        return error_response(f'condition mestilah salah satu daripada {", ".join(ParkFacility.CONDITIONS)}.')
    return JsonResponse({'success': True, 'data': facilities.aggregate(parks, type_id, condition)})


# --- Data quality (PARK-01) ---

@require_http_methods(["GET"])
@require_park_manager
def api_park_quality(request, pk):
    park = Taman.objects.prefetch_related(*PREFETCH).get(pk=pk)
    return JsonResponse({'success': True, 'data': evaluate_park(park)})


# --- Boundaries (PARK-04) ---

@csrf_exempt
@require_http_methods(["POST"])
@require_user
def api_validate_boundary(request):
    """Check a drawn polygon and compare its area, without saving anything."""
    data = read_json(request)
    if data is None:
        return error_response('JSON tidak sah')
    if data.get('taman_id'):
        park = get_park(data['taman_id']) if str(data['taman_id']).isdigit() else None
        if park is None:
            return error_response('Taman tidak ditemukan', 404)
        if not can_manage_park(get_api_user(request), park):
            return error_response('Taman ini di luar bidang kuasa anda.', 403)

    response = {'success': True, 'valid': False, 'errors': [], 'area_m2': None,
                'verification': None, 'district_check': None}
    latitude, longitude, daerah = data.get('latitude'), data.get('longitude'), data.get('daerah')
    try:
        keluasan = float(data['keluasan']) if data.get('keluasan') not in (None, '') else None
    except (TypeError, ValueError):
        keluasan = None
    try:
        _clean, polygon = parse_boundary(data.get('boundary_geojson'))
    except BoundaryError as exc:
        response['errors'] = exc.errors
        return JsonResponse(response)
    response['area_m2'] = round(geodesic_area_m2(polygon), 2)
    response['verification'] = verify_area(keluasan, response['area_m2'])
    try:
        result = validate_boundary(data.get('boundary_geojson'), latitude, longitude, daerah)
    except BoundaryError as exc:
        response['errors'] = exc.errors
        try:
            response['district_check'] = check_district(daerah, latitude, longitude)
            response['pin_inside'] = pin_inside(polygon, latitude, longitude)
        except (TypeError, ValueError):
            pass
        return JsonResponse(response)
    response.update(valid=True, pin_inside=True, district_check=result['district_check'])
    return JsonResponse(response)


@csrf_exempt
@require_http_methods(["PUT", "DELETE"])
@require_park_manager
def api_park_boundary(request, pk):
    park = request.park
    result, data = None, {}
    if request.method == 'PUT':
        data = read_json(request)
        if data is None:
            return error_response('JSON tidak sah')
        try:
            result = validate_boundary(data.get('boundary_geojson'), park.latitude, park.longitude, park.daerah)
        except BoundaryError as exc:
            return boundary_error_response(exc)
    apply_boundary(park, result, data.get('zoom_level'))
    park.save()
    park.refresh_from_db()
    return JsonResponse({
        'success': True,
        'boundary_geojson': park.boundary_geojson,
        'boundary_area_m2': str(park.boundary_area_m2) if park.boundary_area_m2 is not None else None,
        'center_point': park.center_point,
        'zoom_level': park.zoom_level,
        'verification': verify_area(park.keluasan, park.boundary_area_m2),
        'district_check': result['district_check'] if result else None,
    })


# --- Park Map Explorer (PARK-03) ---

def _cover_url(park):
    if park.main_cover_image:
        return park.main_cover_image.image.url
    images = list(park.images.all())
    if images:
        return images[0].image.url
    return park.image_url or None


def _parse_bbox(value):
    """bbox=minLng,minLat,maxLng,maxLat (GeoJSON order)."""
    parts = [float(p) for p in value.split(',')]
    if len(parts) != 4 or parts[0] > parts[2] or parts[1] > parts[3]:
        raise ValueError
    return parts


@require_http_methods(["GET"])
def api_map_parks(request):
    """Public, lightweight GeoJSON of park locations. Filters combine with AND."""
    params = request.GET
    query = Taman.objects.all()
    if params.get('daerah'):
        query = query.filter(daerah__iexact=params['daerah'].strip())
    if params.get('jenis'):
        query = query.filter(jenis__iexact=params['jenis'].strip())
    if params.get('pbt'):
        query = _filter_by_pbt(query, params['pbt'])
    try:
        type_ids = [int(v) for v in params.getlist('facility') if v]
        bbox = _parse_bbox(params['bbox']) if params.get('bbox') else None
    except ValueError:
        return error_response('Parameter facility atau bbox tidak sah.')

    types = Facility.objects.in_bulk(type_ids)
    for type_id in type_ids:
        has_record = Q(Exists(ParkFacility.objects.filter(taman=OuterRef('pk'), facility_type_id=type_id)))
        facility_type = types.get(type_id)
        if facility_type and facility_type.legacy_key in LEGACY_FACILITIES:
            has_record |= Q(**{facility_type.legacy_key: True})
        query = query.filter(has_record)

    if bbox:
        query = query.filter(longitude__gte=bbox[0], latitude__gte=bbox[1],
                             longitude__lte=bbox[2], latitude__lte=bbox[3])

    features, without_coordinates = [], 0
    for park in query.select_related('main_cover_image').prefetch_related('images').order_by('nama'):
        if not has_valid_coordinates(park):
            without_coordinates += 1
            continue
        features.append({
            'type': 'Feature',
            'geometry': {'type': 'Point', 'coordinates': [float(park.longitude), float(park.latitude)]},
            'properties': {
                'id': park.id, 'nama': park.nama, 'daerah': park.daerah, 'jenis': park.jenis, 'pbt': park.pbt,
                'keluasan': str(park.keluasan) if park.keluasan is not None else None,
                'image_url': _cover_url(park),
            },
        })
    return JsonResponse({
        'success': True,
        'type': 'FeatureCollection',
        'features': features,
        'meta': {
            'count': len(features) + without_coordinates,
            'mapped': len(features),
            'without_coordinates': without_coordinates,
        },
    })


@require_http_methods(["GET"])
def api_map_filters(request):
    """Options for the explorer filters: master data plus values present on park records."""
    parks = Taman.objects.all()
    districts = set(Daerah.objects.filter(status='Active').values_list('nama', flat=True))
    districts.update(d for d in parks.values_list('daerah', flat=True) if d)
    pbts = {}
    for value in parks.values_list('pbt', flat=True):
        if value.strip():
            code = normalize_pbt(value)
            pbts[code] = pbt_full_name(code) if code in PBT_NAMES else value.strip()
    used_types = ParkFacility.objects.values_list('facility_type_id', flat=True)
    types = Facility.objects.filter(Q(status='Active') | Q(pk__in=used_types))
    return JsonResponse({
        'success': True,
        'daerah': sorted(districts),
        'jenis': sorted({j for j in parks.values_list('jenis', flat=True) if j}),
        'pbt': sorted(({'value': k if k in PBT_NAMES else v, 'label': v} for k, v in pbts.items()),
                      key=lambda p: p['label']),
        'facilities': [{'id': f.id, 'nama': f.nama} for f in types.order_by('nama')],
    })


# --- Official documents (UC035) ---

OLE_MAGIC = b'\xd0\xcf\x11\xe0'
DOCUMENT_SIGNATURES = {
    '.pdf': b'%PDF', '.doc': OLE_MAGIC, '.xls': OLE_MAGIC, '.docx': b'PK\x03\x04', '.xlsx': b'PK\x03\x04',
}


def serialize_document(document):
    return {
        'id': document.id,
        'title': document.title,
        'original_name': document.original_name,
        'size': document.size,
        'is_public': document.is_public,
        'uploaded_at': document.uploaded_at.isoformat(),
    }


@csrf_exempt
@require_http_methods(["GET", "POST"])
def api_park_documents(request, pk):
    park = get_park(pk)
    if park is None:
        return error_response('Taman tidak ditemukan', 404)
    user = get_api_user(request)
    manager = user is not None and can_manage_park(user, park)
    if request.method == 'GET':
        documents = park.documents.all() if manager else park.documents.filter(is_public=True)
        return JsonResponse({'success': True, 'can_manage': manager,
                             'data': [serialize_document(d) for d in documents]})

    if user is None:
        return error_response('Sila log masuk semula untuk meneruskan.', 401)
    if not manager:
        return error_response('Taman ini di luar bidang kuasa anda.', 403)
    upload = request.FILES.get('file')
    if upload is None:
        return error_response('Tiada fail dokumen disediakan')
    name = os.path.basename(upload.name)
    extension = os.path.splitext(name)[1].lower()
    signature = DOCUMENT_SIGNATURES.get(extension)
    if signature is None:
        return error_response('Jenis fail tidak dibenarkan. Gunakan PDF, Word atau Excel.')
    if upload.size > settings.PARK_DOCUMENT_MAX_BYTES:
        return error_response(f'Saiz dokumen melebihi {settings.PARK_DOCUMENT_MAX_BYTES // (1024 * 1024)}MB.')
    head = upload.read(len(signature))
    upload.seek(0)
    if head != signature:
        return error_response('Kandungan fail tidak sepadan dengan jenis fail.')
    title = (request.POST.get('title') or '').strip() or os.path.splitext(name)[0]
    document = TamanDocument.objects.create(
        taman=park, title=title[:200], file=upload, original_name=name[:255], size=upload.size,
        is_public=request.POST.get('is_public') in ('1', 'true', 'on'), uploaded_by=user,
    )
    touch_park(park)
    return JsonResponse({'success': True, 'data': serialize_document(document)}, status=201)


@csrf_exempt
@require_http_methods(["DELETE"])
@require_park_manager
def api_delete_document(request, pk, document_id):
    document = request.park.documents.filter(pk=document_id).first()
    if document is None:
        return error_response('Dokumen tidak ditemukan', 404)
    document.file.delete(save=False)
    document.delete()
    touch_park(request.park)
    return JsonResponse({'success': True})


@require_http_methods(["GET"])
def api_download_document(request, pk, document_id):
    document = TamanDocument.objects.select_related('taman').filter(pk=document_id, taman_id=pk).first()
    if document is None:
        return error_response('Dokumen tidak ditemukan', 404)
    if not document.is_public:
        user = get_api_user(request)
        if user is None:
            return error_response('Sila log masuk untuk memuat turun dokumen ini.', 401)
        if not can_manage_park(user, document.taman):
            return error_response('Dokumen ini di luar bidang kuasa anda.', 403)
    try:
        handle = document.file.open('rb')
    except FileNotFoundError:
        return error_response('Fail dokumen tidak ditemukan pada pelayan.', 404)
    return FileResponse(handle, as_attachment=True, filename=document.original_name)
