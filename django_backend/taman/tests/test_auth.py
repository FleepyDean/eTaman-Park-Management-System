from taman.models import Daerah, Taman, UserProfile

from .base import ParkTestCase, png_upload


class LoginTests(ParkTestCase):
    def test_existing_accounts_can_log_in(self):
        response = self.post('/api/auth/login/', {'username': 'pbtmbjb', 'password': 'staff123'})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['user']['role'], 'PBT')
        self.assertEqual(response.json()['user']['pbtCode'], 'MBJB')
        token = response.json()['token']
        me = self.client.get('/api/auth/me/', HTTP_AUTHORIZATION=f'Bearer {token}')
        self.assertEqual(me.status_code, 200)

    def test_wrong_password_and_deactivated_account_are_rejected(self):
        self.assertEqual(self.post('/api/auth/login/', {'username': 'pbtmbjb', 'password': 'x'}).status_code, 401)
        headers = self.auth(self.officer)
        UserProfile.objects.filter(user=self.officer).update(status='Inactive')
        self.assertEqual(self.post('/api/auth/login/', {'username': 'pbtmbjb', 'password': 'staff123'}).status_code, 401)
        self.assertEqual(self.client.get('/api/auth/me/', **headers).status_code, 401)

    def test_changing_password_revokes_old_token(self):
        old = self.auth(self.officer)
        response = self.client.post('/api/auth/change-password/', '{"password": "kata-laluan-baru"}',
                                    content_type='application/json', **old)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.client.get('/api/auth/me/', **old).status_code, 401)

    def test_forged_token_is_rejected(self):
        response = self.client.get('/api/auth/me/', HTTP_AUTHORIZATION='Bearer abc.def')
        self.assertEqual(response.status_code, 401)


class JurisdictionTests(ParkTestCase):
    def setUp(self):
        super().setUp()
        # The park form stores the full PBT name; seed data and imports store the code.
        self.park = self.make_park(pbt='Majlis Bandaraya Johor Bahru (MBJB)')

    def test_guests_can_search_and_view(self):
        self.assertEqual(self.get('/api/taman/', data={'search': 'Ujian'}).json()['count'], 1)
        data = self.get(f'/api/taman/{self.park.pk}/').json()['data']
        self.assertEqual(data['nama'], 'Taman Ujian')
        self.assertFalse(data['can_manage'])
        self.assertNotIn('quality', data)

    def test_writes_require_login(self):
        pk = self.park.pk
        self.assertEqual(self.post('/api/taman/create/', {'nama': 'x'}).status_code, 401)
        self.assertEqual(self.put(f'/api/taman/{pk}/update/', {'nama': 'x'}).status_code, 401)
        self.assertEqual(self.delete(f'/api/taman/{pk}/delete/').status_code, 401)
        self.assertEqual(self.upload(f'/api/taman/{pk}/upload-image/', {'images': png_upload()}).status_code, 401)
        self.assertEqual(self.put(f'/api/taman/{pk}/boundary/', {}).status_code, 401)
        self.assertEqual(self.get(f'/api/taman/{pk}/quality/').status_code, 401)
        self.assertEqual(self.get('/api/facilities/aggregate/').status_code, 401)
        self.assertEqual(self.get('/api/taman/', data={'sort': 'completeness'}).status_code, 401)

    def test_officer_cannot_touch_another_pbts_park(self):
        pk, user = self.park.pk, self.other_officer
        self.assertEqual(self.put(f'/api/taman/{pk}/update/', {'nama': 'x'}, user).status_code, 403)
        self.assertEqual(self.delete(f'/api/taman/{pk}/delete/', user).status_code, 403)
        self.assertEqual(self.upload(f'/api/taman/{pk}/upload-image/', {'images': png_upload()}, user).status_code, 403)
        self.assertEqual(self.post(f'/api/taman/{pk}/facilities/', {}, user).status_code, 403)
        self.assertEqual(self.put(f'/api/taman/{pk}/boundary/', {}, user).status_code, 403)
        self.assertEqual(self.get(f'/api/taman/{pk}/quality/', user).status_code, 403)
        self.assertTrue(Taman.objects.filter(pk=pk, nama='Taman Ujian').exists())

    def test_officer_manages_own_park_but_cannot_move_it_away(self):
        pk = self.park.pk
        self.assertEqual(self.put(f'/api/taman/{pk}/update/', {'nama': 'Baharu'}, self.officer).status_code, 200)
        response = self.put(f'/api/taman/{pk}/update/', {'PBT': 'MPKluang'}, self.officer)
        self.assertEqual(response.status_code, 403)

    def test_officer_creates_only_within_jurisdiction(self):
        body = {'nama': 'Baru', 'lokasi': 'A', 'daerah': 'Kluang', 'jenis': 'Taman Tempatan', 'PBT': 'MPKluang'}
        self.assertEqual(self.post('/api/taman/create/', body, self.officer).status_code, 403)
        # An import row without a PBT is assigned to the officer's own PBT.
        response = self.post('/api/taman/create/', {**body, 'PBT': ''}, self.officer)
        self.assertEqual(response.status_code, 201, response.content)
        self.assertIn('MBJB', response.json()['data']['PBT'])
        self.assertEqual(self.post('/api/taman/create/', body, self.admin).status_code, 201)

    def test_district_assignment_applies_when_officer_has_no_pbt(self):
        district, _ = Daerah.objects.get_or_create(nama='Johor Bahru')
        UserProfile.objects.filter(user=self.other_officer).update(pbt_code='', district=district)
        response = self.put(f'/api/taman/{self.park.pk}/update/', {'nama': 'Ya'}, self.other_officer)
        self.assertEqual(response.status_code, 200)

    def test_legacy_django_pages_cannot_be_written_anonymously(self):
        self.assertEqual(self.client.post(f'/taman/{self.park.pk}/delete/').status_code, 403)
        self.assertTrue(Taman.objects.filter(pk=self.park.pk).exists())
