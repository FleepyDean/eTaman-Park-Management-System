"""Central audit logging for authenticated API changes.

The middleware records successful writes without requiring each view to add
its own logging call. Request bodies are inspected only to build a readable
description; they are never stored, so passwords and tokens stay out of logs.
"""
import ipaddress
import json
import logging
import re

from .authz import get_api_user
from .models import AuditLog, Daerah, Facility, ParkFacility, StatusTanah, Taman, User

logger = logging.getLogger(__name__)

WRITE_METHODS = {'POST', 'PUT', 'PATCH', 'DELETE'}
IGNORED_URL_NAMES = {
    'api_login',
    'api_register',
    'api_ai_public_chat',
    'api_ai_admin_chat',
    'api_ai_admin_generate',
    'api_validate_import',
    'api_validate_boundary',
    'api_dashboard_layout_save',
}
PARK_PATH = re.compile(r'^/api/taman/(\d+)/')
MASTER_PATH = re.compile(r'^/api/master/(daerah|status-tanah|facility)/(\d+)/(update|delete|deactivate)/$')
ADMIN_USER_PATH = re.compile(r'^/api/admin/users/(\d+)/(approve|reject|assign|activate|deactivate)/$')


def _client_ip(request):
    forwarded = request.META.get('HTTP_X_FORWARDED_FOR', '')
    raw = forwarded.split(',')[0].strip() if forwarded else request.META.get('REMOTE_ADDR', '')
    try:
        return str(ipaddress.ip_address(raw)) if raw else None
    except ValueError:
        return None


def record_audit(user, action_type, description, request=None):
    """Best-effort log write: an audit failure must not break the user's request."""
    if user is None or not getattr(user, 'pk', None):
        return None
    try:
        return AuditLog.objects.create(
            user=user,
            action_type=action_type,
            description=description,
            ip_address=_client_ip(request) if request is not None else None,
        )
    except Exception:
        logger.exception('Could not write audit log')
        return None


def _json_body(request):
    if 'application/json' not in (request.content_type or ''):
        return {}
    try:
        data = json.loads(request.body or b'{}')
    except (ValueError, TypeError):
        return {}
    return data if isinstance(data, dict) else {}


def _park_pk(request):
    match = PARK_PATH.match(request.path)
    return int(match.group(1)) if match else None


class AuditLogMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        track = request.path.startswith('/api/') and request.method in WRITE_METHODS
        actor = get_api_user(request) if track else None
        snapshot = self._snapshot(request) if track and actor is not None else {}
        response = self.get_response(request)

        if not track or actor is None or not (200 <= response.status_code < 300):
            return response
        try:
            match = getattr(request, 'resolver_match', None)
            url_name = getattr(match, 'url_name', '') or ''
            if url_name in IGNORED_URL_NAMES:
                return response
            action = self._action(request, url_name)
            description = self._describe(request, url_name, actor, snapshot)
            record_audit(actor, action, description, request)
        except Exception:
            logger.exception('Could not describe audit event')
        return response

    @staticmethod
    def _snapshot(request):
        snapshot = {}
        park_match = PARK_PATH.match(request.path)
        if park_match and request.method in WRITE_METHODS:
            pk = int(park_match.group(1))
            snapshot['park'] = Taman.objects.filter(pk=pk).values(
                'nama', 'daerah', 'jenis', 'pbt', 'lokasi',
            ).first()
            if request.method != 'POST':
                snapshot['facilities'] = list(ParkFacility.objects.filter(
                    taman_id=pk,
                ).values_list('facility_type__nama', 'quantity', 'condition'))
                record_match = re.search(r'/facilities/(\d+)/$', request.path)
                if record_match:
                    snapshot['facility_record'] = ParkFacility.objects.filter(
                        pk=int(record_match.group(1)), taman_id=pk,
                    ).values('facility_type__nama', 'quantity', 'condition').first()

        master_match = MASTER_PATH.match(request.path)
        if master_match:
            model = {'daerah': Daerah, 'status-tanah': StatusTanah, 'facility': Facility}[master_match.group(1)]
            snapshot['master_nama'] = model.objects.filter(
                pk=int(master_match.group(2)),
            ).values_list('nama', flat=True).first()

        admin_match = ADMIN_USER_PATH.match(request.path)
        if admin_match:
            snapshot['target_user'] = User.objects.filter(
                pk=int(admin_match.group(1)),
            ).values('username', 'email').first()
        return snapshot

    @staticmethod
    def _action(request, url_name):
        path = request.path
        if request.method in {'PUT', 'PATCH'}:
            return 'UPDATE'
        if request.method == 'DELETE':
            return 'DELETE'
        if path.endswith('/approve/'):
            return 'APPROVE'
        if path.endswith('/reject/'):
            return 'REJECT'
        if path.endswith('/deactivate/'):
            return 'DEACTIVATE'
        if path.endswith('/activate/'):
            return 'ACTIVATE'
        if url_name in {'api_set_main_cover', 'api_change_password', 'admin_user_assign'}:
            return 'UPDATE'
        return 'CREATE'

    @staticmethod
    def _describe(request, url_name, actor, snapshot):
        method = request.method
        data = _json_body(request)
        park = snapshot.get('park') or {}
        park_name = park.get('nama') or 'taman'

        if url_name == 'api_update_taman':
            changes = []
            labels = {'nama': 'nama', 'daerah': 'daerah', 'jenis': 'jenis', 'pbt': 'PBT', 'lokasi': 'lokasi'}
            pk = _park_pk(request)
            after = Taman.objects.filter(pk=pk).values(
                'nama', 'daerah', 'jenis', 'pbt', 'lokasi',
            ).first() if pk else None
            if park and after:
                for field, label in labels.items():
                    if park.get(field) != after.get(field):
                        changes.append(f'{label}: "{park.get(field)}" -> "{after.get(field)}"')
                after_facilities = list(ParkFacility.objects.filter(
                    taman_id=pk,
                ).values_list('facility_type__nama', 'quantity', 'condition'))
                if after_facilities != snapshot.get('facilities', []):
                    changes.append('kemudahan dikemas kini')
            suffix = f' ({"; ".join(changes)})' if changes else ''
            return f'Mengemas kini taman "{park_name}"{suffix}'

        if url_name == 'api_create_taman':
            return f'Menambah taman baharu: "{data.get("nama") or "tanpa nama"}"'
        if url_name == 'api_delete_taman':
            return f'Memadam taman "{park_name}"'
        if url_name == 'api_park_facilities':
            facility_name = Facility.objects.filter(
                pk=data.get('facility_type_id'),
            ).values_list('nama', flat=True).first() or 'jenis kemudahan'
            detail = f'{data.get("quantity", "?")} unit, {data.get("condition", "?")}'
            return f'Menambah kemudahan "{facility_name}" di taman "{park_name}" ({detail})'
        if url_name == 'api_park_facility_item':
            old = snapshot.get('facility_record') or {}
            facility_name = old.get('facility_type__nama') or 'kemudahan'
            if method == 'DELETE':
                return f'Memadam kemudahan "{facility_name}" di taman "{park_name}"'
            record_match = re.search(r'/facilities/(\d+)/$', request.path)
            new = ParkFacility.objects.filter(pk=int(record_match.group(1))).values(
                'facility_type__nama', 'quantity', 'condition',
            ).first() if record_match else None
            changes = []
            if old and new:
                if old.get('quantity') != new.get('quantity'):
                    changes.append(f'kuantiti {old.get("quantity")} -> {new.get("quantity")}')
                if old.get('condition') != new.get('condition'):
                    changes.append(f'keadaan {old.get("condition")} -> {new.get("condition")}')
            suffix = f' ({"; ".join(changes)})' if changes else ''
            return f'Mengemas kini kemudahan "{facility_name}" di taman "{park_name}"{suffix}'
        if url_name == 'api_park_boundary':
            verb = 'Memadam' if method == 'DELETE' else 'Mengemas kini'
            return f'{verb} sempadan taman "{park_name}"'
        if url_name == 'api_upload_image':
            return f'Menambah imej untuk taman "{park_name}"'
        if url_name == 'api_delete_image':
            return f'Memadam imej taman "{park_name}"'
        if url_name == 'api_set_main_cover':
            return f'Menetapkan imej utama taman "{park_name}"'
        if url_name == 'api_park_documents':
            return f'Memuat naik dokumen untuk taman "{park_name}": "{data.get("title") or "dokumen"}"'
        if url_name == 'api_delete_document':
            return f'Memadam dokumen taman "{park_name}"'
        if url_name == 'api_change_password':
            return 'Menukar kata laluan akaun'

        master_labels = {'daerah': 'daerah', 'status_tanah': 'status tanah', 'facility': 'jenis kemudahan'}
        for prefix, label in master_labels.items():
            if url_name in {f'{prefix}_create', f'{prefix}_update', f'{prefix}_delete', f'{prefix}_deactivate'}:
                nama = data.get('nama') or snapshot.get('master_nama') or '(tiada nama)'
                if url_name.endswith('_create'):
                    return f'Menambah {label} baharu: "{nama}"'
                if url_name.endswith('_update'):
                    return f'Mengemas kini {label}: "{nama}"'
                if url_name.endswith('_deactivate'):
                    return f'Menyahaktifkan {label}: "{nama}"'
                return f'Memadam {label}: "{nama}"'

        target = snapshot.get('target_user') or {}
        target_label = target.get('email') or target.get('username') or 'pengguna'
        if url_name == 'admin_user_approve':
            return f'Meluluskan pendaftaran akaun: {target_label}'
        if url_name == 'admin_user_reject':
            return f'Menolak pendaftaran akaun: {target_label}'
        if url_name == 'admin_user_assign':
            return f'Mengemas kini daerah/peranan akaun: {target_label}'
        if url_name == 'admin_user_toggle':
            action = 'Mengaktifkan' if request.path.endswith('/activate/') else 'Menyahaktifkan'
            return f'{action} akaun: {target_label}'

        if url_name == 'api_filter_presets':
            return f'Menambah preset tapisan: "{data.get("name") or "tanpa nama"}"'
        if url_name == 'api_filter_preset_delete':
            return 'Memadam preset tapisan'
        return f'{actor.username} melakukan tindakan {method} pada {request.path}'
