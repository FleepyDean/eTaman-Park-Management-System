import datetime

from django.test import override_settings
from django.utils import timezone

from taman.apps import check_completeness_weights
from taman.models import ParkFacility, Taman
from taman.services.completeness import evaluate_park, months_before

from .base import ParkTestCase, pdf_upload, png_upload


class CompletenessTests(ParkTestCase):
    def report(self, park, user=None):
        response = self.get(f'/api/taman/{park.pk}/quality/', user or self.officer)
        self.assertEqual(response.status_code, 200, response.content)
        return response.json()['data']

    def flag_codes(self, report):
        return {f['code'] for f in report['flags']}

    def test_filling_gaps_raises_score_and_clears_flags(self):
        park = self.make_park(latitude=None, longitude=None)
        report = self.report(park)
        self.assertEqual(report['score'], 40)  # basic info 30 + freshness 10
        self.assertEqual(self.flag_codes(report), {'coordinates', 'cover_photo', 'documents', 'facilities'})

        self.put(f'/api/taman/{park.pk}/update/', {'latitude': 1.4655, 'longitude': 103.7583}, self.officer)
        self.assertEqual(self.report(park)['score'], 60)

        images = self.upload(f'/api/taman/{park.pk}/upload-image/', {'images': [png_upload('a.png'), png_upload('b.png')]},
                             self.officer).json()
        report = self.report(park)
        self.assertEqual(report['score'], 60)  # uploaded but not yet the cover
        self.assertEqual(next(c for c in report['criteria'] if c['key'] == 'cover_photo')['status'], 'warning')
        self.post(f'/api/taman/{park.pk}/image/{images["images"][0]["id"]}/set-main-cover/', {}, self.officer)
        self.assertEqual(self.report(park)['score'], 75)

        document = self.upload(f'/api/taman/{park.pk}/documents/', {'file': pdf_upload()}, self.officer)
        self.assertEqual(document.status_code, 201, document.content)
        self.assertEqual(self.report(park)['score'], 85)

        ParkFacility.objects.create(taman=park, facility_type=self.playground, quantity=1, condition='Baik')
        report = self.report(park)
        self.assertEqual((report['score'], report['flags'], report['is_complete']), (100, [], True))

        self.delete(f'/api/taman/{park.pk}/documents/{document.json()["data"]["id"]}/delete/', self.officer)
        self.assertEqual(self.report(park)['score'], 90)

    def test_legacy_availability_earns_partial_credit_with_a_warning(self):
        report = evaluate_park(self.make_park(tandas=True))
        facility = next(c for c in report['criteria'] if c['key'] == 'facilities')
        self.assertEqual((facility['status'], facility['earned']), ('warning', 7.5))

    def test_staleness_is_evaluated_at_read_time(self):
        park = self.make_park()
        self.assertNotIn('freshness', self.flag_codes(evaluate_park(park)))
        Taman.objects.filter(pk=park.pk).update(updated_at=timezone.now() - datetime.timedelta(days=400))
        park.refresh_from_db()
        self.assertIn('freshness', self.flag_codes(evaluate_park(park)))
        later = timezone.now() + datetime.timedelta(days=800)
        self.assertIn('freshness', self.flag_codes(evaluate_park(self.make_park(), now=later)))

    def test_month_arithmetic_handles_leap_day(self):
        leap = datetime.datetime(2028, 2, 29, tzinfo=datetime.timezone.utc)
        self.assertEqual(months_before(leap, 12).date(), datetime.date(2027, 2, 28))

    def test_coordinates_outside_johor_are_invalid(self):
        report = evaluate_park(self.make_park(latitude=3.139, longitude=101.686))
        self.assertIn('coordinates', self.flag_codes(report))

    def test_empty_record_scores_within_bounds(self):
        park = Taman.objects.create(nama='', lokasi='', daerah='', jenis='')
        self.assertTrue(0 <= evaluate_park(park)['score'] <= 100)

    @override_settings(PARK_COMPLETENESS_WEIGHTS={'basic_info': 50})
    def test_weights_must_total_100(self):
        self.assertEqual(check_completeness_weights(None)[0].id, 'taman.E001')

    def test_sort_and_filter(self):
        low = self.make_park(nama='Rendah', latitude=None, longitude=None, deskripsi='')
        high = self.make_park(nama='Tinggi')
        other = self.make_park(nama='Kluang', pbt='MPKluang', daerah='Kluang')

        data = self.get('/api/taman/', self.admin, {'sort': 'completeness', 'order': 'asc'}).json()['data']
        self.assertEqual(data[0]['id'], low.id)
        scores = [p['quality']['score'] for p in data]
        self.assertEqual(scores, sorted(scores))

        data = self.get('/api/taman/', self.admin, {'max_score': 30}).json()['data']
        self.assertEqual([p['id'] for p in data], [low.id])

        mine = self.get('/api/taman/', self.officer, {'sort': 'completeness'}).json()['data']
        self.assertEqual({p['id'] for p in mine}, {low.id, high.id})
        everything = self.get('/api/taman/', self.officer).json()['data']
        self.assertNotIn('quality', next(p for p in everything if p['id'] == other.id))
