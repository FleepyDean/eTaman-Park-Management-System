import React, { useEffect, useRef } from 'react';
import { MapPin } from 'lucide-react';
import { createMap, ringToPath, useGoogleMaps } from './googleMaps';

function BoundaryMap({ taman, maps }) {
  const containerRef = useRef(null);

  useEffect(() => {
    const pin = taman.latitude && taman.longitude ? { lat: Number(taman.latitude), lng: Number(taman.longitude) } : null;
    const path = ringToPath(taman.boundary_geojson);
    const { map, destroy } = createMap(maps, containerRef.current, { center: pin || path[0], zoom: taman.zoom_level || 16 });
    const polygon = new maps.Polygon({ map, paths: path, strokeColor: '#1d4ed8', strokeWeight: 2, fillColor: '#2563eb', fillOpacity: 0.2 });
    const marker = pin && new maps.Marker({ map, position: pin, title: taman.nama });
    const bounds = new maps.LatLngBounds();
    path.forEach((point) => bounds.extend(point));
    if (pin) bounds.extend(pin);
    map.fitBounds(bounds, 40);
    return () => { polygon.setMap(null); marker?.setMap(null); destroy(); };
  }, [maps, taman]);

  return <div ref={containerRef} className="h-[350px] w-full" aria-label={`Peta sempadan ${taman.nama}`} />;
}

/** Location map on the park profile. Without a boundary it is the original Google Maps embed. */
export default function ParkLocationMap({ taman }) {
  const { maps, error } = useGoogleMaps();
  const hasPin = taman.latitude && taman.longitude;
  const hasBoundary = Boolean(taman.boundary_geojson);

  if (!hasPin && !hasBoundary) {
    return (
      <div className="bg-slate-50 border border-slate-200 p-8 text-center">
        <MapPin className="w-8 h-8 text-slate-300 mx-auto mb-2" />
        <p className="text-sm text-slate-500">Koordinat lokasi belum dimasukkan untuk taman ini.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="border border-slate-200 overflow-hidden">
        {hasBoundary && maps ? <BoundaryMap taman={taman} maps={maps} /> : (
          <iframe
            title={`Peta ${taman.nama}`}
            src={`https://maps.google.com/maps?q=${taman.latitude},${taman.longitude}&z=16&output=embed`}
            width="100%"
            height="350"
            style={{ border: 0 }}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        )}
      </div>
      {hasBoundary && error && <p className="text-xs text-orange-800">Sempadan taman telah direkodkan tetapi tidak dapat dilukis: {error}</p>}
      {hasPin && (
        <a
          href={`https://www.google.com/maps/search/?api=1&query=${taman.latitude},${taman.longitude}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 text-sm text-blue-600 hover:text-blue-800 font-medium"
        >
          <MapPin className="w-4 h-4" /> Buka di Google Maps
        </a>
      )}
    </div>
  );
}
