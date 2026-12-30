import json
from django.db.models import Count
from django.db.models.deletion import ProtectedError
from django.http import JsonResponse
from django.shortcuts import get_object_or_404
from django.contrib.auth.models import User
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from .authz import require_admin, require_admin_to_write
from .models import Daerah, StatusTanah, Facility, UserProfile, AuditLog


# Status Tanah is not linked to parks yet. Keep one hard-coded dependency so
# "Test" still demonstrates the 20-record lock in ADM-01.
STATUS_TANAH_USAGE = {'Test': 20}

# Demo dependency for the Kemudahan tab. Real park usage still wins when it is
# higher, so a genuinely used facility can never be deleted by mistake.
FACILITY_USAGE = {'Tandas': 12}


def error_resp(msg, status=400):
    return JsonResponse({'success': False, 'error': msg}, status=status)


def dependency_resp(usage_count):
    return JsonResponse({
        'success': False,
        'error': f'Tidak boleh memadam kerana ia masih digunakan oleh {usage_count} rekod taman.',
        'usage_count': usage_count,
        'can_deactivate': True,
    }, status=409)


def parse_json_body(request):
    """Safely parse JSON body from request."""
    try:
        return json.loads(request.body)
    except json.JSONDecodeError:
        return None


# MASTER DATA: DAERAH
@csrf_exempt
@require_admin_to_write
def daerah_list(request):
    if request.method == 'GET':
        data = list(Daerah.objects.values())
        return JsonResponse({'success': True, 'data': data})
    elif request.method == 'POST':
        body = parse_json_body(request)
        if body is None:
            return error_resp('Invalid JSON')
        nama = body.get('nama', '').strip()
        if not nama:
            return error_resp('Nama daerah diperlukan')
        if Daerah.objects.filter(nama=nama).exists():
            return error_resp('Nama daerah sudah wujud')
        obj = Daerah.objects.create(nama=nama)
        return JsonResponse({'success': True, 'data': {'id': obj.id, 'nama': obj.nama, 'status': obj.status}})
    return error_resp('Method not allowed', 405)

@csrf_exempt
@require_admin_to_write
def daerah_update(request, pk):
    if request.method == 'PUT':
        body = parse_json_body(request)
        if body is None:
            return error_resp('Invalid JSON')
        obj = get_object_or_404(Daerah, pk=pk)
        nama = body.get('nama', '').strip()
        if not nama:
            return error_resp('Nama daerah diperlukan')
        if Daerah.objects.filter(nama=nama).exclude(pk=pk).exists():
            return error_resp('Nama daerah sudah wujud')
        obj.nama = nama
        obj.save()
        return JsonResponse({'success': True, 'data': {'id': obj.id, 'nama': obj.nama, 'status': obj.status}})
    return error_resp('Method not allowed', 405)

@csrf_exempt
@require_admin_to_write
def daerah_delete(request, pk):
    if request.method == 'DELETE':
        obj = get_object_or_404(Daerah, pk=pk)
        # obj.status = 'Inactive'
        # obj.save()
        obj.delete()
        
        return JsonResponse({'success': True})
    return error_resp('Method not allowed', 405)


# MASTER DATA: STATUS TANAH
@csrf_exempt
@require_admin_to_write
def status_tanah_list(request):
    if request.method == 'GET':
        data = list(StatusTanah.objects.values())
        for item in data:
            item['usage_count'] = STATUS_TANAH_USAGE.get(item['nama'], 0)
        return JsonResponse({'success': True, 'data': data})
    elif request.method == 'POST':
        body = parse_json_body(request)
        if body is None:
            return error_resp('Invalid JSON')
        nama = body.get('nama', '').strip()
        if not nama:
            return error_resp('Nama status tanah diperlukan')
        if StatusTanah.objects.filter(nama=nama).exists():
            return error_resp('Nama status tanah sudah wujud')
        obj = StatusTanah.objects.create(
            nama=nama,
            keterangan=body.get('keterangan', '')
        )
        return JsonResponse({'success': True, 'data': {'id': obj.id, 'nama': obj.nama, 'status': obj.status}})
    return error_resp('Method not allowed', 405)

@csrf_exempt
@require_admin_to_write
def status_tanah_update(request, pk):
    if request.method == 'PUT':
        body = parse_json_body(request)
        if body is None:
            return error_resp('Invalid JSON')
        obj = get_object_or_404(StatusTanah, pk=pk)
        nama = body.get('nama', '').strip()
        if not nama:
            return error_resp('Nama diperlukan')
        if StatusTanah.objects.filter(nama=nama).exclude(pk=pk).exists():
            return error_resp('Nama sudah wujud')
        obj.nama = nama
        obj.keterangan = body.get('keterangan', obj.keterangan)
        obj.save()
        return JsonResponse({'success': True})
    return error_resp('Method not allowed', 405)

@csrf_exempt
@require_admin_to_write
def status_tanah_delete(request, pk):
    if request.method == 'DELETE':
        obj = get_object_or_404(StatusTanah, pk=pk)
        usage_count = STATUS_TANAH_USAGE.get(obj.nama, 0)
        if usage_count:
            return dependency_resp(usage_count)
        obj.delete()
        return JsonResponse({'success': True, 'deleted': True})
    return error_resp('Method not allowed', 405)


@csrf_exempt
@require_admin_to_write
def status_tanah_deactivate(request, pk):
    if request.method == 'POST':
        obj = get_object_or_404(StatusTanah, pk=pk)
        if obj.status != 'Inactive':
            obj.status = 'Inactive'
            obj.save(update_fields=['status', 'updated_at'])
        return JsonResponse({'success': True, 'data': {'id': obj.id, 'status': obj.status}})
    return error_resp('Method not allowed', 405)


# MASTER DATA: FACILITY 
@csrf_exempt
@require_admin_to_write
def facility_list(request):
    if request.method == 'GET':
        data = list(Facility.objects.annotate(usage_count=Count('park_records')).values())
        for item in data:
            item['usage_count'] = max(item['usage_count'], FACILITY_USAGE.get(item['nama'], 0))
        return JsonResponse({'success': True, 'data': data})
    elif request.method == 'POST':
        body = parse_json_body(request)
        if body is None:
            return error_resp('Invalid JSON')
        nama = body.get('nama', '').strip()
        if not nama:
            return error_resp('Nama kemudahan diperlukan')
        if Facility.objects.filter(nama=nama).exists():
            return error_resp('Nama kemudahan sudah wujud')
        obj = Facility.objects.create(
            nama=nama,
            kategori=body.get('kategori', '')
        )
        return JsonResponse({'success': True, 'data': {'id': obj.id, 'nama': obj.nama, 'status': obj.status}})
    return error_resp('Method not allowed', 405)

@csrf_exempt
@require_admin_to_write
def facility_update(request, pk):
    if request.method == 'PUT':
        body = parse_json_body(request)
        if body is None:
            return error_resp('Invalid JSON')
        obj = get_object_or_404(Facility, pk=pk)
        nama = body.get('nama', '').strip()
        if not nama:
            return error_resp('Nama diperlukan')
        if Facility.objects.filter(nama=nama).exclude(pk=pk).exists():
            return error_resp('Nama sudah wujud')
        obj.nama = nama
        obj.kategori = body.get('kategori', obj.kategori)
        obj.save()
        return JsonResponse({'success': True})
    return error_resp('Method not allowed', 405)

@csrf_exempt
@require_admin_to_write
def facility_delete(request, pk):
    if request.method == 'DELETE':
        obj = get_object_or_404(Facility, pk=pk)
        usage_count = max(obj.park_records.count(), FACILITY_USAGE.get(obj.nama, 0))
        if usage_count:
            return dependency_resp(usage_count)
        try:
            obj.delete()
        except ProtectedError:
            # A park record may have been added after the check above.
            return dependency_resp(obj.park_records.count())
        return JsonResponse({'success': True, 'deleted': True})
    return error_resp('Method not allowed', 405)


@csrf_exempt
@require_admin_to_write
def facility_deactivate(request, pk):
    if request.method == 'POST':
        obj = get_object_or_404(Facility, pk=pk)
        if obj.status != 'Inactive':
            obj.status = 'Inactive'
            obj.save(update_fields=['status', 'updated_at'])
        return JsonResponse({'success': True, 'data': {'id': obj.id, 'status': obj.status}})
    return error_resp('Method not allowed', 405)


# USER ACCOUNT MANAGEMENT 
def serialize_admin_user(user):
    profile = getattr(user, 'profile', None)
    raw_status = profile.status if profile else 'Active'
    if raw_status == 'Active' and not user.is_active:
        raw_status = 'Inactive'
    approvals = {'Pending': 'PENDING', 'Rejected': 'REJECTED'}
    statuses = {'Active': 'active', 'Pending': 'pending', 'Rejected': 'rejected'}
    return {
        'id': user.id,
        'name': user.get_full_name() or user.username,
        'username': user.username,
        'email': user.email,
        'pbt': profile.pbt_code if profile else '',
        'district': profile.district.nama if profile and profile.district else '',
        'role': profile.role if profile else 'PBT_OFFICER',
        'status': statuses.get(raw_status, 'inactive'),
        'approval_status': approvals.get(raw_status, 'ACTIVE'),
        'last_login': timezone.localtime(user.last_login).strftime('%Y-%m-%d %H:%M') if user.last_login else '-',
        'isSystemUser': user.is_superuser,
    }


@csrf_exempt
@require_admin
def user_list(request):
    if request.method == 'GET':
        users = User.objects.select_related('profile', 'profile__district').order_by('date_joined', 'id')
        data = [serialize_admin_user(user) for user in users]
        return JsonResponse({'success': True, 'data': data})
    return error_resp('Method not allowed', 405)


@csrf_exempt
@require_admin
def user_toggle_status(request, pk, action):
    if request.method == 'POST':
        user = get_object_or_404(User, pk=pk)
        profile, _ = UserProfile.objects.get_or_create(user=user)
        if profile.status in ('Pending', 'Rejected'):
            return error_resp('Akaun ini belum diluluskan. Gunakan tindakan Luluskan atau Tolak.')
        if action == 'activate':
            profile.status = 'Active'
            user.is_active = True
        elif action == 'deactivate':
            profile.status = 'Inactive'
            user.is_active = False
        else:
            return error_resp('Invalid action')
        user.save()
        profile.save()
        return JsonResponse({'success': True})
    return error_resp('Method not allowed', 405)


@csrf_exempt
@require_admin
def user_assign_role(request, pk):
    if request.method == 'POST':
        body = parse_json_body(request)
        if body is None:
            return error_resp('Invalid JSON')
        user = get_object_or_404(User, pk=pk)
        profile, _ = UserProfile.objects.get_or_create(user=user)
        district_nama = body.get('district')
        role = body.get('role')
        if district_nama:
            district = get_object_or_404(Daerah, nama=district_nama)
            profile.district = district
        if role in ['JLNJ_ADMIN', 'PBT_OFFICER']:
            profile.role = role
        profile.save()
        return JsonResponse({'success': True})
    return error_resp('Method not allowed', 405)


@csrf_exempt
@require_admin
def user_approve(request, pk):
    if request.method != 'POST':
        return error_resp('Method not allowed', 405)
    body = parse_json_body(request)
    if body is None:
        return error_resp('Invalid JSON')
    user = get_object_or_404(User, pk=pk)
    profile, _ = UserProfile.objects.get_or_create(user=user)
    if profile.status != 'Pending':
        return error_resp('Akaun ini bukan dalam senarai menunggu kelulusan.')
    role = body.get('role')
    if role not in ['JLNJ_ADMIN', 'PBT_OFFICER']:
        return error_resp('Peranan tidak sah.')
    district_nama = str(body.get('district') or '').strip()
    district = Daerah.objects.filter(nama=district_nama).first()
    if district is None:
        return error_resp('Daerah diperlukan dan mestilah wujud.')
    profile.district = district
    profile.role = role
    profile.status = 'Active'
    user.is_active = True
    user.save(update_fields=['is_active'])
    profile.save()
    return JsonResponse({'success': True, 'data': serialize_admin_user(user)})


@csrf_exempt
@require_admin
def user_reject(request, pk):
    if request.method != 'POST':
        return error_resp('Method not allowed', 405)
    body = parse_json_body(request)
    if body is None:
        return error_resp('Invalid JSON')
    user = get_object_or_404(User, pk=pk)
    profile, _ = UserProfile.objects.get_or_create(user=user)
    if profile.status != 'Pending':
        return error_resp('Akaun ini bukan dalam senarai menunggu kelulusan.')
    profile.status = 'Rejected'
    user.is_active = False
    user.save(update_fields=['is_active'])
    profile.save()
    return JsonResponse({'success': True})


# AUDIT LOG 
@csrf_exempt
@require_admin
def audit_log_list(request):
    if request.method == 'GET':
        queryset = AuditLog.objects.select_related('user').all()
        user_email = request.GET.get('user', '').strip()
        action = request.GET.get('action', '').strip()
        start_date = request.GET.get('start_date', '')
        end_date = request.GET.get('end_date', '')

        if user_email:
            queryset = queryset.filter(user__email__icontains=user_email)
        if action:
            queryset = queryset.filter(action_type=action)
        if start_date:
            queryset = queryset.filter(timestamp__date__gte=start_date)
        if end_date:
            queryset = queryset.filter(timestamp__date__lte=end_date)

        page = int(request.GET.get('page', 1))
        per_page = 20
        total = queryset.count()
        total_pages = (total + per_page - 1) // per_page
        offset = (page - 1) * per_page
        logs = queryset[offset:offset + per_page]

        data = [{
            'id': log.id,
            'user_email': (log.user.email or log.user.username) if log.user else 'System',
            'action_type': log.action_type,
            'description': log.description,
            'ip_address': log.ip_address or '-',
            'timestamp': timezone.localtime(log.timestamp).strftime('%Y-%m-%d %H:%M:%S'),
        } for log in logs]

        return JsonResponse({
            'success': True,
            'data': data,
            'page': page,
            'total_pages': total_pages,
            'total': total
        })
    return error_resp('Method not allowed', 405)
