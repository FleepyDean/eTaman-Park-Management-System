import json
<<<<<<< Updated upstream
=======
from datetime import date
from decimal import Decimal, InvalidOperation
from django.db import transaction
>>>>>>> Stashed changes
from django.http import JsonResponse
from django.views.decorators.http import require_http_methods
from django.views.decorators.csrf import csrf_exempt
from django.urls import reverse
from .models import Taman, TamanImage


def get_absolute_image_url(request, image_path):
    """Build absolute URL for image"""
    if not image_path:
        return None
    base_url = request.build_absolute_uri('/').rstrip('/')
    return f"{base_url}{image_path}"


def serialize_taman(taman, request=None):
    """Convert Taman instance to dictionary"""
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
    
    return {
        'id': taman.id,
        'nama': taman.nama,
        'lokasi': taman.lokasi,
        'daerah': taman.daerah,
        'keluasan': str(taman.keluasan) if taman.keluasan else None,
        'jenis': taman.jenis,
        'PBT': taman.pbt,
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
    }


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
<<<<<<< Updated upstream
=======

    # Visualization and Analytics subsystem (VIS-03): keluasan & tarikh kemas kini
    area_min = request.GET.get('min_area', '').strip()
    area_max = request.GET.get('max_area', '').strip()
    if area_min or area_max:
        try:
            values = [Decimal(v) for v in (area_min, area_max) if v]
        except InvalidOperation:
            return error_response('min_area dan max_area mestilah nombor yang sah.')
        if any(v < 0 for v in values):
            return error_response('min_area dan max_area tidak boleh negatif.')
        if area_min and area_max and values[0] > values[1]:
            return error_response('min_area tidak boleh lebih besar daripada max_area.')
        if area_min:
            query = query.filter(keluasan__gte=values[0])
        if area_max:
            query = query.filter(keluasan__lte=values[1])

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
>>>>>>> Stashed changes
    
    taman_list = list(query.order_by('nama').values())
    tamans = [serialize_taman(t, request) for t in query.order_by('nama')]
    
    return JsonResponse({
        'success': True,
        'data': tamans,
        'count': len(tamans)
    })


@require_http_methods(["GET"])
def api_get_taman(request, pk):
    """Get a single taman by ID"""
    try:
        taman = Taman.objects.get(id=pk)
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
def api_create_taman(request):
    """Create a new taman"""
    try:
        data = json.loads(request.body)
        
        # Handle both nested kemudahan object and flat facility fields
        kemudahan = data.get('kemudahan', {})
        tandas = kemudahan.get('tandas') if isinstance(kemudahan, dict) else data.get('tandas', False)
        playground = kemudahan.get('playground') if isinstance(kemudahan, dict) else data.get('playground', False)
        parking = kemudahan.get('parking') if isinstance(kemudahan, dict) else data.get('parking', False)
        surau = kemudahan.get('surau') if isinstance(kemudahan, dict) else data.get('surau', False)
        
        taman = Taman.objects.create(
            nama=data.get('nama', ''),
            lokasi=data.get('lokasi', ''),
            daerah=data.get('daerah', ''),
            keluasan=data.get('keluasan') or None,
            jenis=data.get('jenis', ''),
            pbt=data.get('PBT', ''),
            tandas=tandas,
            playground=playground,
            parking=parking,
            surau=surau,
            deskripsi=data.get('deskripsi', ''),
            image_url=data.get('image_url', ''),
        )
        
        return JsonResponse({
            'success': True,
            'data': serialize_taman(taman, request),
            'id': taman.id
        }, status=201)
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=400)


@csrf_exempt
@require_http_methods(["PUT"])
def api_update_taman(request, pk):
    """Update an existing taman"""
    try:
        taman = Taman.objects.get(id=pk)
        data = json.loads(request.body)
        
        taman.nama = data.get('nama', taman.nama)
        taman.lokasi = data.get('lokasi', taman.lokasi)
        taman.daerah = data.get('daerah', taman.daerah)
        if 'keluasan' in data:
            taman.keluasan = data.get('keluasan') or None
        taman.jenis = data.get('jenis', taman.jenis)
        taman.pbt = data.get('PBT', taman.pbt)
        
        # Handle both nested kemudahan object and flat facility fields
        kemudahan = data.get('kemudahan', {})
        if isinstance(kemudahan, dict):
            taman.tandas = kemudahan.get('tandas', taman.tandas)
            taman.playground = kemudahan.get('playground', taman.playground)
            taman.parking = kemudahan.get('parking', taman.parking)
            taman.surau = kemudahan.get('surau', taman.surau)
        else:
            # Use flat fields if kemudahan is not a dict
            taman.tandas = data.get('tandas', taman.tandas)
            taman.playground = data.get('playground', taman.playground)
            taman.parking = data.get('parking', taman.parking)
            taman.surau = data.get('surau', taman.surau)
        
        taman.deskripsi = data.get('deskripsi', taman.deskripsi)
        taman.image_url = data.get('image_url', taman.image_url)
        
        taman.save()
        
        return JsonResponse({
            'success': True,
            'data': serialize_taman(taman, request)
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
@require_http_methods(["DELETE"])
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
            'data': serialize_taman(taman, request)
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
<<<<<<< Updated upstream
=======

# --- Visualization and Analytics subsystem (VIS-01, VIS-03) ---
DEFAULT_WIDGETS = [
    {'widget_key': 'jumlah_taman', 'position': 0, 'is_visible': True},
    {'widget_key': 'jumlah_keluasan', 'position': 1, 'is_visible': True},
    {'widget_key': 'daerah_tertinggi', 'position': 2, 'is_visible': True},
]


@csrf_exempt
@require_http_methods(["GET"])
@require_user
def api_dashboard_layout(request):
    """Current user's dashboard widget order/visibility for one scope, or the default layout.

    `scope` is the PBT/district code (for example MBJB). Without it the
    'default' scope is used.
    """
    user = get_api_user(request)
    scope = (request.GET.get('scope') or 'default').strip()
    rows = UserDashboardLayout.objects.filter(user=user, scope=scope).order_by('position', 'id')
    layout = [
        {'widget_key': r.widget_key, 'position': r.position, 'is_visible': r.is_visible}
        for r in rows
    ]
    return JsonResponse({'success': True, 'data': layout or DEFAULT_WIDGETS})


@csrf_exempt
@require_http_methods(["PUT"])
@require_user
def api_dashboard_layout_save(request):
    """Replace the whole layout of the current user for one scope.

    Body: {"widgets": [{"widget_key": "...", "position": 0, "is_visible": true}, ...],
           "scope": "MBJB"}
    `scope` is the PBT/district code; it defaults to 'default'.
    """
    data = read_json(request)
    if data is None or not isinstance(data.get('widgets'), list):
        return error_response('Widgets tidak sah.')
    scope = (data.get('scope') or 'default').strip()
    if len(scope) > 60:
        return error_response('scope tidak sah.')
    widgets = []
    for index, item in enumerate(data['widgets']):
        key = (item.get('widget_key') or '').strip()
        if not key or len(key) > 60:
            return error_response('widget_key tidak sah.')
        position = item.get('position')
        if not isinstance(position, int) or position < 0:
            position = index
        widgets.append((key, position, bool(item.get('is_visible', True))))
    user = get_api_user(request)
    with transaction.atomic():
        UserDashboardLayout.objects.filter(user=user, scope=scope).delete()
        UserDashboardLayout.objects.bulk_create([
            UserDashboardLayout(user=user, widget_key=k, position=p, is_visible=v, scope=scope)
            for k, p, v in widgets
        ])
    return JsonResponse({'success': True, 'data': widgets})


@csrf_exempt
@require_http_methods(["GET", "POST"])
@require_user
def api_filter_presets(request):
    """List the current user's saved filter presets (GET) or create/update one (POST)."""
    user = get_api_user(request)
    if request.method == "GET":
        rows = FilterPreset.objects.filter(user=user)
        return JsonResponse({'success': True, 'data': [
            {'id': r.id, 'name': r.name, 'criteria': r.criteria,
             'created_at': r.created_at.isoformat()}
            for r in rows
        ]})

    data = read_json(request)
    if data is None:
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
        return JsonResponse({'success': True, 'data': {
            'id': existing.id, 'name': name, 'criteria': criteria}})
    row = FilterPreset.objects.create(user=user, name=name, criteria=criteria)
    return JsonResponse({'success': True, 'data': {
        'id': row.id, 'name': name, 'criteria': criteria}})


@csrf_exempt
@require_http_methods(["DELETE"])
@require_user
def api_filter_preset_delete(request, pk):
    """Delete one preset owned by the current user."""
    deleted, _ = FilterPreset.objects.filter(pk=pk, user=get_api_user(request)).delete()
    if not deleted:
        return error_response('Preset tidak ditemukan.', 404)
    return JsonResponse({'success': True})
>>>>>>> Stashed changes
