"""Login endpoints for the existing eTaman accounts."""
import json

from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import MinimumLengthValidator
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.signals import user_logged_in
from django.contrib.auth.validators import UnicodeUsernameValidator
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db import IntegrityError, transaction
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods

from .authz import (
    ROLE_ADMIN, error_response, get_api_user, get_profile, get_role, is_account_active, issue_token,
    require_user,
)
from .audit import record_audit
from .models import UserProfile


def serialize_user(user):
    profile = get_profile(user)
    role = get_role(user)
    return {
        'username': user.username,
        'displayName': user.get_full_name() or user.username,
        # The frontend calls officers "PBT".
        'role': ROLE_ADMIN if role == ROLE_ADMIN else 'PBT',
        'pbtCode': (profile.pbt_code or None) if profile else None,
        'district': profile.district.nama if profile and profile.district else None,
    }


@csrf_exempt
@require_http_methods(["POST"])
def api_login(request):
    try:
        data = json.loads(request.body)
        username = str(data.get('username', '')).strip()
        password = str(data.get('password', ''))
    except (ValueError, AttributeError):
        return error_response('Permintaan tidak sah')
    user = authenticate(request, username=username, password=password)
    if user is None or not is_account_active(user) or get_role(user) is None:
        return error_response('Nama pengguna atau kata laluan tidak sah.', 401)
    user_logged_in.send(sender=user.__class__, request=None, user=user)  # records last_login
    record_audit(user, 'LOGIN', 'Log masuk berjaya', request)
    return JsonResponse({'success': True, 'token': issue_token(user), 'user': serialize_user(user)})


@csrf_exempt
@require_http_methods(["POST"])
def api_register(request):
    """Create an inactive account that an administrator must approve before login."""
    try:
        data = json.loads(request.body)
        username = str(data.get('username', '')).strip()
        email = str(data.get('email', '')).strip().lower()
        password = str(data.get('password', ''))
    except (ValueError, AttributeError):
        return error_response('Permintaan tidak sah')

    if not username or not email or not password:
        return error_response('Nama pengguna, emel dan kata laluan diperlukan.')
    if len(username) > 150:
        return error_response('Nama pengguna tidak boleh melebihi 150 aksara.')
    try:
        UnicodeUsernameValidator()(username)
    except ValidationError as exc:
        return error_response(' '.join(exc.messages))
    try:
        validate_email(email)
    except ValidationError:
        return error_response('Alamat emel tidak sah.')
    try:
        validate_password(password)
    except ValidationError as exc:
        return error_response(' '.join(exc.messages))
    if User.objects.filter(username__iexact=username).exists():
        return error_response('Nama pengguna telah wujud. Sila pilih yang lain.')
    if User.objects.filter(email__iexact=email).exists():
        return error_response('Emel telah didaftarkan. Sila gunakan emel lain.')

    try:
        with transaction.atomic():
            user = User.objects.create_user(
                username=username, email=email, password=password, is_active=False,
            )
            UserProfile.objects.create(user=user, role='PBT_OFFICER', status='Pending')
    except IntegrityError:
        return error_response('Nama pengguna atau emel telah wujud. Sila pilih yang lain.')

    record_audit(user, 'CREATE', f'Mendaftar akaun baharu: {user.username} (menunggu kelulusan)', request)
    return JsonResponse({
        'success': True,
        'data': {
            'id': user.id,
            'username': user.username,
            'email': user.email,
            'status': 'pending',
            'approval_status': 'PENDING',
        },
    }, status=201)


@require_http_methods(["GET"])
@require_user
def api_me(request):
    return JsonResponse({'success': True, 'user': serialize_user(get_api_user(request))})


@csrf_exempt
@require_http_methods(["POST"])
@require_user
def api_change_password(request):
    user = get_api_user(request)
    try:
        password = str(json.loads(request.body).get('password', ''))
        MinimumLengthValidator(min_length=6).validate(password, user)
    except ValidationError as exc:
        return error_response(' '.join(exc.messages))
    except (ValueError, AttributeError):
        return error_response('Permintaan tidak sah')
    user.set_password(password)
    user.save(update_fields=['password'])
    return JsonResponse({'success': True, 'token': issue_token(user)})
