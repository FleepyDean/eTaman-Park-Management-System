"""Park boundary validation and area verification (PARK-04).

Coordinates are WGS84 longitude/latitude (GeoJSON order). Areas are geodesic areas
on the WGS84 ellipsoid (pyproj), never planar maths on degrees. Shapely handles the
topological checks, which are safe in lon/lat at park and district scale.
"""
import math

from django.conf import settings
from pyproj import Geod
from shapely.geometry import LinearRing, Point, Polygon, shape

from ..constants import SQM_PER_ACRE
from ..models import Daerah

GEOD = Geod(ellps='WGS84')
MAX_POSITIONS = 2000


class BoundaryError(Exception):
    def __init__(self, errors):
        super().__init__('; '.join(e['message'] for e in errors))
        self.errors = errors


def _fail(code, message):
    raise BoundaryError([{'code': code, 'message': message}])


def parse_boundary(geojson):
    """Validate a GeoJSON Polygon (or Feature holding one). Returns (clean_geojson, shapely_polygon)."""
    if isinstance(geojson, dict) and geojson.get('type') == 'Feature':
        geojson = geojson.get('geometry')
    if not isinstance(geojson, dict) or geojson.get('type') != 'Polygon':
        _fail('invalid_geometry', 'Sempadan mestilah sebuah poligon GeoJSON.')
    rings = geojson.get('coordinates')
    if not isinstance(rings, list) or len(rings) != 1 or not isinstance(rings[0], list):
        _fail('invalid_geometry', 'Sempadan mestilah satu poligon tanpa lubang.')
    ring = rings[0]
    if len(ring) > MAX_POSITIONS:
        _fail('too_many_points', f'Sempadan melebihi {MAX_POSITIONS} titik.')

    positions = []
    for position in ring:
        if (not isinstance(position, (list, tuple)) or len(position) < 2
                or any(isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v)
                       for v in position[:2])):
            _fail('invalid_coordinates', 'Sempadan mengandungi koordinat yang tidak sah.')
        lng, lat = float(position[0]), float(position[1])
        if not (-180 <= lng <= 180 and -90 <= lat <= 90):
            _fail('invalid_coordinates', 'Koordinat sempadan di luar julat latitud/longitud.')
        positions.append((lng, lat))

    if len(positions) < 4 or len(set(positions)) < 3:
        _fail('too_few_points', 'Sempadan memerlukan sekurang-kurangnya 3 titik berbeza.')
    if positions[0] != positions[-1]:
        _fail('not_closed', 'Poligon sempadan tidak ditutup (titik pertama mesti sama dengan titik terakhir).')

    # Drop repeated neighbouring points, which a double click can produce.
    deduped = [p for i, p in enumerate(positions) if i == 0 or p != positions[i - 1]]
    if len(deduped) < 4:
        _fail('too_few_points', 'Sempadan memerlukan sekurang-kurangnya 3 titik berbeza.')
    if not LinearRing(deduped).is_simple:
        _fail('self_intersection', 'Garisan sempadan bersilang dengan dirinya sendiri. Sila lukis semula.')
    polygon = Polygon(deduped)
    if not polygon.is_valid or polygon.area == 0:
        _fail('invalid_geometry', 'Poligon sempadan tidak sah (tidak melingkungi sebarang kawasan).')
    return {'type': 'Polygon', 'coordinates': [[list(p) for p in deduped]]}, polygon


def geodesic_area_m2(polygon):
    area, _perimeter = GEOD.geometry_area_perimeter(polygon)
    return abs(area)


def center_of(polygon):
    point = polygon.representative_point() if not polygon.contains(polygon.centroid) else polygon.centroid
    return {'lat': round(point.y, 7), 'lng': round(point.x, 7)}


def find_district(daerah_name):
    return Daerah.objects.filter(nama__iexact=(daerah_name or '').strip()).first()


def check_district(daerah_name, latitude, longitude):
    """Return {'status': 'passed'|'failed'|'unavailable', 'message': str}."""
    district = find_district(daerah_name)
    if district is None or not district.boundary_geojson:
        return {'status': 'unavailable',
                'message': f'Data sempadan daerah {daerah_name or "-"} belum tersedia; semakan daerah dilangkau.'}
    if shape(district.boundary_geojson).covers(Point(float(longitude), float(latitude))):
        return {'status': 'passed', 'message': f'Pin berada dalam daerah {district.nama}.'}
    return {'status': 'failed', 'message': f'Pin lokasi taman berada di luar sempadan daerah {district.nama}.'}


def pin_inside(polygon, latitude, longitude):
    return polygon.covers(Point(float(longitude), float(latitude)))


def validate_boundary(geojson, latitude, longitude, daerah):
    """Run every PARK-04 check. Returns the data to store, or raises BoundaryError."""
    clean, polygon = parse_boundary(geojson)
    if latitude in (None, '') or longitude in (None, ''):
        _fail('pin_missing', 'Tetapkan koordinat pin taman sebelum menyimpan sempadan.')
    try:
        latitude, longitude = float(latitude), float(longitude)
    except (TypeError, ValueError):
        _fail('pin_missing', 'Koordinat pin taman tidak sah.')

    errors = []
    if not pin_inside(polygon, latitude, longitude):
        errors.append({'code': 'pin_outside_boundary',
                       'message': 'Pin lokasi taman berada di luar sempadan yang dilukis.'})
    district = check_district(daerah, latitude, longitude)
    if district['status'] == 'failed':
        errors.append({'code': 'pin_outside_district', 'message': district['message']})
    if errors:
        raise BoundaryError(errors)
    return {
        'boundary_geojson': clean,
        'boundary_area_m2': round(geodesic_area_m2(polygon), 2),
        'center_point': center_of(polygon),
        'district_check': district,
    }


def verify_area(recorded_acres, calculated_m2):
    """Compare the drawn area with the recorded land area. Never changes either value."""
    tolerance = settings.PARK_AREA_TOLERANCE_PERCENT
    result = {
        'status': 'no_boundary', 'tolerance_percent': tolerance,
        'recorded_m2': None, 'recorded_acres': None,
        'calculated_m2': None, 'calculated_acres': None,
        'difference_percent': None, 'message': 'Sempadan taman belum dilukis.',
    }
    recorded = float(recorded_acres) if recorded_acres not in (None, '') else 0.0
    if recorded > 0:
        result.update(recorded_acres=round(recorded, 2), recorded_m2=round(recorded * SQM_PER_ACRE, 2))
    if calculated_m2 in (None, ''):
        return result
    calculated = float(calculated_m2)
    result.update(calculated_m2=round(calculated, 2), calculated_acres=round(calculated / SQM_PER_ACRE, 4))
    if recorded <= 0:
        result.update(status='cannot_compare',
                      message='Perbandingan tidak dapat dibuat: keluasan rasmi belum direkodkan.')
        return result
    difference = abs(calculated - recorded * SQM_PER_ACRE) / (recorded * SQM_PER_ACRE) * 100
    mismatch = difference > tolerance + 1e-9
    result.update(
        status='mismatch' if mismatch else 'match',
        difference_percent=round(difference, 2),
        message=(f'Amaran: keluasan sempadan berbeza {difference:.1f}% daripada keluasan direkodkan '
                 f'(had {tolerance:g}%).' if mismatch
                 else f'Keluasan sempadan sepadan (beza {difference:.1f}%, had {tolerance:g}%).'),
    )
    return result
