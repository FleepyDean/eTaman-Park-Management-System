"""Load official district boundaries into Daerah.boundary_geojson from a GeoJSON file."""
import json

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from shapely.geometry import mapping, shape

from taman.models import Daerah


class Command(BaseCommand):
    help = ('Import district boundaries (WGS84 GeoJSON FeatureCollection) used to check park pins. '
            'Use an authoritative source such as JUPEM or DOSM open data.')

    def add_arguments(self, parser):
        parser.add_argument('file')
        parser.add_argument('--name-property', default='district',
                            help='Feature property holding the district name (default: district)')
        parser.add_argument('--dry-run', action='store_true')

    def handle(self, *args, **options):
        try:
            with open(options['file'], encoding='utf-8') as handle:
                features = json.load(handle)['features']
        except (OSError, ValueError, KeyError) as exc:
            raise CommandError(f'Cannot read GeoJSON FeatureCollection: {exc}')

        districts = {d.nama.strip().lower(): d for d in Daerah.objects.all()}
        updates = {}
        for feature in features:
            name = str(feature.get('properties', {}).get(options['name_property'], '')).strip().lower()
            district = districts.get(name)
            if district is None:
                continue
            geometry = shape(feature['geometry'])
            if geometry.geom_type not in ('Polygon', 'MultiPolygon') or not geometry.is_valid:
                raise CommandError(f'Invalid geometry for district "{district.nama}".')
            min_x, min_y, max_x, max_y = geometry.bounds
            if not (-180 <= min_x <= max_x <= 180 and -90 <= min_y <= max_y <= 90):
                raise CommandError(f'"{district.nama}" is not in longitude/latitude (WGS84).')
            updates[district.pk] = (district, json.loads(json.dumps(mapping(geometry))))

        if not updates:
            raise CommandError(f'No feature matched a Daerah by property "{options["name_property"]}".')
        if not options['dry_run']:
            with transaction.atomic():
                for district, geometry in updates.values():
                    district.boundary_geojson = geometry
                    district.save(update_fields=['boundary_geojson', 'updated_at'])
        verb = 'Would update' if options['dry_run'] else 'Updated'
        self.stdout.write(self.style.SUCCESS(
            f'{verb} {len(updates)} district(s): {", ".join(sorted(d.nama for d, _ in updates.values()))}'))
        missing = sorted(d.nama for d in districts.values() if d.pk not in updates and not d.boundary_geojson)
        if missing:
            self.stdout.write(self.style.WARNING(f'Still without boundary data: {", ".join(missing)}'))
