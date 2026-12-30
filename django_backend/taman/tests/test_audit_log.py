import datetime

from django.contrib.auth.models import User

from taman.models import AuditLog

from .base import ParkTestCase


class DemoAuditAccountTests(ParkTestCase):
    def test_demo_accounts_can_log_in_and_each_login_is_logged(self):
        accounts = [
            ('nadia@jlnj.gov.my', 'admin123', 'JLNJ_ADMIN'),
            ('ahmad@mbjb.gov.my', 'staff123', 'PBT'),
            ('rahim@mdkl.gov.my', 'staff123', 'PBT'),
        ]
        for username, password, role in accounts:
            response = self.post('/api/auth/login/', {'username': username, 'password': password})
            self.assertEqual(response.status_code, 200, response.content)
            self.assertEqual(response.json()['user']['role'], role)

        logged = AuditLog.objects.filter(action_type='LOGIN').order_by('id')
        self.assertEqual(
            [(log.user.username, log.user.email) for log in logged],
            [(username, username) for username, _, _ in accounts],
        )


class AuditLoggingTests(ParkTestCase):
    def setUp(self):
        super().setUp()
        self.actor = User.objects.get(username='ahmad@mbjb.gov.my')
        self.park = self.make_park(nama='Taman Ujian', daerah='Johor Bahru', pbt='MBJB')
        AuditLog.objects.all().delete()

    def test_edit_name_and_district_records_actor_and_before_after_values(self):
        response = self.put(f'/api/taman/{self.park.pk}/update/', {
            'nama': 'Taman Ujian Baharu', 'daerah': 'Kluang',
        }, self.actor)

        self.assertEqual(response.status_code, 200, response.content)
        log = AuditLog.objects.get()
        self.assertEqual(log.user, self.actor)
        self.assertEqual(log.action_type, 'UPDATE')
        self.assertIn('nama: "Taman Ujian" -> "Taman Ujian Baharu"', log.description)
        self.assertIn('daerah: "Johor Bahru" -> "Kluang"', log.description)
        self.assertIsNotNone(log.ip_address)

    def test_adding_facility_records_is_logged_in_both_write_paths(self):
        base = f'/api/taman/{self.park.pk}/facilities/'
        added = self.post(base, {
            'facility_type_id': self.playground.id, 'quantity': 3, 'condition': 'Baik',
        }, self.actor)
        self.assertEqual(added.status_code, 201, added.content)
        log = AuditLog.objects.latest('id')
        self.assertEqual(log.action_type, 'CREATE')
        self.assertIn('Menambah kemudahan "Taman Permainan"', log.description)
        self.assertIn('Taman Ujian', log.description)
        self.assertIn('3 unit, Baik', log.description)

        updated = self.put(f'/api/taman/{self.park.pk}/update/', {
            'facility_records': [{
                'facility_type_id': self.toilet.id, 'quantity': 2, 'condition': 'Baik',
            }],
        }, self.actor)
        self.assertEqual(updated.status_code, 200, updated.content)
        log = AuditLog.objects.latest('id')
        self.assertEqual(log.action_type, 'UPDATE')
        self.assertIn('kemudahan dikemas kini', log.description)

    def test_admin_master_changes_are_logged_and_listed_by_real_username(self):
        response = self.post('/api/master/facility/create/', {'nama': 'Gazebo Audit'}, self.admin)
        self.assertEqual(response.status_code, 200, response.content)
        log = AuditLog.objects.get()
        self.assertEqual(log.user, self.admin)
        self.assertEqual(log.action_type, 'CREATE')
        self.assertEqual(log.description, 'Menambah jenis kemudahan baharu: "Gazebo Audit"')

        listing = self.get('/api/admin/audit-logs/', self.admin)
        self.assertEqual(listing.status_code, 200)
        row = listing.json()['data'][0]
        self.assertEqual(row['user_email'], 'adminjlnj')
        self.assertEqual(row['description'], log.description)

    def test_reads_failed_writes_and_secrets_never_reach_log_description(self):
        url = f'/api/taman/{self.park.pk}/update/'
        self.assertEqual(self.get(f'/api/taman/{self.park.pk}/', self.actor).status_code, 200)
        self.assertEqual(self.put(url, {'nama': 'Tidak Dibenarkan'}, self.other_officer).status_code, 403)
        self.assertEqual(AuditLog.objects.count(), 0)

        changed = self.post('/api/auth/change-password/', {'password': 'RahsiaBaharu!2026'}, self.actor)
        self.assertEqual(changed.status_code, 200, changed.content)
        log = AuditLog.objects.get()
        self.assertEqual(log.action_type, 'UPDATE')
        self.assertEqual(log.description, 'Menukar kata laluan akaun')
        self.assertNotIn('RahsiaBaharu!2026', log.description)

    def test_admin_account_actions_are_logged_with_the_target(self):
        response = self.post(f'/api/admin/users/{self.officer.pk}/deactivate/', {}, self.admin)
        self.assertEqual(response.status_code, 200, response.content)
        log = AuditLog.objects.get()
        self.assertEqual(log.user, self.admin)
        self.assertEqual(log.action_type, 'DEACTIVATE')
        self.assertEqual(log.description, 'Menyahaktifkan akaun: pbtmbjb')

    def test_times_are_shown_in_malaysia_time(self):
        moment = datetime.datetime(2026, 12, 30, 17, 19, 59, tzinfo=datetime.timezone.utc)
        log = AuditLog.objects.create(user=self.admin, action_type='CREATE', description='Ujian')
        AuditLog.objects.filter(pk=log.pk).update(timestamp=moment)
        User.objects.filter(pk=self.officer.pk).update(last_login=moment)

        logs = self.get('/api/admin/audit-logs/', self.admin).json()['data']
        self.assertEqual(logs[0]['timestamp'], '2026-12-31 01:19:59')
        users = self.get('/api/admin/users/', self.admin).json()['data']
        officer = next(user for user in users if user['id'] == self.officer.pk)
        self.assertEqual(officer['last_login'], '2026-12-31 01:19')
