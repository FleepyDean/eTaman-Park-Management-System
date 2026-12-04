import json
import os

from django.core.management import call_command
from django.test import override_settings

from taman.models import Daerah, ParkFacility, Taman

from .base import PIN, ParkTestCase, polygon, rectangle


class MapExplorerTests(ParkTestCase):
    def setUp(self):
        super().setUp()
        self.jb = self.make_park(nama='JB', playground=True)
        self.kluang = self.make_park(nama='Kluang', daerah='Kluang', jenis='Taman Wilayah',
                                     pbt='Majlis Perbandaran Kluang (MPKluang)', latitude=2.03, longitude=103.32)
        ParkFacility.objects.create(taman=self.kluang, facility_type=self.playground, quantity=1, condition='Rosak')
        self.kluang_no_pin = self.make_park(nama='Kluang tanpa pin', daerah='Kluang', latitude=None, longitude=None)
        self.make_park(nama='Koordinat salah', latitude=0, longitude=0)

    def names(self, **params):
        body = self.get('/api/map/parks/', data=params).json()
        return {f['properties']['nama'] for f in body['features']}, body['meta']

    def test_public_geojson_excludes_missing_and_invalid_coordinates(self):
        names, meta = self.names()
        self.assertEqual(names, {'JB', 'Kluang'})
        self.assertEqual(meta, {'count': 4, 'mapped': 2, 'without_coordinates': 2})
        feature = self.get('/api/map/parks/').json()['features'][0]
        self.assertEqual(feature['geometry']['coordinates'], [PIN[1], PIN[0]])
        self.assertNotIn('documents', feature['properties'])

    def test_filters_combine(self):
        names, meta = self.names(daerah='Kluang')
        self.assertEqual((names, meta['count']), ({'Kluang'}, 2))
        self.assertEqual(self.names(pbt='MPKluang')[0], {'Kluang'})
        self.assertEqual(self.names(facility=self.playground.id)[0], {'JB', 'Kluang'})
        self.assertEqual(self.names(facility=self.playground.id, jenis='Taman Wilayah')[0], {'Kluang'})
        self.assertEqual(self.names(facility=[self.playground.id, self.toilet.id])[1]['count'], 0)

    def test_bounding_box(self):
        self.assertEqual(self.names(bbox='103.0,1.9,103.5,2.2')[0], {'Kluang'})
        self.assertEqual(self.get('/api/map/parks/', data={'bbox': 'a,b'}).status_code, 400)

    def test_filter_options_come_from_records(self):
        body = self.get('/api/map/filters/').json()
        self.assertIn('Kluang', body['daerah'])
        self.assertIn('MPKluang', [p['value'] for p in body['pbt']])


class BoundaryTests(ParkTestCase):
    def setUp(self):
        super().setUp()
        self.park = self.make_park(keluasan=2.47)  # about 10,000 m2
        self.url = f'/api/taman/{self.park.pk}/boundary/'

    def save(self, geojson, user=None):
        return self.put(self.url, {'boundary_geojson': geojson, 'zoom_level': 17}, user or self.officer)

    def codes(self, response):
        return [e['code'] for e in response.json()['errors']]

    def test_valid_boundary_is_saved_with_geodesic_area(self):
        response = self.save(rectangle(100, 100))
        self.assertEqual(response.status_code, 200, response.content)
        self.assertAlmostEqual(float(response.json()['boundary_area_m2']), 10000, delta=1)
        self.assertEqual(response.json()['verification']['status'], 'match')
        data = self.get(f'/api/taman/{self.park.pk}/').json()['data']
        self.assertEqual(data['boundary_geojson']['type'], 'Polygon')
        self.assertEqual(data['zoom_level'], 17)
        self.assertAlmostEqual(data['center_point']['lat'], PIN[0], places=5)

    def test_mismatch_raises_a_flag_without_overwriting_and_clears_when_corrected(self):
        response = self.save(rectangle(115, 100))
        verification = response.json()['verification']
        self.assertEqual(verification['status'], 'mismatch')
        self.assertAlmostEqual(verification['difference_percent'], 15, delta=0.2)
        self.park.refresh_from_db()
        self.assertEqual(float(self.park.keluasan), 2.47)
        quality = self.get(f'/api/taman/{self.park.pk}/quality/', self.officer).json()['data']
        self.assertIn('area_mismatch', [f['code'] for f in quality['flags']])
        score = quality['score']

        self.put(f'/api/taman/{self.park.pk}/update/', {'keluasan': 2.84}, self.officer)
        quality = self.get(f'/api/taman/{self.park.pk}/quality/', self.officer).json()['data']
        self.assertNotIn('area_mismatch', [f['code'] for f in quality['flags']])
        self.assertEqual(quality['score'], score)  # boundary check carries no weight by default

    @override_settings(PARK_AREA_TOLERANCE_PERCENT=20)
    def test_tolerance_is_configurable(self):
        self.assertEqual(self.save(rectangle(115, 100)).json()['verification']['status'], 'match')

    def test_missing_recorded_area(self):
        for value in (None, 0):
            Taman.objects.filter(pk=self.park.pk).update(keluasan=value)
            self.assertEqual(self.save(rectangle(100, 100)).json()['verification']['status'], 'cannot_compare')

    def test_invalid_polygons_are_rejected(self):
        lat, lng = PIN
        a, b = [lng - .001, lat - .001], [lng + .001, lat + .001]
        c, d = [lng + .001, lat - .001], [lng - .001, lat + .001]
        cases = {
            'self_intersection': polygon([a, b, c, d, a]),
            'too_few_points': polygon([a, b, a]),
            'not_closed': polygon([a, c, b, d]),
            'invalid_geometry': {'type': 'Point', 'coordinates': a},
            'invalid_coordinates': polygon([a, ['x', 1], b, a]),
        }
        for code, geojson in cases.items():
            response = self.save(geojson)
            self.assertEqual(response.status_code, 400, code)
            self.assertEqual(self.codes(response), [code])
        collinear = polygon([[103.1, 1.5], [103.2, 1.5], [103.3, 1.5], [103.1, 1.5]])
        self.assertEqual(self.save(collinear).status_code, 400)
        self.park.refresh_from_db()
        self.assertIsNone(self.park.boundary_geojson)

    def test_pin_must_be_inside(self):
        response = self.save(rectangle(50, 50, latitude=1.47))
        self.assertEqual(self.codes(response), ['pin_outside_boundary'])

    def test_pin_required(self):
        Taman.objects.filter(pk=self.park.pk).update(latitude=None)
        self.assertEqual(self.codes(self.save(rectangle(100, 100))), ['pin_missing'])

    def test_district_check(self):
        self.assertEqual(self.save(rectangle(100, 100)).json()['district_check']['status'], 'unavailable')
        district, _ = Daerah.objects.get_or_create(nama='Johor Bahru')
        district.boundary_geojson = rectangle(1000, 1000, latitude=2.5)
        district.save()
        self.assertEqual(self.codes(self.save(rectangle(100, 100))), ['pin_outside_district'])
        district.boundary_geojson = rectangle(5000, 5000)
        district.save()
        self.assertEqual(self.save(rectangle(100, 100)).json()['district_check']['status'], 'passed')

    def test_moving_the_pin_outside_a_saved_boundary_is_rejected(self):
        self.save(rectangle(100, 100))
        url = f'/api/taman/{self.park.pk}/update/'
        self.assertEqual(self.put(url, {'latitude': 1.48}, self.officer).status_code, 400)
        self.assertEqual(self.put(url, {'latitude': '1.4655000', 'nama': 'Sama'}, self.officer).status_code, 200)
        # Moving pin and boundary together, or removing the boundary, is allowed.
        together = {'latitude': 1.48, 'boundary_geojson': rectangle(100, 100, latitude=1.48)}
        self.assertEqual(self.put(url, together, self.officer).status_code, 200)
        self.assertEqual(self.put(url, {'latitude': 1.49, 'boundary_geojson': None}, self.officer).status_code, 200)

    def test_remove_boundary_and_authorization(self):
        self.save(rectangle(100, 100))
        self.assertEqual(self.save(rectangle(100, 100), self.other_officer).status_code, 403)
        self.assertEqual(self.delete(self.url, self.other_officer).status_code, 403)
        self.assertEqual(self.delete(self.url, self.officer).json()['verification']['status'], 'no_boundary')

    def test_preview_does_not_save(self):
        body = {'taman_id': self.park.pk, 'boundary_geojson': rectangle(115, 100), 'latitude': PIN[0],
                'longitude': PIN[1], 'daerah': 'Johor Bahru', 'keluasan': '2.47'}
        response = self.post('/api/boundary/validate/', body, self.officer).json()
        self.assertTrue(response['valid'])
        self.assertEqual(response['verification']['status'], 'mismatch')
        self.park.refresh_from_db()
        self.assertIsNone(self.park.boundary_geojson)

    def test_import_district_boundaries_command(self):
        Daerah.objects.get_or_create(nama='Johor Bahru')
        path = os.path.join(self.media, 'districts.geojson')
        with open(path, 'w', encoding='utf-8') as handle:
            json.dump({'type': 'FeatureCollection', 'features': [
                {'type': 'Feature', 'properties': {'district': 'johor bahru'}, 'geometry': rectangle(5000, 5000)},
            ]}, handle)
        call_command('import_district_boundaries', path, verbosity=0, stdout=open(os.devnull, 'w'))
        self.assertIsNotNone(Daerah.objects.get(nama='Johor Bahru').boundary_geojson)
