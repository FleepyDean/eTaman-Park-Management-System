import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle, Loader2, MapPin, Pencil, RotateCcw, Spline, Trash2 } from 'lucide-react';
import { TerraDraw, TerraDrawPolygonMode, TerraDrawSelectMode } from 'terra-draw';
import { TerraDrawGoogleMapsAdapter } from 'terra-draw-google-maps-adapter';
import { apiJson } from '../api';
import AreaVerification from './AreaVerification';
import { createMap, ringToPath, useGoogleMaps } from './googleMaps';

const PRECISION = 9;
const round = (value) => Number(value.toFixed(PRECISION));
const roundGeometry = (geojson) => ({ type: 'Polygon', coordinates: [geojson.coordinates[0].map(([x, y]) => [round(x), round(y)])] });

const buttonClass = 'flex items-center gap-2 px-3 py-2 text-sm font-medium border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50';
const activeClass = 'flex items-center gap-2 px-3 py-2 text-sm font-medium border border-blue-700 bg-blue-700 text-white';

function DrawingMap({ maps, value, latitude, longitude, zoom, savedBoundary, onChange, onPinMove, onDrawingChange }) {
  const containerRef = useRef(null);
  const engine = useRef(null);
  const handlers = useRef({});
  const latest = useRef({});
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState('idle');

  useEffect(() => {
    handlers.current = { onChange, onPinMove, onDrawingChange };
    latest.current = { value, latitude, longitude, zoom };
  });

  useEffect(() => {
    const start = latest.current;
    const pin = start.latitude && start.longitude ? { lat: Number(start.latitude), lng: Number(start.longitude) } : null;
    const { map, destroy } = createMap(maps, containerRef.current, {
      ...(pin ? { center: pin, zoom: start.zoom || 17 } : {}),
      mapTypeId: 'hybrid',
      clickableIcons: false,
      gestureHandling: 'greedy',
    });
    const marker = new maps.Marker({ map: pin ? map : null, position: pin, draggable: true, title: 'Pin lokasi taman (seret untuk ubah)' });
    marker.addListener('dragend', (event) => handlers.current.onPinMove(event.latLng.lat().toFixed(7), event.latLng.lng().toFixed(7)));

    // A marker swallows clicks even when not clickable, which would lose a vertex.
    // While drawing it is swapped for a small click-through dot.
    let dot;
    const lockPin = (locked) => {
      dot?.setMap(null);
      marker.setVisible(!locked);
      const position = marker.getPosition();
      if (!locked || !position) return;
      const metresPerPixel = (156543 * Math.cos((position.lat() * Math.PI) / 180)) / 2 ** map.getZoom();
      dot = new maps.Circle({ map, center: position, radius: 5 * metresPerPixel, clickable: false, strokeColor: '#ffffff', strokeWeight: 2, fillColor: '#dc2626', fillOpacity: 1 });
    };

    let draw;
    let timer;
    let last = start.value ? JSON.stringify(roundGeometry(start.value)) : 'null';
    const polygons = () => draw.getSnapshot().filter((f) => f.geometry.type === 'Polygon' && f.properties.mode === 'polygon' && !f.properties.currentlyDrawing);
    const publish = () => {
      const feature = polygons().at(-1);
      const geometry = feature ? { type: 'Polygon', coordinates: feature.geometry.coordinates } : null;
      const next = JSON.stringify(geometry);
      if (next !== last) {
        last = next;
        handlers.current.onChange(geometry, map.getZoom());
      }
    };
    const load = (geojson) => {
      draw.clear();
      if (!geojson) return;
      draw.addFeatures([{ id: draw.getFeatureId(), type: 'Feature', geometry: roundGeometry(geojson), properties: { mode: 'polygon' } }]);
      const bounds = new maps.LatLngBounds();
      ringToPath(geojson).forEach((point) => bounds.extend(point));
      map.fitBounds(bounds, 40);
    };

    const projection = maps.event.addListenerOnce(map, 'projection_changed', () => {
      draw = new TerraDraw({
        adapter: new TerraDrawGoogleMapsAdapter({ lib: maps, map, coordinatePrecision: PRECISION }),
        modes: [
          new TerraDrawPolygonMode(),
          new TerraDrawSelectMode({
            flags: { polygon: { feature: { draggable: true, coordinates: { draggable: true, deletable: true, midpoints: { draggable: true } } } } },
          }),
        ],
      });
      draw.on('ready', () => {
        load(latest.current.value);
        draw.setMode('select');
        // Coalesce the many change events fired while dragging.
        draw.on('change', () => { clearTimeout(timer); timer = setTimeout(publish, 150); });
        draw.on('finish', (id, context) => {
          if (context.action !== 'draw') return;
          setTimeout(() => {
            const others = polygons().filter((f) => f.id !== id).map((f) => f.id);
            if (others.length) draw.removeFeatures(others);
            draw.setMode('select');
            draw.selectFeature(id);
            setMode('edit');
            publish();
          }, 0);
        });
        engine.current = {
          draw: () => { draw.setMode('select'); draw.clear(); draw.setMode('polygon'); setMode('draw'); },
          edit: () => { draw.setMode('select'); const feature = polygons().at(-1); if (feature) draw.selectFeature(feature.id); setMode('edit'); },
          clear: () => { draw.setMode('select'); draw.clear(); setMode('idle'); publish(); },
          restore: (geojson) => { draw.setMode('select'); load(geojson); setMode('idle'); publish(); },
          pin: (position) => { marker.setPosition(position); marker.setMap(map); },
          lockPin,
          centre: () => map.getCenter(),
        };
        setReady(true);
      });
      draw.start();
    });

    return () => {
      clearTimeout(timer);
      maps.event.removeListener(projection);
      engine.current = null;
      if (draw?.enabled) draw.stop();
      dot?.setMap(null);
      marker.setMap(null);
      destroy();
    };
  }, [maps]);

  useEffect(() => {
    const lat = Number(latitude);
    const lng = Number(longitude);
    if (ready && latitude && longitude && Number.isFinite(lat) && Number.isFinite(lng)) engine.current?.pin({ lat, lng });
  }, [ready, latitude, longitude]);

  // While drawing, clicks on the pin must reach the map so that no vertex is lost.
  useEffect(() => {
    const drawing = mode === 'draw';
    engine.current?.lockPin(drawing);
    handlers.current.onDrawingChange(drawing);
    return () => handlers.current.onDrawingChange(false);
  }, [mode]);

  const placePin = () => {
    const centre = engine.current.centre();
    onPinMove(centre.lat().toFixed(7), centre.lng().toFixed(7));
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2" role="toolbar" aria-label="Alat sempadan">
        <button type="button" disabled={!ready} onClick={() => engine.current.draw()} className={mode === 'draw' ? activeClass : buttonClass}>
          <Spline className="w-4 h-4" /> {value ? 'Lukis Semula' : 'Lukis Sempadan'}
        </button>
        <button type="button" disabled={!ready || !value} onClick={() => engine.current.edit()} className={mode === 'edit' ? activeClass : buttonClass}>
          <Pencil className="w-4 h-4" /> Edit Titik
        </button>
        <button type="button" disabled={!ready || (!value && mode !== 'draw')} onClick={() => engine.current.clear()} className={buttonClass}>
          <Trash2 className="w-4 h-4" /> Padam Sempadan
        </button>
        <button type="button" disabled={!ready} onClick={() => engine.current.restore(savedBoundary)} className={buttonClass}>
          <RotateCcw className="w-4 h-4" /> Set Semula
        </button>
        {!(latitude && longitude) && (
          <button type="button" disabled={!ready} onClick={placePin} className={buttonClass}>
            <MapPin className="w-4 h-4" /> Letak Pin di Tengah Peta
          </button>
        )}
      </div>
      <p className="text-xs text-slate-600" aria-live="polite">
        {mode === 'draw' ? 'Klik pada peta untuk menambah titik. Klik titik pertama (atau tekan Enter) untuk menutup poligon.'
          : mode === 'edit' ? 'Seret titik untuk melaraskan bentuk. Seret titik tengah untuk menambah titik; klik kanan pada titik untuk memadamnya.'
            : 'Pin boleh diseret untuk mengemas kini koordinat taman.'}
      </p>
      <div ref={containerRef} className="relative w-full h-[420px] border border-slate-300" />
      {!ready && <p className="text-sm text-slate-500 flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Memuatkan alat lukisan</p>}
    </div>
  );
}

/**
 * Boundary drawing in the park form. The boundary is saved with the park record;
 * the server validates it and calculates the geodesic area (preview shown live).
 */
export default function BoundaryEditor({ parkId, latitude, longitude, daerah, keluasan, value, savedBoundary, zoom, onChange, onPinMove, onDrawingChange }) {
  const { maps, error } = useGoogleMaps();
  const [preview, setPreview] = useState(null);
  const [drawing, setDrawing] = useState(false);
  const handleDrawingChange = (active) => { setDrawing(active); onDrawingChange(active); };
  const requestKey = value ? JSON.stringify([value, latitude, longitude, daerah, keluasan]) : '';

  useEffect(() => {
    if (!requestKey) return undefined;
    const [boundary, lat, lng, district, size] = JSON.parse(requestKey);
    const controller = new AbortController();
    const timer = setTimeout(() => {
      apiJson('/api/boundary/validate/', {
        method: 'POST',
        signal: controller.signal,
        json: { taman_id: parkId, boundary_geojson: boundary, latitude: lat, longitude: lng, daerah: district, keluasan: size },
      })
        .then((result) => setPreview({ key: requestKey, result }))
        .catch((e) => { if (e.name !== 'AbortError') setPreview({ key: requestKey, failure: e.message }); });
    }, 400);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [requestKey, parkId]);

  const current = preview?.key === requestKey ? preview : null;

  return (
    <div id="form-boundary" className="pt-6 border-t border-slate-200 space-y-3 scroll-mt-6">
      <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider flex items-center">
        <Spline className="w-4 h-4 mr-2 text-blue-600" /> Sempadan Taman
      </h3>
      {maps ? (
        <DrawingMap maps={maps} value={value} latitude={latitude} longitude={longitude} zoom={zoom}
          savedBoundary={savedBoundary} onChange={onChange} onPinMove={onPinMove} onDrawingChange={handleDrawingChange} />
      ) : (
        <div className="border border-orange-300 bg-orange-50 p-4 text-sm text-orange-900 space-y-2">
          <p>{error || 'Memuatkan Google Maps...'}</p>
          {value && <button type="button" onClick={() => onChange(null)} className={buttonClass}><Trash2 className="w-4 h-4" /> Padam Sempadan</button>}
        </div>
      )}

      {drawing && <p className="text-sm text-orange-800">Lukisan belum selesai. Tutup poligon sebelum menyimpan, atau tekan "Set Semula" untuk membatalkan.</p>}
      {!value && !drawing && <p className="text-sm text-slate-500">{savedBoundary ? 'Sempadan akan dipadam apabila rekod disimpan.' : 'Tiada sempadan direkodkan.'}</p>}
      <div aria-live="polite" className="space-y-2">
        {value && !current && <p className="text-sm text-slate-500 flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Menyemak sempadan</p>}
        {current?.failure && <p className="text-sm text-red-700">{current.failure}</p>}
        {current?.result && (
          <>
            {current.result.errors.map((item) => (
              <p key={item.code} className="flex items-start gap-2 border border-red-300 bg-red-50 p-3 text-sm text-red-800"><AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" /> {item.message}</p>
            ))}
            {current.result.valid && <p className="flex items-center gap-2 text-sm text-green-800"><CheckCircle className="w-4 h-4" /> Sempadan sah dan akan disimpan bersama rekod.</p>}
            {current.result.district_check?.status === 'unavailable' && <p className="text-xs text-slate-600">{current.result.district_check.message}</p>}
            {current.result.verification && <AreaVerification verification={current.result.verification} />}
          </>
        )}
      </div>
    </div>
  );
}
