import { useEffect, useMemo } from 'react';
import L from 'leaflet';
import {
  CircleMarker,
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
} from 'react-leaflet';
import type { CommuteItinerary, LatLng, Ride } from '../types/commute';

const BUCHAREST_CENTER: [number, number] = [44.439663, 26.096306];

interface MapBoundsControllerProps {
  points: LatLng[];
}

function MapBoundsController({ points }: MapBoundsControllerProps) {
  const map = useMap();

  useEffect(() => {
    const observer = new ResizeObserver(() => {
      map.invalidateSize();
    });
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);

  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) {
      map.setView([points[0].lat, points[0].lng], 14, { animate: true });
      return;
    }
    const bounds = L.latLngBounds(points.map((p) => [p.lat, p.lng] as [number, number]));
    map.fitBounds(bounds, { padding: [42, 42], maxZoom: 15, animate: true });
  }, [map, points]);

  return null;
}

function createPinIcon(label: string, bgColor: string): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;background:${bgColor};color:#fff;font-size:12px;font-weight:700;border:2px solid #fff;box-shadow:0 4px 10px rgba(0,0,0,0.3);">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

function createCarIcon(bearingDeg: number): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:9999px;background:#0F172A;color:#14B8A6;border:2.5px solid #14B8A6;box-shadow:0 4px 12px rgba(0,0,0,0.4);transform:rotate(${Math.round(bearingDeg)}deg);font-size:15px;">▲</div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  });
}

interface CommuteMapProps {
  itinerary?: CommuteItinerary | null;
  previewRides?: Ride[];
  origin?: LatLng | null;
  destination?: LatLng | null;
  liveCarPosition?: { position: LatLng; bearingDeg: number } | null;
  isDarkTheme: boolean;
  heightClass?: string;
}

export function CommuteMap({
  itinerary,
  previewRides = [],
  origin,
  destination,
  liveCarPosition,
  isDarkTheme,
  heightClass = 'h-full min-h-[340px]',
}: CommuteMapProps) {
  const tileUrl = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

  const fitPoints = useMemo(() => {
    const pts: LatLng[] = [];
    if (itinerary) {
      for (const leg of itinerary.legs) {
        pts.push(...leg.polyline);
      }
    } else if (previewRides.length > 0) {
      for (const r of previewRides) {
        pts.push(...r.routeCoords);
      }
    }
    if (origin) pts.push(origin);
    if (destination) pts.push(destination);
    if (liveCarPosition) pts.push(liveCarPosition.position);
    return pts;
  }, [itinerary, previewRides, origin, destination, liveCarPosition]);

  const originIcon = useMemo(() => createPinIcon('A', '#0D9488'), []);
  const destIcon = useMemo(() => createPinIcon('B', '#E11D48'), []);
  const transferIcon = useMemo(() => createPinIcon('⇄', '#D97706'), []);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-[var(--border-subtle)] ${
        isDarkTheme ? 'commute-map-dark' : ''
      } ${heightClass}`}
    >
      <MapContainer
        center={BUCHAREST_CENTER}
        zoom={12}
        className="h-full w-full"
        scrollWheelZoom={true}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url={tileUrl}
        />
        <MapBoundsController points={fitPoints} />

        {/* Preview Rides when no specific itinerary is selected */}
        {!itinerary &&
          previewRides.map((ride, idx) => (
            <Polyline
              key={ride.id}
              positions={ride.routeCoords.map((p) => [p.lat, p.lng])}
              pathOptions={{
                color: idx % 2 === 0 ? '#0D9488' : '#4F46E5',
                weight: 4,
                opacity: 0.72,
              }}
            >
              <Popup>
                <div className="text-xs">
                  <strong>{ride.driverName}</strong> ({ride.carModel})
                  <br />
                  {ride.originLabel} → {ride.destinationLabel}
                  <br />
                  Plecare: {ride.departureTime} • {ride.availableSeats} locuri
                </div>
              </Popup>
            </Polyline>
          ))}

        {/* Active Selected Multi-Leg Itinerary */}
        {itinerary?.legs.map((leg, idx) => {
          const isDashed = leg.type === 'walk' || leg.type === 'metro';
          return (
            <Polyline
              key={leg.id}
              positions={leg.polyline.map((p) => [p.lat, p.lng])}
              pathOptions={{
                color: leg.color,
                weight: leg.type === 'carpool' ? 6 : 4,
                opacity: 0.92,
                dashArray: isDashed ? '8 8' : undefined,
              }}
            >
              <Popup>
                <div className="text-xs">
                  <strong>
                    Etapa {idx + 1}: {leg.label}
                  </strong>
                  <br />
                  {leg.fromLabel} → {leg.toLabel}
                  <br />
                  Durată estimată: {leg.durationMinutes} min
                </div>
              </Popup>
            </Polyline>
          );
        })}

        {/* Transfer points between legs */}
        {itinerary?.legs.slice(0, -1).map((leg) => (
          <Marker
            key={`xfer-${leg.id}`}
            position={[leg.toCoords.lat, leg.toCoords.lng]}
            icon={transferIcon}
          >
            <Popup>
              <span className="text-xs font-medium">Punct de transfer: {leg.toLabel}</span>
            </Popup>
          </Marker>
        ))}

        {/* Metro station dots for hybrid routes */}
        {itinerary?.legs
          .filter((l) => l.type === 'metro')
          .flatMap((l) =>
            l.polyline.map((pt, i) => (
              <CircleMarker
                key={`metro-dot-${l.id}-${i}`}
                center={[pt.lat, pt.lng]}
                radius={4}
                pathOptions={{ color: '#FFFFFF', weight: 1.5, fillColor: l.color, fillOpacity: 1 }}
              />
            )),
          )}

        {origin && (
          <Marker position={[origin.lat, origin.lng]} icon={originIcon}>
            <Popup>Plecare</Popup>
          </Marker>
        )}

        {destination && (
          <Marker position={[destination.lat, destination.lng]} icon={destIcon}>
            <Popup>Destinație</Popup>
          </Marker>
        )}

        {liveCarPosition && (
          <Marker
            position={[liveCarPosition.position.lat, liveCarPosition.position.lng]}
            icon={createCarIcon(liveCarPosition.bearingDeg)}
          >
            <Popup>Vehicul în deplasare live</Popup>
          </Marker>
        )}
      </MapContainer>

      {/* Compact Legend */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-secondary)] shadow-md backdrop-blur">
        <span className="flex items-center gap-1">
          <span className="inline-block h-1.5 w-3.5 rounded-full bg-teal-600" /> Șofer 1
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-1.5 w-3.5 rounded-full bg-indigo-600" /> Șofer 2
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-1.5 w-3.5 rounded-full border-b-2 border-dashed border-blue-600" /> Metrou
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-1.5 w-3.5 rounded-full border-b-2 border-dashed border-emerald-500" /> Pe jos
        </span>
      </div>
    </div>
  );
}
