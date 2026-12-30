"""Make the only photo of a park its main photo when none was chosen."""
from django.db import migrations
from django.db.models import Count


def set_single_covers(apps, schema_editor):
    Taman = apps.get_model('taman', 'Taman')
    TamanImage = apps.get_model('taman', 'TamanImage')
    parks = Taman.objects.filter(main_cover_image__isnull=True).annotate(total=Count('images')).filter(total=1)
    for park_id in list(parks.values_list('pk', flat=True)):
        image = TamanImage.objects.get(taman_id=park_id)
        TamanImage.objects.filter(pk=image.pk).update(is_main_cover=True)
        # update() keeps updated_at, which feeds the freshness score.
        Taman.objects.filter(pk=park_id).update(main_cover_image_id=image.pk)


class Migration(migrations.Migration):

    dependencies = [('taman', '0009_add_audit_demo_accounts')]

    operations = [
        migrations.RunPython(set_single_covers, migrations.RunPython.noop),
    ]
