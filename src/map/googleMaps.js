import { useEffect, useState } from 'react';
import { importLibrary, setOptions } from '@googlemaps/js-api-loader';

const API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

export const JOHOR_BOUNDS = { south: 1.25, west: 102.45, north: 2.75, east: 104.35 };
export const JOHOR_CENTER = { lat: 2.0, lng: 103.4 };

const AUTH_ERROR = 'Google Maps menolak kunci API. Semak VITE_GOOGLE_MAPS_API_KEY, sekatan domain dan bil akaun.';
const authListeners = new Set();
let authFailed = false;
let loading;

function load() {
  if (!loading) {
    window.gm_authFailure = () => {
      authFailed = true;
      authListeners.forEach((listener) => listener());
    };
    setOptions({ key: API_KEY, v: 'weekly', language: 'ms', region: 'MY' });
    loading = Promise.all([importLibrary('core'), importLibrary('maps'), importLibrary('marker')])
      .then(() => window.google.maps);
    loading.catch(() => { loading = undefined; });
  }
  return loading;
}

function initialError() {
  if (!API_KEY) return 'Kunci API Google Maps belum ditetapkan (VITE_GOOGLE_MAPS_API_KEY).';
  return authFailed ? AUTH_ERROR : '';
}

/** Loads the Google Maps JavaScript API once. Returns { maps, error }. */
export function useGoogleMaps() {
  const [state, setState] = useState(() => ({ maps: null, error: initialError() }));

  useEffect(() => {
    if (!API_KEY) return undefined;
    let active = true;
    const onAuthFailure = () => setState({ maps: null, error: AUTH_ERROR });
    authListeners.add(onAuthFailure);
    load()
      .then((maps) => { if (active && !authFailed) setState({ maps, error: '' }); })
      .catch(() => { if (active) setState({ maps: null, error: 'Gagal memuatkan Google Maps. Semak sambungan internet.' }); });
    return () => { active = false; authListeners.delete(onAuthFailure); };
  }, []);

  return state;
}

let mapCounter = 0;
/** Creates a map in a fresh child of `container`; `destroy` removes it. */
export function createMap(maps, container, options) {
  const element = document.createElement('div');
  element.id = `etaman-map-${++mapCounter}`;
  element.style.cssText = 'width:100%;height:100%';
  container.appendChild(element);
  const map = new maps.Map(element, {
    center: JOHOR_CENTER,
    zoom: 9,
    streetViewControl: false,
    gestureHandling: 'cooperative',
    ...options,
  });
  return { map, destroy: () => element.remove() };
}

export const ringToPath = (geojson) => geojson.coordinates[0].slice(0, -1).map(([lng, lat]) => ({ lat, lng }));
