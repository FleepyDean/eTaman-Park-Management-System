import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Eye, Filter, Loader2, MapPin, Trees, X } from 'lucide-react';
import { MarkerClusterer } from '@googlemaps/markerclusterer';
import { apiJson } from '../api';
import { EMPTY_MAP_FILTERS, toQuery } from './filters';
import { createMap, JOHOR_BOUNDS, useGoogleMaps } from './googleMaps';

const selectClass = 'w-full mt-1 px-3 py-2 border border-slate-300 text-sm bg-white focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500';

function ClusterMap({ maps, features, filtered, onSelect }) {
  const containerRef = useRef(null);
  const [instance, setInstance] = useState(null);

  useEffect(() => {
    const { map, destroy } = createMap(maps, containerRef.current, { gestureHandling: 'greedy' });
    map.fitBounds(JOHOR_BOUNDS, 10);
    const clusterer = new MarkerClusterer({ map });
    const click = map.addListener('click', () => onSelect(null));
    setInstance({ map, clusterer });
    return () => { click.remove(); clusterer.clearMarkers(); clusterer.setMap(null); destroy(); };
  }, [maps, onSelect]);

  useEffect(() => {
    if (!instance || !features) return undefined;
    const { map, clusterer } = instance;
    const bounds = new maps.LatLngBounds();
    const markers = features.map((feature) => {
      const [lng, lat] = feature.geometry.coordinates;
      const marker = new maps.Marker({ position: { lat, lng }, title: feature.properties.nama });
      marker.addListener('click', () => onSelect(feature.properties.id));
      bounds.extend({ lat, lng });
      return marker;
    });
    clusterer.addMarkers(markers);
    let idle;
    if (filtered && markers.length) {
      map.fitBounds(bounds, 60);
      idle = maps.event.addListenerOnce(map, 'idle', () => { if (map.getZoom() > 15) map.setZoom(15); });
    } else {
      map.fitBounds(JOHOR_BOUNDS, 10);
    }
    return () => {
      if (idle) maps.event.removeListener(idle);
      markers.forEach((marker) => maps.event.clearInstanceListeners(marker));
      clusterer.clearMarkers();
    };
  }, [instance, features, filtered, maps, onSelect]);

  return <div ref={containerRef} className="absolute inset-0" aria-label="Peta taman awam Johor" />;
}

function PreviewCard({ park, onClose, onViewProfile }) {
  return (
    <article aria-label={`Pratonton ${park.nama}`} className="absolute left-2 right-2 bottom-2 sm:right-auto sm:left-3 sm:bottom-8 sm:w-80 bg-white border border-slate-300 shadow-xl z-10">
      <button type="button" onClick={onClose} aria-label="Tutup pratonton" className="absolute top-2 right-2 bg-white border border-slate-300 p-1 text-slate-700 hover:bg-slate-100"><X className="w-4 h-4" /></button>
      {park.image_url
        ? <img src={park.image_url} alt={`Gambar ${park.nama}`} className="w-full h-28 sm:h-36 object-cover" />
        : <div className="w-full h-20 sm:h-28 bg-slate-100 flex items-center justify-center"><Trees className="w-10 h-10 text-slate-300" /></div>}
      <div className="p-4 space-y-3">
        <h3 className="font-semibold text-slate-900">{park.nama}</h3>
        <dl className="grid grid-cols-3 gap-2 text-xs">
          <div><dt className="text-slate-500 uppercase">Daerah</dt><dd className="font-medium text-slate-800">{park.daerah || '-'}</dd></div>
          <div><dt className="text-slate-500 uppercase">Kategori</dt><dd className="font-medium text-slate-800">{park.jenis || '-'}</dd></div>
          <div><dt className="text-slate-500 uppercase">Keluasan</dt><dd className="font-medium text-slate-800">{park.keluasan ? `${park.keluasan} ekar` : 'N/A'}</dd></div>
        </dl>
        <button type="button" onClick={() => onViewProfile(park.id)} className="w-full flex items-center justify-center gap-2 bg-blue-700 text-white py-2 text-sm font-medium hover:bg-blue-800">
          <Eye className="w-4 h-4" /> Lihat Profil Taman
        </button>
      </div>
    </article>
  );
}

/** Park Map Explorer (PARK-03). Public. Filters are held by the parent so they survive a profile visit. */
export default function ParkMapExplorer({ filters, onFiltersChange, onViewProfile }) {
  const { maps, error: mapError } = useGoogleMaps();
  const [options, setOptions] = useState({ daerah: [], jenis: [], pbt: [], facilities: [] });
  const [response, setResponse] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [showFilters, setShowFilters] = useState(false);
  const [reload, setReload] = useState(0);

  const query = toQuery(filters);
  const requestKey = `${query}#${reload}`;
  const loading = response?.key !== requestKey;
  const failure = loading ? '' : response.failure;
  const features = response?.data?.features;
  const meta = response?.data?.meta;

  useEffect(() => {
    apiJson('/api/map/filters/').then(setOptions).catch(() => {});
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    apiJson(`/api/map/parks/?${query}`, { signal: controller.signal })
      .then((data) => setResponse({ key: requestKey, data }))
      .catch((e) => { if (e.name !== 'AbortError') setResponse({ key: requestKey, failure: e.message }); });
    return () => controller.abort();
  }, [query, requestKey]);

  const selected = useMemo(() => features?.find((f) => f.properties.id === selectedId)?.properties, [features, selectedId]);

  const set = (key, value) => onFiltersChange({ ...filters, [key]: value });
  const toggleFacility = (id) => set('facility', filters.facility.includes(id) ? filters.facility.filter((x) => x !== id) : [...filters.facility, id]);
  const activeCount = ['daerah', 'jenis', 'pbt'].filter((k) => filters[k]).length + filters.facility.length;

  return (
    <div className="space-y-5">
      <div className="pb-4 border-b border-slate-200 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 tracking-tight">PETA TAMAN</h2>
          <p className="text-sm text-slate-500 mt-1">Terokai taman awam berdaftar di seluruh Johor</p>
        </div>
        <p className="text-sm text-slate-700" aria-live="polite">
          {!loading && meta ? (
            <>
              <strong className="text-lg">{meta.count}</strong> taman dipadankan
              {meta.without_coordinates > 0 && <span className="text-orange-800"> ({meta.without_coordinates} tanpa koordinat sah, tidak dipaparkan pada peta)</span>}
            </>
          ) : failure ? '' : 'Memuatkan...'}
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[17rem_1fr]">
        <aside aria-label="Tapisan peta">
          <button type="button" onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters} className="lg:hidden w-full flex items-center justify-center gap-2 border border-slate-300 bg-white py-2 text-sm font-medium">
            <Filter className="w-4 h-4" /> Tapisan{activeCount > 0 && ` (${activeCount})`}
          </button>
          <div className={`${showFilters ? 'block' : 'hidden'} lg:block bg-white border border-slate-200 p-4 space-y-4 mt-2 lg:mt-0`}>
            <label className="block text-xs font-medium text-slate-600">Daerah
              <select value={filters.daerah} onChange={(e) => set('daerah', e.target.value)} className={selectClass}>
                <option value="">Semua Daerah</option>
                {options.daerah.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </label>
            <label className="block text-xs font-medium text-slate-600">Kategori Taman
              <select value={filters.jenis} onChange={(e) => set('jenis', e.target.value)} className={selectClass}>
                <option value="">Semua Kategori</option>
                {options.jenis.map((j) => <option key={j} value={j}>{j}</option>)}
              </select>
            </label>
            <label className="block text-xs font-medium text-slate-600">PBT
              <select value={filters.pbt} onChange={(e) => set('pbt', e.target.value)} className={selectClass}>
                <option value="">Semua PBT</option>
                {options.pbt.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
              </select>
            </label>
            <fieldset>
              <legend className="text-xs font-medium text-slate-600 mb-2">Kemudahan Tersedia</legend>
              <div className="space-y-1.5 max-h-56 overflow-y-auto">
                {options.facilities.map((f) => (
                  <label key={f.id} className="flex items-center gap-2 text-sm text-slate-700">
                    <input type="checkbox" checked={filters.facility.includes(f.id)} onChange={() => toggleFacility(f.id)} /> {f.nama}
                  </label>
                ))}
              </div>
            </fieldset>
            <button type="button" disabled={!activeCount} onClick={() => onFiltersChange(EMPTY_MAP_FILTERS)} className="w-full border border-slate-300 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50 disabled:text-slate-400">
              Reset Tapisan
            </button>
          </div>
        </aside>

        <div className="space-y-4 min-w-0">
          {failure && (
            <div role="alert" className="flex flex-wrap items-center gap-3 border border-red-300 bg-red-50 p-3 text-sm text-red-800">
              <AlertCircle className="w-4 h-4" /> Gagal memuatkan taman: {failure}
              <button type="button" onClick={() => setReload((n) => n + 1)} className="underline font-medium">Cuba lagi</button>
            </div>
          )}
          <div className="relative border border-slate-300 bg-slate-100 h-[65vh] min-h-[380px]">
            {maps
              ? <ClusterMap maps={maps} features={features} filtered={query !== ''} onSelect={setSelectedId} />
              : <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-slate-600"><div><MapPin className="w-8 h-8 mx-auto mb-2 text-slate-400" />{mapError || 'Memuatkan Google Maps...'}</div></div>}
            {loading && (
              <div role="status" className="absolute top-14 left-1/2 -translate-x-1/2 bg-white border border-slate-300 shadow px-4 py-2 text-sm flex items-center gap-2 z-10 whitespace-nowrap">
                <Loader2 className="w-4 h-4 animate-spin text-blue-700" /> Memuatkan rekod taman
              </div>
            )}
            {!loading && !failure && meta?.mapped === 0 && (
              <p className="absolute top-14 left-1/2 -translate-x-1/2 bg-white border border-slate-300 shadow px-4 py-2 text-sm z-10 whitespace-nowrap">Tiada taman untuk dipaparkan.</p>
            )}
            {selected && <PreviewCard park={selected} onClose={() => setSelectedId(null)} onViewProfile={onViewProfile} />}
          </div>

          {features?.length > 0 && (
            <details className="bg-white border border-slate-200" open={!maps}>
              <summary className="cursor-pointer p-3 text-sm font-medium text-slate-800">Senarai taman pada peta ({features.length})</summary>
              <ul className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                {features.map(({ properties: park }) => (
                  <li key={park.id} className="flex items-center justify-between gap-3 px-3 py-2">
                    <button type="button" onClick={() => setSelectedId(park.id)} className="text-left min-w-0">
                      <span className="block text-sm font-medium text-slate-900 truncate">{park.nama}</span>
                      <span className="block text-xs text-slate-500">{park.daerah}, {park.jenis}</span>
                    </button>
                    <button type="button" onClick={() => onViewProfile(park.id)} className="text-xs font-medium text-blue-700 whitespace-nowrap">Lihat Profil</button>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      </div>
    </div>
  );
}
