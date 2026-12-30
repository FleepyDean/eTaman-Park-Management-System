from datetime import date
from decimal import Decimal, InvalidOperation
import json
from django.db import transaction
from django.http import JsonResponse
from django.views.decorators.http import require_http_methods
from django.views.decorators.csrf import csrf_exempt
from .authz import (
    can_manage_park, error_response, get_api_user, get_role, jurisdiction_allows,
    require_park_manager, require_user,
)
from .constants import LEGACY_FACILITIES, pbt_full_name
from .models import FilterPreset, Taman, TamanImage, UserDashboardLayout
from .park_api import apply_boundary, boundary_error_response, read_json, scope_to_user
from .services import facilities, touch_park
from .services.completeness import PREFETCH, evaluate_park
from .services.geometry import BoundaryError, validate_boundary

QUALITY_PARAMS = ('sort', 'min_score', 'max_score', 'incomplete')


def get_absolute_image_url(request, image_path):
    """Build image URL. Returns a relative /media/ path so the browser resolves
    it through the frontend Nginx proxy, avoiding mixed-content or host issues."""
    if not image_path:
        return None
    return image_path


def serialize_taman(taman, request=None, detail=True, legacy_types=None, quality=None):
    """Convert Taman instance to dictionary.

    Facility remarks and the data-quality report are added only when the requester
    may manage this park. `detail=False` leaves out the boundary polygon.
    """
    images = taman.images.all()
    serialized_images = []
    
    for img in images:
        image_url = img.image.url
        if request:
            image_url = get_absolute_image_url(request, image_url)
        serialized_images.append({
            'id': img.id,
            'url': image_url,
            'caption': img.caption,
            'is_main_cover': img.is_main_cover,
        })
    
    user = get_api_user(request) if request else None
    manager = user is not None and can_manage_park(user, taman)

    data = {
        'id': taman.id,
        'nama': taman.nama,
        'lokasi': taman.lokasi,
        'daerah': taman.daerah,
        'keluasan': str(taman.keluasan) if taman.keluasan else None,
        'jenis': taman.jenis,
        'PBT': taman.pbt,
        'latitude': str(taman.latitude) if taman.latitude is not None else None,
        'longitude': str(taman.longitude) if taman.longitude is not None else None,
        'kemudahan': {
            'tandas': taman.tandas,
            'playground': taman.playground,
            'parking': taman.parking,
            'surau': taman.surau,
        },
        'deskripsi': taman.deskripsi,
        'image_url': taman.image_url,
        'images': serialized_images,
        'main_cover_id': taman.main_cover_image.id if taman.main_cover_image else None,
        'created_at': taman.created_at.isoformat(),
        'updated_at': taman.updated_at.isoformat(),
        'facility_records': [facilities.serialize_record(r, manager) for r in taman.facility_records.all()],
        'facility_summary': facilities.summarize_park(taman, legacy_types),
        'has_boundary': bool(taman.boundary_geojson),
        'can_manage': manager,
    }
    if detail:
        data.update({
            'boundary_geojson': taman.boundary_geojson,
            'boundary_area_m2': str(taman.boundary_area_m2) if taman.boundary_area_m2 is not None else None,
            'center_point': taman.center_point,
            'zoom_level': taman.zoom_level,
        })
    if manager:
        data['quality'] = quality or evaluate_park(taman)
    return data


def with_relations(query):
    return query.select_related('main_cover_image').prefetch_related(*PREFETCH, 'facility_records__facility_type')


def reload_taman(pk):
    return with_relations(Taman.objects.all()).get(pk=pk)


@require_http_methods(["GET"])
def api_list_taman(request):
    """Get all taman with optional filtering"""
    query = Taman.objects.all()
    
    # Filter by search
    search = request.GET.get('search', '').strip()
    if search:
        query = query.filter(nama__icontains=search) | query.filter(lokasi__icontains=search)
    
    # Filter by daerah
    daerah = request.GET.get('daerah', '').strip()
    if daerah:
        query = query.filter(daerah=daerah)
    
    # Filter by jenis
    jenis = request.GET.get('jenis', '').strip()
    if jenis:
        query = query.filter(jenis=jenis)
    
    # Filter by facilities
    for facility in ('tandas', 'playground', 'parking', 'surau'):
        if request.GET.get(facility) == '1':
            query = query.filter(**{facility: True})

    # Visualization and Analytics subsystem (VIS-03): area and update-date filters.
    area_min = request.GET.get('min_area', '').strip()
    area_max = request.GET.get('max_area', '').strip()

    if area_min or area_max:
        try:
            min_value = Decimal(area_min) if area_min else None
            max_value = Decimal(area_max) if area_max else None
        except (InvalidOperation, ValueError):
            return error_response('min_area dan max_area mestilah nombor yang sah.')

        if any(
            value is not None and (not value.is_finite() or value < 0)
            for value in (min_value, max_value)
        ):
            return error_response('min_area dan max_area mestilah nombor positif yang sah.')

        if (
            min_value is not None
            and max_value is not None
            and min_value > max_value
        ):
            return error_response('min_area tidak boleh lebih besar daripada max_area.')

        if min_value is not None:
            query = query.filter(keluasan__gte=min_value)
        if max_value is not None:
            query = query.filter(keluasan__lte=max_value)

    updated_from = request.GET.get('updated_from', '').strip()
    updated_to = request.GET.get('updated_to', '').strip()

    for label, value in (('updated_from', updated_from), ('updated_to', updated_to)):
        if value:
            try:
                date.fromisoformat(value)
            except ValueError:
                return error_response(f'{label} mestilah tarikh yang sah (YYYY-MM-DD).')

    if updated_from and updated_to and updated_from > updated_to:
        return error_response('updated_from tidak boleh lewat daripada updated_to.')
    if updated_from:
        query = query.filter(updated_at__date__gte=updated_from)
    if updated_to:
        query = query.filter(updated_at__date__lte=updated_to)
    
    # Completeness sorting and filtering are only for users who manage parks (PARK-01).
    use_quality = any(request.GET.get(p) for p in QUALITY_PARAMS)
    user = get_api_user(request)
    if use_quality:
        if user is None:
            return error_response('Sila log masuk untuk menapis mengikut skor kelengkapan.', 401)
        if get_role(user) is None:
            return error_response('Anda tidak dibenarkan melihat skor kelengkapan.', 403)
        query = scope_to_user(query, user)
        try:
            min_score = int(request.GET.get('min_score') or 0)
            max_score = int(request.GET.get('max_score') or 100)
        except ValueError:
            return error_response('min_score dan max_score mestilah nombor.')

    parks = list(with_relations(query.order_by('nama')))
    reports = {}
    if use_quality:
        reports = {p.pk: evaluate_park(p) for p in parks}
        parks = [p for p in parks if min_score <= reports[p.pk]['score'] <= max_score]
        if request.GET.get('incomplete') == '1':
            parks = [p for p in parks if not reports[p.pk]['is_complete']]
        if request.GET.get('sort') == 'completeness':
            parks.sort(key=lambda p: reports[p.pk]['score'], reverse=request.GET.get('order') == 'desc')

    legacy_types = facilities.legacy_type_map()
    tamans = [serialize_taman(p, request, detail=False, legacy_types=legacy_types, quality=reports.get(p.pk))
              for p in parks]

    return JsonResponse({
        'success': True,
        'data': tamans,
        'count': len(tamans)
    })


@require_http_methods(["GET"])
def api_get_taman(request, pk):
    """Get a single taman by ID"""
    try:
        taman = reload_taman(pk)
        return JsonResponse({
            'success': True,
            'data': serialize_taman(taman, request)
        })
    except Taman.DoesNotExist:
        return JsonResponse({
            'success': False,
            'error': 'Taman tidak ditemukan'
        }, status=404)


@csrf_exempt
@require_http_methods(["POST"])
@require_user
def api_create_taman(request):
    """Create a new taman, optionally with facility records and a boundary"""
    try:
        data = json.loads(request.body)
        user = get_api_user(request)

        # Handle both nested kemudahan object and flat facility fields
        kemudahan = data.get('kemudahan')
        source = kemudahan if isinstance(kemudahan, dict) else data

        pbt = data.get('PBT') or ''
        profile = getattr(user, 'profile', None)
        if not pbt and profile and profile.pbt_code and get_role(user) == 'PBT_OFFICER':
            pbt = pbt_full_name(profile.pbt_code)
        if not jurisdiction_allows(user, pbt, data.get('daerah', '')):
            return error_response('Anda hanya boleh mendaftarkan taman dalam bidang kuasa PBT anda.', 403)

        cleaned = None
        if 'facility_records' in data:
            cleaned = facilities.clean_record_set(data['facility_records'])
        boundary = None
        if data.get('boundary_geojson'):
            boundary = validate_boundary(data['boundary_geojson'], data.get('latitude'),
                                         data.get('longitude'), data.get('daerah', ''))

        with transaction.atomic():
            taman = Taman(
                nama=data.get('nama', ''),
                lokasi=data.get('lokasi', ''),
                daerah=data.get('daerah', ''),
                keluasan=data.get('keluasan') or None,
                jenis=data.get('jenis', ''),
                pbt=pbt,
                latitude=data.get('latitude') or None,
                longitude=data.get('longitude') or None,
                deskripsi=data.get('deskripsi', ''),
                image_url=data.get('image_url', ''),
                **{key: bool(source.get(key, False)) for key in LEGACY_FACILITIES},
            )
            if boundary:
                apply_boundary(taman, boundary, data.get('zoom_level'))
            taman.save()
            if cleaned is not None:
                facilities.replace_records(taman, cleaned, explicit_availability=source)

        return JsonResponse({
            'success': True,
            'data': serialize_taman(reload_taman(taman.pk), request),
            'id': taman.id
        }, status=201)
    except facilities.FacilityValidationError as e:
        return error_response(' '.join(e.errors), errors=e.errors)
    except BoundaryError as e:
        return boundary_error_response(e)
    except Exception as e:
        return error_response(str(e))


def _coordinate(value):
    try:
        return None if value in (None, '') else round(float(value), 7)
    except (TypeError, ValueError):
        return value


@csrf_exempt
@require_http_methods(["PUT"])
@require_park_manager
def api_update_taman(request, pk):
    """Update an existing taman, optionally with facility records and a boundary"""
    try:
        taman = request.park
        data = json.loads(request.body)
        before_position = (_coordinate(taman.latitude), _coordinate(taman.longitude))
        before_daerah = taman.daerah

        taman.nama = data.get('nama', taman.nama)
        taman.lokasi = data.get('lokasi', taman.lokasi)
        taman.daerah = data.get('daerah', taman.daerah)
        if 'keluasan' in data:
            taman.keluasan = data.get('keluasan') or None
        taman.jenis = data.get('jenis', taman.jenis)
        taman.pbt = data.get('PBT', taman.pbt)
        if 'latitude' in data:
            taman.latitude = data.get('latitude') or None
        if 'longitude' in data:
            taman.longitude = data.get('longitude') or None

        # Handle both nested kemudahan object and flat facility fields
        kemudahan = data.get('kemudahan')
        source = kemudahan if isinstance(kemudahan, dict) else data
        for key in LEGACY_FACILITIES:
            if key in source:
                setattr(taman, key, bool(source[key]))

        taman.deskripsi = data.get('deskripsi', taman.deskripsi)
        taman.image_url = data.get('image_url', taman.image_url)

        # An officer may not move a park out of their own jurisdiction.
        if not jurisdiction_allows(get_api_user(request), taman.pbt, taman.daerah):
            return error_response('Perubahan ini akan memindahkan taman ke luar bidang kuasa anda.', 403)

        cleaned = None
        if 'facility_records' in data:
            cleaned = facilities.clean_record_set(data['facility_records'], park=taman)

        if 'boundary_geojson' in data:
            boundary = None
            if data['boundary_geojson']:
                boundary = validate_boundary(data['boundary_geojson'], taman.latitude, taman.longitude, taman.daerah)
            apply_boundary(taman, boundary, data.get('zoom_level'))
        elif taman.boundary_geojson and (
                before_position != (_coordinate(taman.latitude), _coordinate(taman.longitude))
                or before_daerah != taman.daerah):
            # Moving the pin must not leave it outside the saved boundary or district.
            validate_boundary(taman.boundary_geojson, taman.latitude, taman.longitude, taman.daerah)

        with transaction.atomic():
            taman.save()
            if cleaned is not None:
                facilities.replace_records(taman, cleaned, explicit_availability=source)
            else:
                facilities.sync_legacy_flags(taman)

        return JsonResponse({
            'success': True,
            'data': serialize_taman(reload_taman(taman.pk), request)
        })
    except facilities.FacilityValidationError as e:
        return error_response(' '.join(e.errors), errors=e.errors)
    except BoundaryError as e:
        return boundary_error_response(e)
    except Exception as e:
        return error_response(str(e))


@csrf_exempt
@require_http_methods(["DELETE"])
@require_park_manager
def api_delete_taman(request, pk):
    """Delete a taman"""
    try:
        taman = Taman.objects.get(id=pk)
        taman.delete()
        return JsonResponse({
            'success': True,
            'message': 'Taman telah dihapus'
        })
    except Taman.DoesNotExist:
        return JsonResponse({
            'success': False,
            'error': 'Taman tidak ditemukan'
        }, status=404)
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=400)


@csrf_exempt
@require_http_methods(["POST"])
@require_park_manager
def api_upload_image(request, pk):
    """Upload multiple images for a taman"""
    try:
        taman = Taman.objects.get(id=pk)
        files = request.FILES.getlist('images')
        
        if not files:
            return JsonResponse({
                'success': False,
                'error': 'Tiada fail gambar disediakan'
            }, status=400)
        
        uploaded_images = []
        for file in files:
            img = TamanImage.objects.create(
                taman=taman,
                image=file,
                caption=request.POST.get('caption', '')
            )
            uploaded_images.append({
                'id': img.id,
                'url': img.image.url,
                'caption': img.caption,
                'is_main_cover': img.is_main_cover,
            })
        
        touch_park(taman)
        return JsonResponse({
            'success': True,
            'images': uploaded_images
        }, status=201)
    except Taman.DoesNotExist:
        return JsonResponse({
            'success': False,
            'error': 'Taman tidak ditemukan'
        }, status=404)
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=400)


@csrf_exempt
@require_http_methods(["DELETE"])
@require_park_manager
def api_delete_image(request, pk, image_id):
    """Delete an image from taman"""
    try:
        taman = Taman.objects.get(id=pk)
        image = TamanImage.objects.get(id=image_id, taman=taman)
        
        # If this was the main cover, unset it
        if image.is_main_cover:
            taman.main_cover_image = None
            taman.save()
        
        image.delete()
        touch_park(taman)
        return JsonResponse({
            'success': True,
            'message': 'Gambar telah dihapus'
        })
    except (Taman.DoesNotExist, TamanImage.DoesNotExist):
        return JsonResponse({
            'success': False,
            'error': 'Taman atau gambar tidak ditemukan'
        }, status=404)
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=400)


@csrf_exempt
@require_http_methods(["POST"])
@require_park_manager
def api_set_main_cover(request, pk, image_id):
    """Set an image as main cover for taman"""
    try:
        taman = Taman.objects.get(id=pk)
        image = TamanImage.objects.get(id=image_id, taman=taman)
        
        # Unset previous main cover
        TamanImage.objects.filter(taman=taman, is_main_cover=True).update(is_main_cover=False)
        
        # Set new main cover
        image.is_main_cover = True
        image.save()
        taman.main_cover_image = image
        taman.save()
        
        return JsonResponse({
            'success': True,
            'data': serialize_taman(reload_taman(taman.pk), request)
        })
    except (Taman.DoesNotExist, TamanImage.DoesNotExist):
        return JsonResponse({
            'success': False,
            'error': 'Taman atau gambar tidak ditemukan'
        }, status=404)
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=400)

# =====================================================================
# Visualization and Analytics subsystem (VIS-01 and VIS-03)
# =====================================================================

DEFAULT_WIDGETS = [
    {'widget_key': 'park_stats', 'position': 0, 'is_visible': True},
    {'widget_key': 'facility_dist', 'position': 1, 'is_visible': True},
    {'widget_key': 'district_overview', 'position': 2, 'is_visible': True},
]


@csrf_exempt
@require_http_methods(["GET"])
@require_user
def api_dashboard_layout(request):
    """Return the current user's dashboard widget order and visibility."""
    user = get_api_user(request)
    rows = UserDashboardLayout.objects.filter(user=user).order_by('position', 'id')
    layout = [
        {
            'widget_key': row.widget_key,
            'position': row.position,
            'is_visible': row.is_visible,
        }
        for row in rows
    ]
    return JsonResponse({'success': True, 'data': layout or DEFAULT_WIDGETS})


@csrf_exempt
@require_http_methods(["PUT"])
@require_user
def api_dashboard_layout_save(request):
    """Replace the current user's dashboard layout.

    Expected body:
    {"widgets": [{"widget_key": "park_stats", "position": 0,
                  "is_visible": true}]}
    """
    data = read_json(request)
    if data is None or not isinstance(data, dict) or not isinstance(data.get('widgets'), list):
        return error_response('Widgets tidak sah.')

    widgets = []
    seen_keys = set()

    for index, item in enumerate(data['widgets']):
        if not isinstance(item, dict):
            return error_response('Format widget tidak sah.')

        key = (item.get('widget_key') or '').strip()
        if not key or len(key) > 60:
            return error_response('widget_key tidak sah.')
        if key in seen_keys:
            return error_response('widget_key tidak boleh berulang.')
        seen_keys.add(key)

        position = item.get('position')
        if isinstance(position, bool) or not isinstance(position, int) or position < 0:
            position = index

        widgets.append((key, position, bool(item.get('is_visible', True))))

    user = get_api_user(request)
    with transaction.atomic():
        UserDashboardLayout.objects.filter(user=user).delete()
        UserDashboardLayout.objects.bulk_create([
            UserDashboardLayout(
                user=user,
                widget_key=key,
                position=position,
                is_visible=visible,
            )
            for key, position, visible in widgets
        ])

    return JsonResponse({
        'success': True,
        'data': [
            {
                'widget_key': key,
                'position': position,
                'is_visible': visible,
            }
            for key, position, visible in widgets
        ],
    })


@csrf_exempt
@require_http_methods(["GET", "POST"])
@require_user
def api_filter_presets(request):
    """List the current user's saved presets (GET) or create/update one (POST)."""
    user = get_api_user(request)

    if request.method == "GET":
        rows = FilterPreset.objects.filter(user=user)
        return JsonResponse({
            'success': True,
            'data': [
                {
                    'id': row.id,
                    'name': row.name,
                    'criteria': row.criteria,
                    'created_at': row.created_at.isoformat(),
                }
                for row in rows
            ],
        })

    data = read_json(request)
    if data is None or not isinstance(data, dict):
        return error_response('JSON tidak sah.')

    name = (data.get('name') or '').strip()
    criteria = data.get('criteria')

    if not name or len(name) > 120:
        return error_response('Nama preset diperlukan (maksimum 120 aksara).')
    if not isinstance(criteria, dict):
        return error_response('Kriteria preset mesti objek JSON.')

    existing = FilterPreset.objects.filter(user=user, name=name).first()
    if existing:
        existing.criteria = criteria
        existing.save(update_fields=['criteria'])
        return JsonResponse({
            'success': True,
            'data': {
                'id': existing.id,
                'name': existing.name,
                'criteria': existing.criteria,
            },
        })

    row = FilterPreset.objects.create(user=user, name=name, criteria=criteria)
    return JsonResponse({
        'success': True,
        'data': {
            'id': row.id,
            'name': row.name,
            'criteria': row.criteria,
        },
    }, status=201)


@csrf_exempt
@require_http_methods(["DELETE"])
@require_user
def api_filter_preset_delete(request, pk):
    """Delete one saved filter preset belonging to the current user."""
    deleted, _ = FilterPreset.objects.filter(
        pk=pk,
        user=get_api_user(request),
    ).delete()

    if not deleted:
        return error_response('Preset tidak ditemukan.', 404)

    return JsonResponse({'success': True})

