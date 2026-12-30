"""API token authentication and PBT jurisdiction rules.

Tokens are signed with SECRET_KEY and sent as "Authorization: Bearer <token>".
They are never read from cookies, so token-protected endpoints can be csrf_exempt.
"""
from functools import wraps

from django.conf import settings
from django.contrib.auth.models import User
from django.core import signing
from django.http import JsonResponse
from django.utils.crypto import constant_time_compare

from .constants import normalize_pbt

TOKEN_SALT = 'etaman.api-token'
ROLE_ADMIN = 'JLNJ_ADMIN'
ROLE_OFFICER = 'PBT_OFFICER'


def error_response(message, status=400, **extra):
    return JsonResponse({'success': False, 'error': message, **extra}, status=status)


def issue_token(user):
    return signing.dumps({'u': user.pk, 'h': user.get_session_auth_hash()}, salt=TOKEN_SALT, compress=True)


def get_profile(user):
    return getattr(user, 'profile', None) if user else None


def is_account_active(user):
    profile = get_profile(user)
    return user.is_active and (profile is None or profile.status == 'Active')


def get_api_user(request):
    """Return the user identified by the request's bearer token, or None for guests."""
    if hasattr(request, '_api_user'):
        return request._api_user
    request._api_user = None
    header = request.headers.get('Authorization', '')
    if header.startswith('Bearer '):
        try:
            payload = signing.loads(header[7:].strip(), salt=TOKEN_SALT, max_age=settings.AUTH_TOKEN_MAX_AGE)
            user = User.objects.select_related('profile', 'profile__district').get(pk=payload['u'])
        except (signing.BadSignature, User.DoesNotExist, KeyError, TypeError):
            return None
        # The session hash changes with the password, which revokes older tokens.
        if is_account_active(user) and constant_time_compare(payload.get('h', ''), user.get_session_auth_hash()):
            request._api_user = user
    return request._api_user


def get_role(user):
    if user is None or not user.is_authenticated:
        return None
    if user.is_superuser:
        return ROLE_ADMIN
    profile = get_profile(user)
    return profile.role if profile else None


def is_admin(user):
    return get_role(user) == ROLE_ADMIN


def jurisdiction_allows(user, pbt, daerah):
    """Whether the user may manage a park with this PBT and district."""
    role = get_role(user)
    if role == ROLE_ADMIN:
        return True
    if role != ROLE_OFFICER:
        return False
    profile = get_profile(user)
    if profile.pbt_code:
        return normalize_pbt(pbt) == normalize_pbt(profile.pbt_code)
    if profile.district:
        return (daerah or '').strip().lower() == profile.district.nama.strip().lower()
    return False


def can_manage_park(user, park):
    return jurisdiction_allows(user, park.pbt, park.daerah)


def require_user(view):
    """Allow only signed-in JLNJ administrators and PBT officers."""
    @wraps(view)
    def wrapper(request, *args, **kwargs):
        user = get_api_user(request)
        if user is None:
            return error_response('Sila log masuk semula untuk meneruskan.', 401)
        if get_role(user) is None:
            return error_response('Akaun anda tidak mempunyai peranan pengurusan.', 403)
        return view(request, *args, **kwargs)
    return wrapper


def require_admin(view):
    """Allow only signed-in JLNJ administrators."""
    @wraps(view)
    @require_user
    def wrapper(request, *args, **kwargs):
        if not is_admin(get_api_user(request)):
            return error_response('Hanya pentadbir JLNJ dibenarkan.', 403)
        return view(request, *args, **kwargs)
    return wrapper


def require_admin_to_write(view):
    """Anyone may read; only JLNJ administrators may change data."""
    guarded = require_admin(view)

    @wraps(view)
    def wrapper(request, *args, **kwargs):
        handler = view if request.method in ('GET', 'HEAD', 'OPTIONS') else guarded
        return handler(request, *args, **kwargs)
    return wrapper


def require_park_manager(view):
    """For views taking a park pk: load the park and enforce jurisdiction."""
    @wraps(view)
    @require_user
    def wrapper(request, pk, *args, **kwargs):
        from .models import Taman
        park = Taman.objects.filter(pk=pk).first()
        if park is None:
            return error_response('Taman tidak ditemukan', 404)
        if not can_manage_park(get_api_user(request), park):
            return error_response('Taman ini di luar bidang kuasa anda.', 403)
        request.park = park
        return view(request, pk, *args, **kwargs)
    return wrapper
