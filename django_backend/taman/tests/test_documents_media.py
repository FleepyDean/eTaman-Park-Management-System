from importlib import import_module

from django.apps import apps
from django.core.files.uploadedfile import SimpleUploadedFile

from taman.models import Taman, TamanImage

from .base import ParkTestCase, pdf_upload, png_upload


class MediaRegressionTests(ParkTestCase):
    """UC034/UC035 image behaviour is unchanged for authorized officers."""

    def test_upload_set_cover_and_delete_image(self):
        park = self.make_park()
        base = f'/api/taman/{park.pk}'
        images = self.upload(f'{base}/upload-image/', {'images': [png_upload('a.png'), png_upload('b.png')]},
                             self.officer).json()['images']
        self.assertEqual(len(images), 2)
        data = self.post(f'{base}/image/{images[1]["id"]}/set-main-cover/', {}, self.officer).json()['data']
        self.assertEqual(data['main_cover_id'], images[1]['id'])
        self.assertEqual(self.delete(f'{base}/image/{images[1]["id"]}/delete/', self.officer).status_code, 200)
        # The one photo left becomes the main photo.
        self.assertEqual(self.get(f'{base}/').json()['data']['main_cover_id'], images[0]['id'])
        self.assertEqual(TamanImage.objects.count(), 1)

    def test_only_photo_becomes_cover_and_later_uploads_keep_it(self):
        park = self.make_park()
        base = f'/api/taman/{park.pk}'
        first = self.upload(f'{base}/upload-image/', {'images': png_upload('a.png')}, self.officer).json()['images'][0]
        self.assertTrue(first['is_main_cover'])
        self.assertEqual(self.get(f'{base}/').json()['data']['main_cover_id'], first['id'])
        self.upload(f'{base}/upload-image/', {'images': png_upload('b.png')}, self.officer)
        self.assertEqual(self.get(f'{base}/').json()['data']['main_cover_id'], first['id'])
        self.assertEqual(TamanImage.objects.filter(is_main_cover=True).count(), 1)

    def test_migration_sets_cover_only_for_single_photo_parks(self):
        single, several = self.make_park(), self.make_park(nama='Taman Dua Gambar')
        image = TamanImage.objects.create(taman=single, image='a.png')
        for name in ('b.png', 'c.png'):
            TamanImage.objects.create(taman=several, image=name)
        updated_at = Taman.objects.get(pk=single.pk).updated_at
        import_module('taman.migrations.0010_single_image_main_cover').set_single_covers(apps, None)
        single.refresh_from_db()
        several.refresh_from_db()
        self.assertEqual((single.main_cover_image_id, single.updated_at), (image.pk, updated_at))
        self.assertIsNone(several.main_cover_image_id)


class DocumentTests(ParkTestCase):
    def setUp(self):
        super().setUp()
        self.park = self.make_park()
        self.url = f'/api/taman/{self.park.pk}/documents/'

    def test_private_documents_are_protected(self):
        created = self.upload(self.url, {'file': pdf_upload(), 'title': 'Geran'}, self.officer).json()['data']
        download = f'{self.url}{created["id"]}/download/'
        self.assertEqual(self.get(self.url).json()['data'], [])
        self.assertEqual(self.get(download).status_code, 401)
        self.assertEqual(self.get(download, self.other_officer).status_code, 403)
        response = self.get(download, self.officer)
        self.assertEqual(b''.join(response.streaming_content), b'%PDF-1.4 test')
        self.assertIn('attachment', response['Content-Disposition'])

    def test_public_documents_are_visible_to_guests(self):
        created = self.upload(self.url, {'file': pdf_upload(), 'is_public': '1'}, self.officer).json()['data']
        self.assertEqual(len(self.get(self.url).json()['data']), 1)
        response = self.get(f'{self.url}{created["id"]}/download/')
        self.assertEqual(response.status_code, 200)
        # Consume rather than close(): a direct close() drops the PostgreSQL test connection.
        self.assertEqual(b''.join(response.streaming_content), b'%PDF-1.4 test')

    def test_validation(self):
        for upload in (
            SimpleUploadedFile('virus.exe', b'MZ'),
            SimpleUploadedFile('fake.pdf', b'<html>'),
            pdf_upload('big.pdf', b'%PDF' + b'0' * (10 * 1024 * 1024)),
        ):
            self.assertEqual(self.upload(self.url, {'file': upload}, self.officer).status_code, 400, upload.name)
        self.assertEqual(self.upload(self.url, {'file': pdf_upload()}, self.other_officer).status_code, 403)
        self.assertEqual(self.upload(self.url, {'file': pdf_upload()}).status_code, 401)
