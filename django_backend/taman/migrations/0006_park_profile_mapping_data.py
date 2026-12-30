"""Reference data for the Park Profile and Mapping Subsystem. Only adds or tags rows.

* Links the four ADP1 availability booleans to master facility types. The booleans
  themselves are untouched, so no quantity or condition is invented for old records.
* Creates the existing eTaman login accounts as Django users so the API can check
  permissions. Existing users are never modified. Set ETAMAN_SEED_DEMO_USERS=false
  to skip. On a public deployment set ETAMAN_ADMIN_PASSWORD and ETAMAN_OFFICER_PASSWORD
  before the first migrate, because the defaults are visible in the source code.
"""
import os

from django.contrib.auth.hashers import make_password
from django.db import migrations

LEGACY_TYPES = [
    ('tandas', 'Tandas', 'Infrastruktur', ['Tandas Awam']),
    ('playground', 'Taman Permainan', 'Kemudahan', ['Playground']),
    ('parking', 'Tempat Letak Kereta', 'Infrastruktur', ['Parking']),
    ('surau', 'Surau / Tempat Ibadat', 'Infrastruktur', ['Surau']),
]

OFFICER_PBTS = [
    'MBJB', 'MBIP', 'MBPG', 'MPBP', 'MPKluang', 'MPMuar', 'MPKulai', 'MPSegamat', 'MPPengerang',
    'MPPn', 'MDKT', 'MDLabis', 'MDMersing', 'MDSR', 'MDTangkak', 'MDYP',
]


def link_facility_types(apps, schema_editor):
    Facility = apps.get_model('taman', 'Facility')
    for key, name, category, aliases in LEGACY_TYPES:
        if Facility.objects.filter(legacy_key=key).exists():
            continue
        for candidate in [name, *aliases]:
            facility = Facility.objects.filter(nama__iexact=candidate, legacy_key='').first()
            if facility:
                Facility.objects.filter(pk=facility.pk).update(legacy_key=key)
                break
        else:
            Facility.objects.create(nama=name, kategori=category, status='Active', legacy_key=key)


def seed_accounts(apps, schema_editor):
    if os.getenv('ETAMAN_SEED_DEMO_USERS', 'true').lower() != 'true':
        return
    User = apps.get_model('auth', 'User')
    UserProfile = apps.get_model('taman', 'UserProfile')
    admin_password = os.getenv('ETAMAN_ADMIN_PASSWORD') or 'admin123'
    officer_password = os.getenv('ETAMAN_OFFICER_PASSWORD') or 'pbt123'
    accounts = [('adminjlnj', admin_password, 'JLNJ_ADMIN', '', 'Admin JLNJ')]
    accounts += [(f'pbt{code.lower()}', officer_password, 'PBT_OFFICER', code, code) for code in OFFICER_PBTS]
    for username, password, role, pbt_code, display_name in accounts:
        if User.objects.filter(username=username).exists():
            continue
        user = User.objects.create(username=username, first_name=display_name, password=make_password(password))
        UserProfile.objects.create(user=user, role=role, pbt_code=pbt_code)


class Migration(migrations.Migration):

    dependencies = [('taman', '0005_park_profile_mapping')]

    operations = [
        migrations.RunPython(link_facility_types, migrations.RunPython.noop),
        migrations.RunPython(seed_accounts, migrations.RunPython.noop),
    ]
