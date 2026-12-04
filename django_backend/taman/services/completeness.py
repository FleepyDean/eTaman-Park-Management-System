"""Profile completeness score and data-quality flags (PARK-01).

The score is computed from current database rows every time it is requested, so it
reflects every change to the park, its media, documents and facilities, and the
12-month freshness rule stays correct without any scheduled job.
"""
import calendar

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from django.utils import timezone

from ..constants import LEGACY_FACILITIES
from .geometry import verify_area

CRITERIA = ('basic_info', 'coordinates', 'cover_photo', 'documents', 'facilities', 'freshness',
            'boundary_verification')

FIELD_LABELS = {
    'nama': 'Nama taman', 'jenis': 'Jenis taman', 'daerah': 'Daerah', 'pbt': 'PBT',
    'keluasan': 'Keluasan', 'lokasi': 'Alamat', 'deskripsi': 'Deskripsi',
}

# Relations to prefetch before scoring many parks.
PREFETCH = ('images', 'documents', 'facility_records')


def get_weights():
    weights = settings.PARK_COMPLETENESS_WEIGHTS
    unknown = set(weights) - set(CRITERIA)
    if unknown:
        raise ImproperlyConfigured(f'Unknown completeness criteria: {", ".join(sorted(unknown))}')
    if any(not isinstance(w, (int, float)) or w < 0 for w in weights.values()):
        raise ImproperlyConfigured('Completeness weights must be non-negative numbers.')
    if abs(sum(weights.values()) - 100) > 1e-9:
        raise ImproperlyConfigured(f'Completeness weights must total 100, not {sum(weights.values())}.')
    return weights


def months_before(moment, months):
    month_index = moment.year * 12 + moment.month - 1 - months
    year, month = divmod(month_index, 12)
    month += 1
    return moment.replace(year=year, month=month, day=min(moment.day, calendar.monthrange(year, month)[1]))


def has_valid_coordinates(park):
    if park.latitude is None or park.longitude is None:
        return False
    min_lat, max_lat, min_lng, max_lng = settings.PARK_COORDINATE_BOUNDS
    return min_lat <= float(park.latitude) <= max_lat and min_lng <= float(park.longitude) <= max_lng


def _missing_fields(park):
    missing = []
    for field in settings.PARK_REQUIRED_FIELDS:
        value = getattr(park, field)
        if field == 'keluasan':
            empty = value is None or float(value) <= 0
        else:
            empty = not str(value or '').strip()
        if empty:
            missing.append(field)
    return missing


def _evaluate(park, now):
    """Yield (key, label, status, credit, message, fix) for each criterion."""
    missing = _missing_fields(park)
    yield ('basic_info', 'Maklumat asas taman', 'missing' if missing else 'complete', 0 if missing else 1,
           'Medan belum diisi: ' + ', '.join(FIELD_LABELS.get(f, f) for f in missing) + '.'
           if missing else 'Semua medan wajib telah diisi.', 'basic')

    if has_valid_coordinates(park):
        yield ('coordinates', 'Koordinat geografi', 'complete', 1, 'Koordinat sah telah direkodkan.', 'coordinates')
    else:
        message = ('Latitud dan longitud belum direkodkan.' if park.latitude is None or park.longitude is None
                   else 'Koordinat berada di luar negeri Johor.')
        yield ('coordinates', 'Koordinat geografi', 'missing', 0, message, 'coordinates')

    images = list(park.images.all())
    has_cover = park.main_cover_image_id is not None or any(i.is_main_cover for i in images)
    cover_message = ('Gambar utama telah ditetapkan.' if has_cover
                     else 'Gambar telah dimuat naik tetapi gambar utama belum dipilih.' if images
                     else 'Tiada gambar utama dimuat naik.')
    yield ('cover_photo', 'Gambar utama', 'complete' if has_cover else 'warning' if images else 'missing',
           1 if has_cover else 0, cover_message, 'media')

    document_count = len(park.documents.all())
    yield ('documents', 'Dokumen rasmi', 'complete' if document_count else 'missing', 1 if document_count else 0,
           f'{document_count} dokumen dimuat naik.' if document_count else 'Tiada dokumen rasmi dimuat naik.',
           'documents')

    if len(park.facility_records.all()):
        yield ('facilities', 'Maklumat kemudahan', 'complete', 1,
               'Kuantiti dan keadaan kemudahan telah direkodkan.', 'facilities')
    elif any(getattr(park, key) for key in LEGACY_FACILITIES):
        yield ('facilities', 'Maklumat kemudahan', 'warning', settings.PARK_LEGACY_FACILITY_CREDIT,
               'Hanya status ada/tiada direkodkan. Tambah kuantiti dan keadaan.', 'facilities')
    else:
        yield ('facilities', 'Maklumat kemudahan', 'missing', 0, 'Tiada maklumat kemudahan.', 'facilities')

    months = settings.PARK_FRESHNESS_MONTHS
    fresh = park.updated_at >= months_before(now, months)
    updated = timezone.localtime(park.updated_at).strftime('%d/%m/%Y')
    yield ('freshness', 'Kemas kini rekod', 'complete' if fresh else 'warning', 1 if fresh else 0,
           f'Dikemas kini pada {updated}.' if fresh
           else f'Rekod lapuk: tidak dikemas kini melebihi {months} bulan (terakhir {updated}).', 'record')


def evaluate_park(park, now=None):
    """Return the completeness report for one park."""
    now = now or timezone.now()
    weights = get_weights()
    area = verify_area(park.keluasan, park.boundary_area_m2 if park.boundary_geojson else None)

    results = list(_evaluate(park, now))
    if weights.get('boundary_verification', 0) > 0:
        status = {'match': 'complete', 'mismatch': 'warning', 'cannot_compare': 'warning'}.get(area['status'], 'missing')
        results.append(('boundary_verification', 'Pengesahan sempadan', status,
                        1 if status == 'complete' else 0, area['message'], 'boundary'))

    criteria, flags, score = [], [], 0.0
    for key, label, status, credit, message, fix in results:
        weight = weights.get(key, 0)
        earned = weight * credit
        score += earned
        criteria.append({'key': key, 'label': label, 'status': status, 'weight': weight,
                         'earned': round(earned, 2), 'message': message, 'fix': fix})
        if status != 'complete':
            flags.append({'code': key, 'label': label, 'severity': status, 'message': message, 'fix': fix})

    if area['status'] == 'mismatch':
        flags.append({'code': 'area_mismatch', 'label': 'Keluasan tidak sepadan', 'severity': 'warning',
                      'message': area['message'], 'fix': 'boundary'})

    score = int(min(100, max(0, score)) + 0.5)
    return {
        'score': score,
        'is_complete': score >= 100,
        'criteria': criteria,
        'flags': flags,
        'area_verification': area,
        'updated_at': park.updated_at.isoformat(),
    }
