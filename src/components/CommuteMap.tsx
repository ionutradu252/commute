import { useEffect, useMemo, type ReactNode } from 'react';
import L from 'leaflet';
import {
  CircleMarker,
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  ZoomControl,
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
    map.fitBounds(bounds, { padding: [48, 48], maxZoom: 15, animate: true });
  }, [map, points]);

  return null;
}

function createPinIcon(label: string, bgColor: string): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;background:${bgColor};color:#fff;font-size:12px;font-weight:700;border:2.5px solid #fff;box-shadow:0 4px 12px rgba(18,43,54,0.28);">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

function createTransferRingIcon(): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `<div style="width:18px;height:18px;border-radius:9999px;background:#ffffff;border:4px solid #d97706;box-shadow:0 2px 8px rgba(18,43,54,0.25);"></div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

function createCarIcon(bearingDeg: number): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:9999px;background:#087f75;color:#ffffff;border:3px solid #ffffff;box-shadow:0 4px 14px rgba(18,43,54,0.35);transform:rotate(${Math.round(bearingDeg)}deg);font-size:14px;font-weight:700;">▲</div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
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
  borderless?: boolean;
  showLegend?: boolean;
  legendOffsetClass?: string;
  floatingTopLeft?: ReactNode;
  floatingBottom?: ReactNode;
}

export function CommuteMap({
  itinerary,
  previewRides = [],
  origin,
  destination,
  liveCarPosition,
  isDarkTheme,
  heightClass = 'h-full min-h-[340px]',
  borderless = false,
  showLegend = true,
  legendOffsetClass = 'bottom-3 left-3',
  floatingTopLeft,
  floatingBottom,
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

  const originIcon = useMemo(() => createPinIcon('A', '#087f75'), []);
  const destIcon = useMemo(() => createPinIcon('B', '#4f46e5'), []);
  const transferIcon = useMemo(() => createTransferRingIcon(), []);

  return (
    <div
      className={`relative w-full overflow-hidden ${
        borderless ? '' : 'rounded-2xl border border-[var(--border)]'
      } ${isDarkTheme ? 'commute-map-dark' : ''} ${heightClass}`}
    >
      <MapContainer
        center={BUCHAREST_CENTER}
        zoom={12}
        zoomControl={false}
        className="h-full w-full"
        scrollWheelZoom={true}
      >
        <ZoomControl position="topright" />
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
                color: idx % 2 === 0 ? '#0d9488' : '#4f46e5',
                weight: 4,
                opacity: 0.78,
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
          const legColor =
            leg.type === 'metro' ? '#d97706' : leg.type === 'walk' ? '#10b981' : leg.color;
          return (
            <Polyline
              key={leg.id}
              positions={leg.polyline.map((p) => [p.lat, p.lng])}
              pathOptions={{
                color: legColor,
                weight: leg.type === 'carpool' ? 6 : 4,
                opacity: 0.94,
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

        {/* Metro station dots */}
        {itinerary?.legs
          .filter((l) => l.type === 'metro')
          .flatMap((l) =>
            l.polyline.map((pt, i) => (
              <CircleMarker
                key={`metro-dot-${l.id}-${i}`}
                center={[pt.lat, pt.lng]}
                radius={4}
                pathOptions={{ color: '#FFFFFF', weight: 1.5, fillColor: '#d97706', fillOpacity: 1 }}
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

      {floatingTopLeft && (
        <div className="pointer-events-none absolute top-3.5 left-3.5 z-[400]">
          {floatingTopLeft}
        </div>
      )}

      {showLegend && (
        <div
          className={`pointer-events-none absolute ${legendOffsetClass} z-[400] flex flex-wrap items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--card)]/95 px-3 py-1.5 text-[11px] font-medium shadow-sm backdrop-blur`}
        >
          <span className="text-[var(--brand-text)]">Șofer 1</span>
          <span className="text-[var(--relay)]">Șofer 2</span>
          <span className="text-[var(--metro-text)]">Metrorex</span>
          <span className="text-[var(--muted)]">Pe jos</span>
        </div>
      )}

      {floatingBottom && (
        <div className="pointer-events-auto absolute inset-x-4 bottom-4 z-[400]">
          {floatingBottom}
        </div>
      )}
    </div>
  );
}
