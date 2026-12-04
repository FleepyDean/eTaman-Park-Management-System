"""Reusable business logic for the Park Profile and Mapping Subsystem."""
from django.utils import timezone


def touch_park(park):
    """Mark a park record as updated after a related record (media, facility, document) changed."""
    from ..models import Taman
    now = timezone.now()
    Taman.objects.filter(pk=park.pk).update(updated_at=now)
    park.updated_at = now
