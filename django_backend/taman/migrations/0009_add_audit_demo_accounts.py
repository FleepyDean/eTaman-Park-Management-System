"""Create the demo accounts shown in the audit-log examples as real logins."""
from django.contrib.auth.hashers import make_password
from django.db import migrations


DEMO_ACCOUNTS = [
    ('nadia@jlnj.gov.my', 'Nadia', 'Binti Razak', 'admin123', 'JLNJ_ADMIN', 'JLNJ'),
    ('ahmad@mbjb.gov.my', 'Ahmad', 'Faisal Bin Omar', 'staff123', 'PBT_OFFICER', 'MBJB'),
    ('rahim@mdkl.gov.my', 'Rahim', 'Bin Abdullah', 'staff123', 'PBT_OFFICER', 'MDKT'),
]


def add_demo_accounts(apps, schema_editor):
    User = apps.get_model('auth', 'User')
    UserProfile = apps.get_model('taman', 'UserProfile')
    for username, first_name, last_name, password, role, pbt_code in DEMO_ACCOUNTS:
        if User.objects.filter(username=username).exists():
            continue
        user = User.objects.create(
            username=username,
            email=username,
            first_name=first_name,
            last_name=last_name,
            password=make_password(password),
            is_active=True,
        )
        UserProfile.objects.get_or_create(
            user=user,
            defaults={'role': role, 'pbt_code': pbt_code, 'status': 'Active'},
        )


class Migration(migrations.Migration):

    dependencies = [('taman', '0008_restore_demo_pbt_password')]

    operations = [
        migrations.RunPython(add_demo_accounts, migrations.RunPython.noop),
    ]
