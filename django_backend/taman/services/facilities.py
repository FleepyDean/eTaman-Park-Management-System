"""Facility quantity and condition records (PARK-02).

The ADP1 booleans on Taman are kept as the availability flags that search, export,
import, the chatbot and analytics already read:

* a type with detailed records forces its boolean to True;
* removing the last detailed record clears it, unless the same request says otherwise;
* a True boolean without records is "legacy": available, quantity and condition unknown.
"""
import datetime

from django.db import transaction
from django.utils import timezone

from ..constants import LEGACY_FACILITIES, normalize_pbt, pbt_full_name
from ..models import Facility, ParkFacility, Taman
from . import touch_park

MAX_QUANTITY = 100000
MAX_REMARKS = 1000


class FacilityValidationError(Exception):
    def __init__(self, errors):
        super().__init__('; '.join(errors))
        self.errors = errors


def _parse_int(value):
    if isinstance(value, bool):
        return None
    if isinstance(value, int):
        return value
    if isinstance(value, str) and value.strip().lstrip('-').isdigit():
        return int(value.strip())
    return None


def clean_record(raw, park=None, existing=None, label='Rekod kemudahan'):
    """Validate one record. Returns (cleaned_dict, errors). With `existing`, omitted keys keep their value."""
    if not isinstance(raw, dict):
        return None, [f'{label}: format tidak sah.']
    if existing is not None:
        raw = {
            'facility_type_id': existing.facility_type_id,
            'quantity': existing.quantity,
            'condition': existing.condition,
            'last_inspected': existing.last_inspected.isoformat() if existing.last_inspected else None,
            'remarks': existing.remarks,
            **raw,
        }
    errors = []

    type_id = _parse_int(raw.get('facility_type_id'))
    facility_type = Facility.objects.filter(pk=type_id).first() if type_id is not None else None
    if facility_type is None:
        errors.append(f'{label}: jenis kemudahan tidak wujud dalam data induk.')
    elif facility_type.status != 'Active':
        # Deactivated master data stays valid for records that already reference it.
        already_used = park is not None and park.pk and ParkFacility.objects.filter(
            taman=park, facility_type=facility_type).exists()
        if not already_used:
            errors.append(f'{label}: jenis kemudahan "{facility_type.nama}" tidak lagi aktif.')

    quantity = _parse_int(raw.get('quantity'))
    if quantity is None or quantity < 1 or quantity > MAX_QUANTITY:
        errors.append(f'{label}: kuantiti mestilah nombor bulat positif (1 hingga {MAX_QUANTITY}).')

    condition = raw.get('condition')
    if condition not in ParkFacility.CONDITIONS:
        errors.append(f'{label}: keadaan mestilah salah satu daripada {", ".join(ParkFacility.CONDITIONS)}.')

    last_inspected = None
    raw_date = raw.get('last_inspected')
    if raw_date:
        try:
            last_inspected = datetime.date.fromisoformat(str(raw_date))
        except ValueError:
            errors.append(f'{label}: tarikh pemeriksaan tidak sah (format YYYY-MM-DD).')
        else:
            if last_inspected > timezone.localdate():
                errors.append(f'{label}: tarikh pemeriksaan tidak boleh pada masa hadapan.')

    remarks = str(raw.get('remarks') or '').strip()
    if len(remarks) > MAX_REMARKS:
        errors.append(f'{label}: catatan melebihi {MAX_REMARKS} aksara.')

    if errors:
        return None, errors
    return {
        'facility_type': facility_type,
        'quantity': quantity,
        'condition': condition,
        'last_inspected': last_inspected,
        'remarks': remarks,
    }, []


def clean_record_set(raw_records, park=None):
    """Validate a complete replacement list. Returns [(existing_record_or_None, cleaned)]."""
    if not isinstance(raw_records, list):
        raise FacilityValidationError(['Senarai rekod kemudahan tidak sah.'])
    existing = {r.pk: r for r in park.facility_records.all()} if park is not None and park.pk else {}
    cleaned, errors, seen = [], [], set()
    for index, raw in enumerate(raw_records, start=1):
        label = f'Kemudahan #{index}'
        record = None
        if isinstance(raw, dict) and raw.get('id') not in (None, ''):
            record = existing.get(_parse_int(raw.get('id')))
            if record is None or record.pk in seen:
                errors.append(f'{label}: rekod tidak dimiliki oleh taman ini.')
                continue
            seen.add(record.pk)
        data, row_errors = clean_record(raw, park=park, label=label)
        errors.extend(row_errors)
        if data:
            cleaned.append((record, data))
    if errors:
        raise FacilityValidationError(errors)
    return cleaned


def sync_legacy_flags(park, removed_keys=(), explicit=None):
    """Keep the ADP1 booleans consistent with detailed records. Saves only the boolean columns."""
    present = set(ParkFacility.objects.filter(taman=park)
                  .exclude(facility_type__legacy_key='')
                  .values_list('facility_type__legacy_key', flat=True))
    updates = {}
    for key in LEGACY_FACILITIES:
        if key in present:
            updates[key] = True
        elif key in removed_keys and not (explicit or {}).get(key):
            updates[key] = False
    if updates:
        Taman.objects.filter(pk=park.pk).update(**updates)
        for key, value in updates.items():
            setattr(park, key, value)


def legacy_keys_with_records(park):
    return set(ParkFacility.objects.filter(taman=park)
               .exclude(facility_type__legacy_key='')
               .values_list('facility_type__legacy_key', flat=True))


@transaction.atomic
def replace_records(park, cleaned, explicit_availability=None):
    """Replace a park's detailed records with a list produced by clean_record_set()."""
    before = legacy_keys_with_records(park)
    kept = []
    for record, data in cleaned:
        if record is None:
            record = ParkFacility.objects.create(taman=park, **data)
        elif any(getattr(record, field) != value for field, value in data.items()):
            for field, value in data.items():
                setattr(record, field, value)
            record.save()
        kept.append(record.pk)
    ParkFacility.objects.filter(taman=park).exclude(pk__in=kept).delete()
    sync_legacy_flags(park, removed_keys=before - legacy_keys_with_records(park), explicit=explicit_availability)
    touch_park(park)


def serialize_record(record, include_internal):
    data = {
        'id': record.id,
        'taman_id': record.taman_id,
        'facility_type_id': record.facility_type_id,
        'facility_type': record.facility_type.nama,
        'legacy_key': record.facility_type.legacy_key or None,
        'quantity': record.quantity,
        'condition': record.condition,
        'last_inspected': record.last_inspected.isoformat() if record.last_inspected else None,
    }
    if include_internal:
        data['remarks'] = record.remarks
    return data


def empty_condition_counts():
    return {condition: 0 for condition in ParkFacility.CONDITIONS}


def _with_totals(bucket):
    by_condition = bucket['by_condition']
    bucket['needs_maintenance'] = by_condition[ParkFacility.PERLU_DIBAIKI] + by_condition[ParkFacility.ROSAK]
    return bucket


def new_bucket(**extra):
    return {**extra, 'total_quantity': 0, 'by_condition': empty_condition_counts()}


def add_to_bucket(bucket, record):
    bucket['total_quantity'] += record.quantity
    bucket['by_condition'][record.condition] += record.quantity


def legacy_pending(park, records, legacy_types):
    """Facilities marked available in ADP1 data that still lack quantity and condition."""
    detailed = {r.facility_type.legacy_key for r in records if r.facility_type.legacy_key}
    pending = []
    for key, (default_name, _category, _aliases) in LEGACY_FACILITIES.items():
        if getattr(park, key) and key not in detailed:
            facility_type = legacy_types.get(key)
            pending.append({
                'legacy_key': key,
                'facility_type_id': facility_type.id if facility_type else None,
                'facility_type': facility_type.nama if facility_type else default_name,
            })
    return pending


def legacy_type_map():
    return {f.legacy_key: f for f in Facility.objects.exclude(legacy_key='')}


def summarize_park(park, legacy_types=None):
    records = list(park.facility_records.all())
    if legacy_types is None:
        legacy_types = legacy_type_map()
    total = new_bucket()
    types = {}
    for record in records:
        bucket = types.setdefault(record.facility_type_id, new_bucket(
            facility_type_id=record.facility_type_id,
            facility_type=record.facility_type.nama,
            legacy_key=record.facility_type.legacy_key or None,
            last_inspected=None,
        ))
        add_to_bucket(bucket, record)
        add_to_bucket(total, record)
        if record.last_inspected:
            date = record.last_inspected.isoformat()
            bucket['last_inspected'] = max(bucket['last_inspected'] or date, date)
    return {
        **_with_totals(total),
        'types': [_with_totals(b) for b in sorted(types.values(), key=lambda b: b['facility_type'])],
        'legacy_pending': legacy_pending(park, records, legacy_types),
    }


def aggregate(parks, facility_type_id=None, condition=None):
    """Facility data for the Visualization and Analytics subsystem (VIS-02).

    `rows` is the finest grain (park x facility type x condition); the by_* lists are
    roll-ups of the same rows, so every view of the numbers adds up.
    """
    parks = list(parks.prefetch_related('facility_records__facility_type'))
    legacy_types = legacy_type_map()
    rows, pending = {}, []
    totals = new_bucket()
    groups = {'by_park': {}, 'by_district': {}, 'by_pbt': {}, 'by_facility_type': {}}

    for park in parks:
        records = list(park.facility_records.all())
        pbt = normalize_pbt(park.pbt)
        for item in legacy_pending(park, records, legacy_types):
            if facility_type_id is None or item['facility_type_id'] == facility_type_id:
                pending.append({'taman_id': park.id, 'taman': park.nama, 'daerah': park.daerah, **item})
        for record in records:
            if facility_type_id is not None and record.facility_type_id != facility_type_id:
                continue
            if condition and record.condition != condition:
                continue
            row = rows.setdefault((park.id, record.facility_type_id, record.condition), {
                'taman_id': park.id, 'taman': park.nama, 'daerah': park.daerah, 'pbt': park.pbt,
                'facility_type_id': record.facility_type_id, 'facility_type': record.facility_type.nama,
                'condition': record.condition, 'quantity': 0, 'record_count': 0,
                'last_inspected': None, 'oldest_inspection': None,
            })
            row['quantity'] += record.quantity
            row['record_count'] += 1
            if record.last_inspected:
                date = record.last_inspected.isoformat()
                row['last_inspected'] = max(row['last_inspected'] or date, date)
                row['oldest_inspection'] = min(row['oldest_inspection'] or date, date)

            keys = {
                'by_park': (park.id, {'taman_id': park.id, 'taman': park.nama, 'daerah': park.daerah}),
                'by_district': (park.daerah, {'daerah': park.daerah}),
                'by_pbt': (pbt, {'pbt': pbt_full_name(pbt) if pbt else ''}),
                'by_facility_type': (record.facility_type_id, {
                    'facility_type_id': record.facility_type_id, 'facility_type': record.facility_type.nama}),
            }
            for group, (key, extra) in keys.items():
                add_to_bucket(groups[group].setdefault(key, new_bucket(**extra)), record)
            add_to_bucket(totals, record)

    result = {name: sorted((_with_totals(b) for b in buckets.values()),
                           key=lambda b: (-b['needs_maintenance'], -b['total_quantity']))
              for name, buckets in groups.items()}
    return {'totals': _with_totals(totals), 'rows': list(rows.values()), 'legacy_pending': pending, **result}
