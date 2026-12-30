import os

from django.conf import settings
from django.core.files.storage import FileSystemStorage
from django.db import models
from django.contrib.auth.models import User


class Taman(models.Model):
	nama = models.CharField(max_length=150)
	lokasi = models.CharField(max_length=255)
	daerah = models.CharField(max_length=80)
	keluasan = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
	jenis = models.CharField(max_length=80)
	pbt = models.CharField(max_length=120, blank=True)

	latitude = models.DecimalField(max_digits=10, decimal_places=7, null=True, blank=True)
	longitude = models.DecimalField(max_digits=10, decimal_places=7, null=True, blank=True)

	# Park boundary (GeoJSON Polygon, WGS84). latitude/longitude remain the location pin.
	boundary_geojson = models.JSONField(null=True, blank=True)
	boundary_area_m2 = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
	center_point = models.JSONField(null=True, blank=True)
	zoom_level = models.PositiveSmallIntegerField(null=True, blank=True)

	tandas = models.BooleanField(default=False)
	playground = models.BooleanField(default=False)
	parking = models.BooleanField(default=False)
	surau = models.BooleanField(default=False)

	deskripsi = models.TextField(blank=True)
	image_url = models.URLField(blank=True)
	
	# New field for main cover image
	main_cover_image = models.ForeignKey('TamanImage', null=True, blank=True, on_delete=models.SET_NULL, related_name='cover_for')

	created_at = models.DateTimeField(auto_now_add=True)
	updated_at = models.DateTimeField(auto_now=True)

	class Meta:
		ordering = ['nama']

	def __str__(self):
		return self.nama


class TamanImage(models.Model):
	taman = models.ForeignKey(Taman, on_delete=models.CASCADE, related_name='images')
	image = models.ImageField(upload_to='taman_images/%Y/%m/%d/')
	caption = models.CharField(max_length=255, blank=True)
	is_main_cover = models.BooleanField(default=False)
	uploaded_at = models.DateTimeField(auto_now_add=True)

	class Meta:
		ordering = ['-is_main_cover', '-uploaded_at']

	def __str__(self):
		return f"{self.taman.nama} - {self.id}"


class Daerah(models.Model):
    nama = models.CharField(max_length=100, unique=True)
    status = models.CharField(max_length=20, default='Active')  # Active / Inactive
    # Official district boundary (GeoJSON Polygon/MultiPolygon). Loaded with
    # `manage.py import_district_boundaries`; empty until real data is supplied.
    boundary_geojson = models.JSONField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['nama']

    def __str__(self):
        return self.nama


class StatusTanah(models.Model):
    nama = models.CharField(max_length=100, unique=True)
    keterangan = models.TextField(blank=True)
    status = models.CharField(max_length=20, default='Active')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['nama']

    def __str__(self):
        return self.nama


class Facility(models.Model):
    nama = models.CharField(max_length=100, unique=True)
    kategori = models.CharField(max_length=50, blank=True)  # e.g., Sukan, Infrastruktur
    # Links a master type to one of the ADP1 availability booleans on Taman
    # (tandas / playground / parking / surau), so renaming the type keeps the link.
    legacy_key = models.CharField(max_length=20, blank=True)
    status = models.CharField(max_length=20, default='Active')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['nama']
        verbose_name_plural = "Facilities"

    def __str__(self):
        return self.nama


class UserProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    district = models.ForeignKey(Daerah, on_delete=models.SET_NULL, null=True, blank=True)
    role = models.CharField(max_length=20, choices=[
        ('JLNJ_ADMIN', 'JLNJ Administrator'),
        ('PBT_OFFICER', 'PBT Officer'),
    ], default='PBT_OFFICER')
    phone = models.CharField(max_length=20, blank=True)
    # PBT jurisdiction of an officer, e.g. "MBJB".
    pbt_code = models.CharField(max_length=20, blank=True)
    status = models.CharField(max_length=20, default='Active')  # Active / Inactive

    def __str__(self):
        return f"{self.user.username} - {self.role}"


class AuditLog(models.Model):
    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    action_type = models.CharField(max_length=30)  # CREATE, UPDATE, DELETE, LOGIN, etc.
    description = models.TextField()
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    timestamp = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-timestamp']

    def __str__(self):
        return f"{self.action_type} by {self.user} at {self.timestamp}"


class ParkFacility(models.Model):
    """Quantity and condition of one facility type in a park (PARK_FACILITY).

    A park may hold several rows for the same type, one per condition or batch.
    """
    BAIK = 'Baik'
    PERLU_DIBAIKI = 'Perlu Dibaiki'
    ROSAK = 'Rosak'
    CONDITIONS = [BAIK, PERLU_DIBAIKI, ROSAK]

    taman = models.ForeignKey(Taman, on_delete=models.CASCADE, related_name='facility_records')
    facility_type = models.ForeignKey(Facility, on_delete=models.PROTECT, related_name='park_records')
    quantity = models.PositiveIntegerField()
    condition = models.CharField(max_length=20, choices=[(c, c) for c in CONDITIONS])
    last_inspected = models.DateField(null=True, blank=True)
    remarks = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['facility_type__nama', 'id']
        constraints = [
            models.CheckConstraint(condition=models.Q(quantity__gte=1), name='parkfacility_quantity_positive'),
            models.CheckConstraint(
                condition=models.Q(condition__in=['Baik', 'Perlu Dibaiki', 'Rosak']),
                name='parkfacility_condition_valid',
            ),
        ]

    def __str__(self):
        return f"{self.taman} - {self.facility_type} x{self.quantity} ({self.condition})"


class PrivateDocumentStorage(FileSystemStorage):
    """Outside MEDIA_ROOT: documents are only reachable through the permission-checked download API."""

    @property
    def base_location(self):
        return str(settings.PRIVATE_DOCUMENT_ROOT)

    @property
    def location(self):
        return os.path.abspath(self.base_location)


def private_document_storage():
    return PrivateDocumentStorage()


class TamanDocument(models.Model):
    taman = models.ForeignKey(Taman, on_delete=models.CASCADE, related_name='documents')
    title = models.CharField(max_length=200)
    file = models.FileField(upload_to='taman_documents/%Y/%m/', storage=private_document_storage)
    original_name = models.CharField(max_length=255)
    size = models.PositiveIntegerField(default=0)
    is_public = models.BooleanField(default=False)
    uploaded_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-uploaded_at', '-id']

    def __str__(self):
        return f"{self.taman} - {self.title}"


class UserDashboardLayout(models.Model):
    """Per-user dashboard widget arrangement for VIS-01, saved per scope.

    One row per widget the user has. `position` keeps the drag order and
    `is_visible` implements the Hide/Show toggle. `scope` keeps a separate
    arrangement per PBT/district (for example MBJB), so each daerah can have
    its own dashboard layout. Layouts saved before regions were added use the
    'default' scope. Deleting a user cascades.
    """

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='dashboard_layout')
    widget_key = models.CharField(max_length=60)
    position = models.PositiveIntegerField(default=0)
    is_visible = models.BooleanField(default=True)
    scope = models.CharField(max_length=60, default='default')
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('user', 'widget_key', 'scope')
        ordering = ['user_id', 'scope', 'position', 'id']

    def __str__(self):
        return f"{self.user_id}:{self.scope}:{self.widget_key}"


class FilterPreset(models.Model):
    """Saved multi-criteria filter combination for VIS-03.

    `criteria` stores the filter values (daerah, jenis, pbt, min/max area,
    dates, kemudahan...) so a preset can be reapplied after logout/reload.
    """

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='filter_presets')
    name = models.CharField(max_length=120)
    criteria = models.JSONField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.user}: {self.name}"
