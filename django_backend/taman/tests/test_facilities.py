import datetime

from django.utils import timezone

from taman.models import Facility, ParkFacility

from .base import ParkTestCase


class FacilityRecordTests(ParkTestCase):
    def setUp(self):
        super().setUp()
        self.park = self.make_park(tandas=True)
        self.url = f'/api/taman/{self.park.pk}/update/'

    def record(self, quantity=1, condition='Baik', facility=None, **extra):
        return {'facility_type_id': (facility or self.playground).id, 'quantity': quantity,
                'condition': condition, **extra}

    def save_records(self, records, **extra):
        return self.put(self.url, {'facility_records': records, **extra}, self.officer)

    def test_three_playgrounds_two_good_one_damaged(self):
        response = self.save_records([
            self.record(2, 'Baik', remarks='dalaman'),
            self.record(1, 'Rosak', last_inspected='2026-01-15'),
        ])
        self.assertEqual(response.status_code, 200, response.content)
        # Re-read as a guest, as after a page refresh.
        data = self.get(f'/api/taman/{self.park.pk}/').json()['data']
        playground = next(t for t in data['facility_summary']['types'] if t['legacy_key'] == 'playground')
        self.assertEqual(playground['total_quantity'], 3)
        self.assertEqual(playground['by_condition'], {'Baik': 2, 'Perlu Dibaiki': 0, 'Rosak': 1})
        self.assertEqual(playground['needs_maintenance'], 1)
        self.assertTrue(data['kemudahan']['playground'])
        self.assertNotIn('remarks', data['facility_records'][0])
        managed = self.get(f'/api/taman/{self.park.pk}/', self.officer).json()['data']
        self.assertIn('dalaman', [r['remarks'] for r in managed['facility_records']])

    def test_legacy_availability_is_kept_without_inventing_a_condition(self):
        summary = self.get(f'/api/taman/{self.park.pk}/facilities/').json()['summary']
        self.assertEqual(summary['total_quantity'], 0)
        self.assertEqual([p['legacy_key'] for p in summary['legacy_pending']], ['tandas'])
        self.save_records([self.record(2)])
        summary = self.get(f'/api/taman/{self.park.pk}/facilities/').json()['summary']
        self.assertEqual([p['legacy_key'] for p in summary['legacy_pending']], ['tandas'])

    def test_invalid_input_is_rejected_and_nothing_is_saved(self):
        tomorrow = (timezone.localdate() + datetime.timedelta(days=1)).isoformat()
        inactive = Facility.objects.create(nama='Gazebo Lama', status='Inactive')
        bad = [
            self.record(0), self.record(-2), self.record(1.5), self.record('dua'), self.record(True),
            self.record(condition='Bagus'), self.record(last_inspected=tomorrow),
            self.record(last_inspected='15/01/2026'),
            {'facility_type_id': 999999, 'quantity': 1, 'condition': 'Baik'},
            self.record(facility=inactive),
        ]
        for row in bad:
            response = self.save_records([self.record(), row], nama='Tidak Disimpan')
            self.assertEqual(response.status_code, 400, row)
        self.park.refresh_from_db()
        self.assertEqual(self.park.nama, 'Taman Ujian')
        self.assertEqual(ParkFacility.objects.count(), 0)

    def test_today_is_a_valid_inspection_date(self):
        response = self.save_records([self.record(last_inspected=timezone.localdate().isoformat())])
        self.assertEqual(response.status_code, 200)

    def test_deactivated_type_stays_editable_on_existing_records(self):
        gazebo = Facility.objects.create(nama='Gazebo')
        self.save_records([self.record(facility=gazebo)])
        Facility.objects.filter(pk=gazebo.pk).update(status='Inactive')
        record = ParkFacility.objects.get()
        response = self.save_records([{**self.record(4, facility=gazebo), 'id': record.id}])
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(ParkFacility.objects.get().quantity, 4)

    def test_omitting_records_leaves_them_untouched(self):
        self.save_records([self.record(2)])
        self.put(self.url, {'nama': 'Lain', 'kemudahan': {'playground': False}}, self.officer)
        self.assertEqual(ParkFacility.objects.count(), 1)
        self.park.refresh_from_db()
        self.assertTrue(self.park.playground)

    def test_create_edit_delete_single_record(self):
        base = f'/api/taman/{self.park.pk}/facilities/'
        created = self.post(base, self.record(2, 'Perlu Dibaiki'), self.officer)
        self.assertEqual(created.status_code, 201, created.content)
        item = f'{base}{created.json()["id"]}/'
        updated = self.put(item, {'quantity': 5}, self.officer)
        self.assertEqual(updated.json()['summary']['total_quantity'], 5)
        self.assertEqual(self.put(item, {'quantity': 0}, self.officer).status_code, 400)
        self.assertEqual(self.delete(item, self.officer).json()['summary']['total_quantity'], 0)
        self.park.refresh_from_db()
        self.assertFalse(self.park.playground)
        self.assertTrue(self.park.tandas)

    def test_record_of_another_park_cannot_be_claimed(self):
        other = self.make_park(nama='Lain')
        record = ParkFacility.objects.create(taman=other, facility_type=self.playground, quantity=1, condition='Baik')
        response = self.save_records([{**self.record(), 'id': record.id}])
        self.assertEqual(response.status_code, 400)

    def test_removing_all_records_follows_the_submitted_availability(self):
        self.save_records([self.record()])
        self.save_records([], kemudahan={'playground': False})
        self.park.refresh_from_db()
        self.assertFalse(self.park.playground)


class AggregateTests(ParkTestCase):
    def test_summary_matches_spec_example_and_is_scoped(self):
        jb = self.make_park()
        kluang = self.make_park(nama='Taman Kluang', daerah='Kluang', pbt='MPKluang')
        for park, facility, quantity, condition in [
            (jb, self.playground, 10, 'Baik'), (jb, self.toilet, 3, 'Perlu Dibaiki'),
            (jb, self.playground, 2, 'Rosak'), (kluang, self.playground, 7, 'Baik'),
        ]:
            ParkFacility.objects.create(taman=park, facility_type=facility, quantity=quantity, condition=condition)

        data = self.get('/api/facilities/aggregate/', self.officer).json()['data']
        self.assertEqual(data['totals']['total_quantity'], 15)
        self.assertEqual(data['totals']['needs_maintenance'], 5)
        self.assertEqual([p['taman_id'] for p in data['by_park']], [jb.id])

        admin = self.get('/api/facilities/aggregate/', self.admin).json()['data']
        self.assertEqual(admin['totals']['total_quantity'], 22)
        self.assertEqual({d['daerah'] for d in admin['by_district']}, {'Johor Bahru', 'Kluang'})
        filtered = self.get('/api/facilities/aggregate/', self.admin,
                            {'daerah': 'Johor Bahru', 'condition': 'Rosak'}).json()['data']
        self.assertEqual(filtered['totals']['total_quantity'], 2)
        self.assertEqual(sum(r['quantity'] for r in filtered['rows']), 2)
