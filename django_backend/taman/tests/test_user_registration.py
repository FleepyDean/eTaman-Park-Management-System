from django.contrib.auth.models import User

from taman.models import Daerah

from .base import ParkTestCase


class RegistrationApprovalTests(ParkTestCase):
    password = 'KataLaluan!2026'

    def register(self, username='pegawai.baharu', email='baharu@example.com', password=None):
        return self.post('/api/auth/register/', {
            'username': username,
            'email': email,
            'password': password or self.password,
        })

    def test_registration_creates_pending_inactive_account_in_admin_queue(self):
        response = self.register()

        self.assertEqual(response.status_code, 201, response.content)
        user = User.objects.get(username='pegawai.baharu')
        self.assertFalse(user.is_active)
        self.assertEqual(user.email, 'baharu@example.com')
        self.assertTrue(user.check_password(self.password))
        self.assertEqual(user.profile.status, 'Pending')
        self.assertEqual(user.profile.role, 'PBT_OFFICER')

        denied = self.post('/api/auth/login/', {
            'username': user.username, 'password': self.password,
        })
        self.assertEqual(denied.status_code, 401)

        listing = self.get('/api/admin/users/', self.admin)
        self.assertEqual(listing.status_code, 200)
        row = next(item for item in listing.json()['data'] if item['id'] == user.id)
        self.assertEqual(row['username'], 'pegawai.baharu')
        self.assertEqual(row['email'], 'baharu@example.com')
        self.assertEqual(row['approval_status'], 'PENDING')
        self.assertEqual(row['status'], 'pending')
        self.assertEqual(row['role'], 'PBT_OFFICER')
        self.assertNotIn('ali@mpjb.gov.my', [item['email'] for item in listing.json()['data']])

    def test_registration_rejects_duplicates_and_invalid_input(self):
        self.assertEqual(self.register().status_code, 201)
        duplicate_username = self.register(email='lain@example.com')
        self.assertEqual(duplicate_username.status_code, 400)
        duplicate_email = self.register(username='pegawai.lain')
        self.assertEqual(duplicate_email.status_code, 400)

        self.assertEqual(self.register('bad name', 'satu@example.com').status_code, 400)
        self.assertEqual(self.register('pendek', 'dua@example.com', '123').status_code, 400)
        self.assertEqual(self.register('emel.salah', 'bukan-emel').status_code, 400)
        self.assertEqual(User.objects.filter(username='pegawai.baharu').count(), 1)
        self.assertFalse(User.objects.filter(username__in=['bad name', 'pendek', 'emel.salah']).exists())

    def test_admin_can_approve_and_new_user_can_then_log_in(self):
        self.assertEqual(self.register().status_code, 201)
        user = User.objects.get(username='pegawai.baharu')
        Daerah.objects.create(nama='Johor Bahru')

        denied = self.post(f'/api/admin/users/{user.pk}/approve/', {
            'district': 'Johor Bahru', 'role': 'PBT_OFFICER',
        })
        self.assertEqual(denied.status_code, 401)
        forbidden = self.post(f'/api/admin/users/{user.pk}/approve/', {
            'district': 'Johor Bahru', 'role': 'PBT_OFFICER',
        }, self.officer)
        self.assertEqual(forbidden.status_code, 403)
        invalid = self.post(f'/api/admin/users/{user.pk}/approve/', {
            'district': 'Daerah Tidak Wujud', 'role': 'PBT_OFFICER',
        }, self.admin)
        self.assertEqual(invalid.status_code, 400)

        response = self.post(f'/api/admin/users/{user.pk}/approve/', {
            'district': 'Johor Bahru', 'role': 'PBT_OFFICER',
        }, self.admin)
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(response.json()['data']['approval_status'], 'ACTIVE')
        self.assertEqual(response.json()['data']['status'], 'active')
        user.refresh_from_db()
        self.assertTrue(user.is_active)
        self.assertEqual(user.profile.status, 'Active')
        self.assertEqual(user.profile.district.nama, 'Johor Bahru')

        login = self.post('/api/auth/login/', {
            'username': 'pegawai.baharu', 'password': self.password,
        })
        self.assertEqual(login.status_code, 200, login.content)
        self.assertEqual(login.json()['user']['role'], 'PBT')
        self.assertEqual(login.json()['user']['district'], 'Johor Bahru')

        listing = self.get('/api/admin/users/', self.admin).json()['data']
        row = next(item for item in listing if item['id'] == user.id)
        self.assertEqual(row['approval_status'], 'ACTIVE')
        self.assertEqual(row['status'], 'active')

    def test_admin_can_reject_and_rejected_user_cannot_log_in(self):
        self.assertEqual(self.register().status_code, 201)
        user = User.objects.get(username='pegawai.baharu')

        response = self.post(f'/api/admin/users/{user.pk}/reject/', {
            'reason': 'Maklumat tidak lengkap',
        }, self.admin)
        self.assertEqual(response.status_code, 200, response.content)
        user.refresh_from_db()
        self.assertFalse(user.is_active)
        self.assertEqual(user.profile.status, 'Rejected')

        login = self.post('/api/auth/login/', {
            'username': 'pegawai.baharu', 'password': self.password,
        })
        self.assertEqual(login.status_code, 401)
        listing = self.get('/api/admin/users/', self.admin).json()['data']
        row = next(item for item in listing if item['id'] == user.id)
        self.assertEqual(row['approval_status'], 'REJECTED')
        self.assertEqual(row['status'], 'rejected')

        cannot_use_toggle = self.post(f'/api/admin/users/{user.pk}/activate/', {}, self.admin)
        self.assertEqual(cannot_use_toggle.status_code, 400)
        user.refresh_from_db()
        self.assertFalse(user.is_active)

    def test_admin_can_assign_role_and_toggle_existing_account(self):
        Daerah.objects.create(nama='Kluang')
        pk = self.officer.pk
        assign = self.post(f'/api/admin/users/{pk}/assign/', {
            'district': 'Kluang', 'role': 'JLNJ_ADMIN',
        }, self.admin)
        self.assertEqual(assign.status_code, 200, assign.content)
        self.officer.refresh_from_db()
        self.assertEqual(self.officer.profile.role, 'JLNJ_ADMIN')
        self.assertEqual(self.officer.profile.district.nama, 'Kluang')

        deactivate = self.post(f'/api/admin/users/{pk}/deactivate/', {}, self.admin)
        self.assertEqual(deactivate.status_code, 200, deactivate.content)
        self.officer.refresh_from_db()
        self.assertFalse(self.officer.is_active)
        self.assertEqual(self.officer.profile.status, 'Inactive')

        activate = self.post(f'/api/admin/users/{pk}/activate/', {}, self.admin)
        self.assertEqual(activate.status_code, 200, activate.content)
        self.officer.refresh_from_db()
        self.assertTrue(self.officer.is_active)
        self.assertEqual(self.officer.profile.status, 'Active')
