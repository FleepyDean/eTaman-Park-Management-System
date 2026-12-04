from django.apps import AppConfig
from django.core import checks
from django.core.exceptions import ImproperlyConfigured


class TamanConfig(AppConfig):
    name = 'taman'

    def ready(self):
        checks.register(check_completeness_weights)


def check_completeness_weights(app_configs, **kwargs):
    from .services.completeness import get_weights
    try:
        get_weights()
    except ImproperlyConfigured as exc:
        return [checks.Error(str(exc), id='taman.E001')]
    return []
