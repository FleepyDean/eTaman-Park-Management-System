from taman.models import Daerah, Facility

from .base import ParkTestCase


class AdminEndpointAccessTests(ParkTestCase):
    def test_master_data_is_readable_by_all_but_writable_only_by_admins(self):
        district = Daerah.objects.create(nama='Daerah Ujian')
        for entity, pk in (('daerah', district.pk), ('facility', self.toilet.pk)):
            base = f'/api/master/{entity}/'
            self.assertEqual(self.get(base).status_code, 200)
            for user, expected in ((None, 401), (self.officer, 403)):
                self.assertEqual(self.post(f'{base}create/', {'nama': 'Baharu'}, user).status_code, expected)
                self.assertEqual(self.post(base, {'nama': 'Baharu'}, user).status_code, expected)
                self.assertEqual(self.put(f'{base}{pk}/update/', {'nama': 'Lain'}, user).status_code, expected)
                self.assertEqual(self.delete(f'{base}{pk}/delete/', user).status_code, expected)
        self.assertEqual(self.post('/api/master/status-tanah/create/', {'nama': 'X'}).status_code, 401)
        self.assertTrue(Daerah.objects.filter(nama='Daerah Ujian').exists())
        self.assertFalse(Facility.objects.filter(nama='Baharu').exists())

        self.assertEqual(self.post('/api/master/facility/create/', {'nama': 'Baharu'}, self.admin).status_code, 200)
        self.assertEqual(self.delete(f'/api/master/daerah/{district.pk}/delete/', self.admin).status_code, 200)

    def test_accounts_and_audit_log_are_admin_only(self):
        for url in ('/api/admin/users/', '/api/admin/audit-logs/'):
            self.assertEqual(self.get(url).status_code, 401)
            self.assertEqual(self.get(url, self.officer).status_code, 403)
            self.assertEqual(self.get(url, self.admin).status_code, 200)
        for action in ('assign', 'deactivate'):
            url = f'/api/admin/users/{self.officer.pk}/{action}/'
            self.assertEqual(self.post(url, {'role': 'JLNJ_ADMIN'}).status_code, 401)
            self.assertEqual(self.post(url, {'role': 'JLNJ_ADMIN'}, self.officer).status_code, 403)
        self.officer.refresh_from_db()
        self.assertTrue(self.officer.is_active)
        self.assertEqual(self.officer.profile.role, 'PBT_OFFICER')
