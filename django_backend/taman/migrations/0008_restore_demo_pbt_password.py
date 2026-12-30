"""Restore the shared demo password for built-in PBT accounts.

Only accounts that still use the old default password are changed, so a
password deliberately set through the environment or by the user is kept.
"""
from django.contrib.auth.hashers import check_password, make_password
from django.db import migrations


OFFICER_PBTS = [
    'MBJB', 'MBIP', 'MBPG', 'MPBP', 'MPKluang', 'MPMuar', 'MPKulai', 'MPSegamat', 'MPPengerang',
    'MPPn', 'MDKT', 'MDLabis', 'MDMersing', 'MDSR', 'MDTangkak', 'MDYP',
]
OLD_DEMO_PASSWORD = 'pbt123'
DEMO_PASSWORD = 'staff123'


def restore_demo_password(apps, schema_editor):
    User = apps.get_model('auth', 'User')
    for code in OFFICER_PBTS:
        user = User.objects.filter(username=f'pbt{code.lower()}').first()
        if user is not None and check_password(OLD_DEMO_PASSWORD, user.password):
            user.password = make_password(DEMO_PASSWORD)
            user.save(update_fields=['password'])


class Migration(migrations.Migration):

    dependencies = [('taman', '0007_filterpreset_userdashboardlayout')]

    operations = [
        migrations.RunPython(restore_demo_password, migrations.RunPython.noop),
    ]
