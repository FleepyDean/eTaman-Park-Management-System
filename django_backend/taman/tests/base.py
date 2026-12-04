import io
import json
import shutil
import tempfile

from django.contrib.auth.models import User
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from PIL import Image
from pyproj import Geod

from taman.authz import issue_token
from taman.models import Facility, Taman

GEOD = Geod(ellps='WGS84')
PIN = (1.4655, 103.7583)  # latitude, longitude


def rectangle(width_m, height_m, latitude=PIN[0], longitude=PIN[1]):
    """GeoJSON rectangle of the given size in metres, centred on a point."""
    def move(lng, lat, azimuth, distance):
        lng2, lat2, _ = GEOD.fwd(lng, lat, azimuth, distance)
        return lng2, lat2
    west = move(longitude, latitude, 270, width_m / 2)[0]
    east = move(longitude, latitude, 90, width_m / 2)[0]
    south = move(longitude, latitude, 180, height_m / 2)[1]
    north = move(longitude, latitude, 0, height_m / 2)[1]
    return polygon([[west, south], [east, south], [east, north], [west, north], [west, south]])


def polygon(ring):
    return {'type': 'Polygon', 'coordinates': [ring]}


def png_upload(name='cover.png'):
    buffer = io.BytesIO()
    Image.new('RGB', (4, 4), 'green').save(buffer, format='PNG')
    return SimpleUploadedFile(name, buffer.getvalue(), content_type='image/png')


def pdf_upload(name='geran.pdf', content=b'%PDF-1.4 test'):
    return SimpleUploadedFile(name, content, content_type='application/pdf')


class ParkTestCase(TestCase):
    def setUp(self):
        self.media = tempfile.mkdtemp()
        overrides = override_settings(MEDIA_ROOT=self.media, PRIVATE_DOCUMENT_ROOT=self.media + '/private')
        overrides.enable()
        self.addCleanup(shutil.rmtree, self.media, ignore_errors=True)
        self.addCleanup(overrides.disable)
        # Accounts and facility types come from the data migration.
        self.admin = User.objects.get(username='adminjlnj')
        self.officer = User.objects.get(username='pbtmbjb')
        self.other_officer = User.objects.get(username='pbtmpkluang')
        self.playground = Facility.objects.get(legacy_key='playground')
        self.toilet = Facility.objects.get(legacy_key='tandas')

    def make_park(self, **fields):
        values = {
            'nama': 'Taman Ujian', 'lokasi': 'Jalan Ujian', 'daerah': 'Johor Bahru', 'jenis': 'Taman Tempatan',
            'pbt': 'MBJB', 'keluasan': 10, 'deskripsi': 'Taman untuk ujian',
            'latitude': PIN[0], 'longitude': PIN[1],
        }
        values.update(fields)
        park = Taman.objects.create(**values)
        park.refresh_from_db()
        return park

    def auth(self, user):
        return {'HTTP_AUTHORIZATION': f'Bearer {issue_token(user)}'} if user else {}

    def get(self, url, user=None, data=None):
        return self.client.get(url, data or {}, **self.auth(user))

    def post(self, url, body, user=None):
        return self.client.post(url, json.dumps(body), content_type='application/json', **self.auth(user))

    def put(self, url, body, user=None):
        return self.client.put(url, json.dumps(body), content_type='application/json', **self.auth(user))

    def delete(self, url, user=None):
        return self.client.delete(url, **self.auth(user))

    def upload(self, url, data, user=None):
        return self.client.post(url, data, **self.auth(user))
