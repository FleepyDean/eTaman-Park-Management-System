from taman.models import Facility, ParkFacility, StatusTanah

from .base import ParkTestCase


class MasterDataDeleteTests(ParkTestCase):
    def test_unused_facility_is_permanently_deleted(self):
        facility = Facility.objects.create(nama='Gazebo Ujian')

        response = self.delete(f'/api/master/facility/{facility.pk}/delete/', self.admin)

        self.assertEqual(response.status_code, 200, response.content)
        self.assertTrue(response.json()['success'])
        self.assertFalse(Facility.objects.filter(pk=facility.pk).exists())

    def test_facility_in_use_is_protected_and_can_be_deactivated(self):
        park = self.make_park()
        ParkFacility.objects.create(
            taman=park, facility_type=self.playground, quantity=2, condition='Baik',
        )

        free_facility = Facility.objects.create(nama='Gazebo Bebas')
        listing = self.get('/api/master/facility/').json()['data']
        used = next(item for item in listing if item['id'] == self.playground.id)
        unused = next(item for item in listing if item['id'] == free_facility.id)
        self.assertEqual(used['usage_count'], 1)
        self.assertEqual(unused['usage_count'], 0)

        response = self.delete(f'/api/master/facility/{self.playground.pk}/delete/', self.admin)
        self.assertEqual(response.status_code, 409)
        self.assertFalse(response.json()['success'])
        self.assertEqual(response.json()['usage_count'], 1)
        self.assertTrue(Facility.objects.filter(pk=self.playground.pk, status='Active').exists())

        response = self.post(
            f'/api/master/facility/{self.playground.pk}/deactivate/', {}, self.admin,
        )
        self.assertEqual(response.status_code, 200, response.content)
        self.playground.refresh_from_db()
        self.assertEqual(self.playground.status, 'Inactive')
        self.assertTrue(ParkFacility.objects.filter(facility_type=self.playground).exists())

        response = self.delete(f'/api/master/facility/{self.playground.pk}/delete/', self.admin)
        self.assertEqual(response.status_code, 409)
        self.assertTrue(Facility.objects.filter(pk=self.playground.pk).exists())

    def test_tandas_keeps_hard_coded_demo_dependency_and_can_be_deactivated(self):
        self.assertFalse(ParkFacility.objects.filter(facility_type=self.toilet).exists())
        listing = self.get('/api/master/facility/').json()['data']
        tandas = next(item for item in listing if item['id'] == self.toilet.id)
        self.assertEqual(tandas['usage_count'], 12)

        response = self.delete(f'/api/master/facility/{self.toilet.pk}/delete/', self.admin)
        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.json()['usage_count'], 12)
        self.assertTrue(Facility.objects.filter(pk=self.toilet.pk, status='Active').exists())

        response = self.post(
            f'/api/master/facility/{self.toilet.pk}/deactivate/', {}, self.admin,
        )
        self.assertEqual(response.status_code, 200, response.content)
        self.toilet.refresh_from_db()
        self.assertEqual(self.toilet.status, 'Inactive')
        self.assertTrue(Facility.objects.filter(pk=self.toilet.pk).exists())

    def test_status_tanah_test_keeps_hard_coded_dependency_and_other_status_is_deleted(self):
        test_status, _ = StatusTanah.objects.get_or_create(nama='Test', defaults={'keterangan': 'ujian'})
        removable = StatusTanah.objects.create(nama='Status Boleh Padam')

        listing = self.get('/api/master/status-tanah/').json()['data']
        locked = next(item for item in listing if item['id'] == test_status.id)
        ordinary = next(item for item in listing if item['id'] == removable.id)
        self.assertEqual(locked['usage_count'], 20)
        self.assertEqual(ordinary['usage_count'], 0)

        response = self.delete(f'/api/master/status-tanah/{test_status.pk}/delete/', self.admin)
        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.json()['usage_count'], 20)
        self.assertTrue(StatusTanah.objects.filter(pk=test_status.pk, status='Active').exists())

        response = self.post(
            f'/api/master/status-tanah/{test_status.pk}/deactivate/', {}, self.admin,
        )
        self.assertEqual(response.status_code, 200, response.content)
        test_status.refresh_from_db()
        self.assertEqual(test_status.status, 'Inactive')
        self.assertTrue(StatusTanah.objects.filter(pk=test_status.pk).exists())

        response = self.delete(f'/api/master/status-tanah/{removable.pk}/delete/', self.admin)
        self.assertEqual(response.status_code, 200, response.content)
        self.assertFalse(StatusTanah.objects.filter(pk=removable.pk).exists())

    def test_master_data_deletes_require_admin(self):
        facility = Facility.objects.create(nama='Gazebo Ujian')
        url = f'/api/master/facility/{facility.pk}/delete/'

        self.assertEqual(self.delete(url).status_code, 401)
        self.assertEqual(self.delete(url, self.officer).status_code, 403)
        self.assertEqual(self.post(f'/api/master/facility/{facility.pk}/deactivate/', {}).status_code, 401)
        self.assertTrue(Facility.objects.filter(pk=facility.pk).exists())
