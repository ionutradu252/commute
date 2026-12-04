import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import L from 'leaflet';
import { LocateFixed } from 'lucide-react';
import {
  CircleMarker,
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  Tooltip,
  ZoomControl,
  useMap,
} from 'react-leaflet';
import type { CommuteItinerary, LatLng, Ride } from '../types/commute';
import { haversineMeters } from '../engine/geo';
import { fetchRoadRouteViaWaypoints } from '../engine/routingService';

const BUCHAREST_CENTER: [number, number] = [44.439663, 26.096306];

interface MapBoundsControllerProps {
  points: LatLng[];
  boundsKey: string;
  paddingBottom: number;
}

function MapBoundsController({ points, boundsKey, paddingBottom }: MapBoundsControllerProps) {
  const map = useMap();
  const lastBoundsKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const observer = new ResizeObserver(() => {
      map.invalidateSize();
    });
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);

  useEffect(() => {
    if (lastBoundsKeyRef.current === boundsKey) return;
    lastBoundsKeyRef.current = boundsKey;

    if (points.length === 0) return;
    if (points.length === 1) {
      map.setView([points[0].lat, points[0].lng], 14, { animate: true });
      return;
    }
    const bounds = L.latLngBounds(
      points.map((p) => [p.lat, p.lng] as [number, number]),
    );
    map.fitBounds(bounds, {
      paddingTopLeft: [48, 56],
      paddingBottomRight: [48, paddingBottom],
      maxZoom: 15,
      animate: true,
    });
  }, [map, points, boundsKey, paddingBottom]);

  return null;
}

function getPolylineCacheKey(id: string, pts: LatLng[]): string {
  if (pts.length === 0) return id;
  const first = pts[0];
  const last = pts[pts.length - 1];
  return `${id}:${pts.length}:${first.lat.toFixed(4)},${first.lng.toFixed(4)}->${last.lat.toFixed(4)},${last.lng.toFixed(4)}`;
}

function getMetroDisplayColor(
  legColor: string,
  lineCode?: string,
  isDarkTheme = false,
): string {
  switch (lineCode) {
    case 'M1':
      return isDarkTheme ? '#facc15' : '#d97706';
    case 'M2':
      return isDarkTheme ? '#60a5fa' : '#2563eb';
    case 'M3':
      return isDarkTheme ? '#f87171' : '#dc2626';
    case 'M4':
      return isDarkTheme ? '#4ade80' : '#16a34a';
    case 'M5':
      return isDarkTheme ? '#fb923c' : '#ea580c';
    default:
      return legColor || (isDarkTheme ? '#fbbf24' : '#d97706');
  }
}

function createPinIcon(label: string, bgColor: string, haloRgba: string): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:9999px;background:${bgColor};color:#fff;font-size:12px;font-weight:700;border:2.5px solid #fff;box-shadow:0 0 0 4px ${haloRgba},0 4px 12px rgba(11,17,32,0.35);">${label}</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

function createTransferRingIcon(borderColor: string): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `<div style="width:18px;height:18px;border-radius:9999px;background:#ffffff;border:4px solid ${borderColor};box-shadow:0 0 0 2px rgba(11,17,32,0.18),0 2px 8px rgba(11,17,32,0.28);"></div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

function createCarIcon(bearingDeg: number): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:9999px;background:#0d9488;color:#ffffff;border:3px solid #ffffff;box-shadow:0 0 0 4px rgba(13,148,136,0.28),0 4px 14px rgba(11,17,32,0.38);transform:rotate(${Math.round(bearingDeg)}deg);font-size:14px;font-weight:700;">▲</div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  });
}

interface CommuteMapProps {
  itinerary?: CommuteItinerary | null;
  previewRides?: Ride[];
  origin?: LatLng | null;
  destination?: LatLng | null;
  originLabel?: string;
  destinationLabel?: string;
  fitPaddingBottom?: number;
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
  originLabel,
  destinationLabel,
  fitPaddingBottom = 48,
  liveCarPosition,
  isDarkTheme,
  heightClass = 'h-full min-h-[340px]',
  borderless = false,
  showLegend = true,
  legendOffsetClass = 'bottom-3 left-3',
  floatingTopLeft,
  floatingBottom,
}: CommuteMapProps) {
  const [snappedPolylines, setSnappedPolylines] = useState<Record<string, LatLng[]>>({});
  const [recenterToken, setRecenterToken] = useState(0);

  const tileUrl = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

  const casingColor = isDarkTheme ? '#07111f' : '#ffffff';
  const walkStrokeColor = isDarkTheme ? '#94a3b8' : '#475569';
  const metroStrokeColor = isDarkTheme ? '#fbbf24' : '#d97706';
  const driver2Color = isDarkTheme ? '#818cf8' : '#4f46e5';
  const driver1Color = '#14b8a6';

  // Snap sparse carpool polylines (< 25 points) onto real Bucharest roads via OSRM
  useEffect(() => {
    let cancelled = false;
    const targets: Array<{ key: string; coords: LatLng[] }> = [];

    if (itinerary) {
      for (const leg of itinerary.legs) {
        if (leg.type === 'carpool' && leg.polyline.length >= 2 && leg.polyline.length < 25) {
          const key = getPolylineCacheKey(leg.id, leg.polyline);
          if (!snappedPolylines[key]) {
            targets.push({ key, coords: leg.polyline });
          }
        }
      }
    } else {
      for (const ride of previewRides) {
        if (ride.routeCoords.length >= 2 && ride.routeCoords.length < 25) {
          const key = getPolylineCacheKey(ride.id, ride.routeCoords);
          if (!snappedPolylines[key]) {
            targets.push({ key, coords: ride.routeCoords });
          }
        }
      }
    }

    if (targets.length === 0) return;

    Promise.all(
      targets.map(async (item) => {
        const res = await fetchRoadRouteViaWaypoints(item.coords);
        return { key: item.key, coords: res.coords };
      }),
    ).then((resolved) => {
      if (cancelled) return;
      setSnappedPolylines((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const entry of resolved) {
          if (entry.coords.length >= 2 && !next[entry.key]) {
            next[entry.key] = entry.coords;
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    });

    return () => {
      cancelled = true;
    };
  }, [itinerary, previewRides, snappedPolylines]);

  const getEffectiveLegPolyline = (leg: CommuteItinerary['legs'][number]): LatLng[] => {
    if (leg.type !== 'carpool') return leg.polyline;
    const key = getPolylineCacheKey(leg.id, leg.polyline);
    return snappedPolylines[key] ?? leg.polyline;
  };

  const getEffectiveRidePolyline = (ride: Ride): LatLng[] => {
    const key = getPolylineCacheKey(ride.id, ride.routeCoords);
    return snappedPolylines[key] ?? ride.routeCoords;
  };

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
    return pts;
  }, [itinerary, previewRides, origin, destination]);

  const boundsKey = useMemo(() => {
    const previewKey = !itinerary
      ? previewRides.map((r) => `${r.id}:${r.routeCoords.length}`).join(',')
      : '';
    const origKey = origin ? `${origin.lat.toFixed(4)},${origin.lng.toFixed(4)}` : 'none';
    const destKey = destination
      ? `${destination.lat.toFixed(4)},${destination.lng.toFixed(4)}`
      : 'none';
    return `${itinerary?.id ?? 'preview'}|${previewKey}|${origKey}|${destKey}|${fitPaddingBottom}|${recenterToken}`;
  }, [itinerary, previewRides, origin, destination, fitPaddingBottom, recenterToken]);

  // Gap-filling walk connectors between A/B pins and route ends
  const endpointConnectors = useMemo(() => {
    const connectors: Array<{ id: string; coords: [LatLng, LatLng] }> = [];
    let routeStart: LatLng | null = null;
    let routeEnd: LatLng | null = null;
    let startsWithWalk = false;
    let endsWithWalk = false;

    if (itinerary && itinerary.legs.length > 0) {
      const firstLeg = itinerary.legs[0];
      const lastLeg = itinerary.legs[itinerary.legs.length - 1];
      startsWithWalk = firstLeg.type === 'walk';
      endsWithWalk = lastLeg.type === 'walk';

      const firstPts =
        firstLeg.type === 'carpool'
          ? snappedPolylines[getPolylineCacheKey(firstLeg.id, firstLeg.polyline)] ?? firstLeg.polyline
          : firstLeg.polyline;
      const lastPts =
        lastLeg.type === 'carpool'
          ? snappedPolylines[getPolylineCacheKey(lastLeg.id, lastLeg.polyline)] ?? lastLeg.polyline
          : lastLeg.polyline;

      routeStart = firstPts[0] ?? firstLeg.fromCoords;
      routeEnd = lastPts[lastPts.length - 1] ?? lastLeg.toCoords;
    } else if (!itinerary && previewRides.length === 1 && origin && destination) {
      const pts =
        snappedPolylines[getPolylineCacheKey(previewRides[0].id, previewRides[0].routeCoords)] ??
        previewRides[0].routeCoords;
      routeStart = pts[0] ?? null;
      routeEnd = pts[pts.length - 1] ?? null;
    }

    if (origin && routeStart && !startsWithWalk && haversineMeters(origin, routeStart) > 15) {
      connectors.push({ id: 'conn-origin', coords: [origin, routeStart] });
    }
    if (destination && routeEnd && !endsWithWalk && haversineMeters(routeEnd, destination) > 15) {
      connectors.push({ id: 'conn-dest', coords: [routeEnd, destination] });
    }
    return connectors;
  }, [itinerary, previewRides, origin, destination, snappedPolylines]);

  const originIcon = useMemo(
    () => createPinIcon('A', '#0d9488', 'rgba(13, 148, 136, 0.28)'),
    [],
  );
  const destIcon = useMemo(
    () => createPinIcon('B', '#4f46e5', 'rgba(79, 70, 229, 0.28)'),
    [],
  );
  const metroTransferIcon = useMemo(() => createTransferRingIcon('#f59e0b'), []);
  const relayTransferIcon = useMemo(() => createTransferRingIcon('#6366f1'), []);

  // Track which carpool leg in an itinerary belongs to driver 1 vs driver 2
  const carpoolLegOrderMap = useMemo(() => {
    const map = new Map<string, number>();
    if (!itinerary) return map;
    let carIdx = 0;
    for (const leg of itinerary.legs) {
      if (leg.type === 'carpool') {
        map.set(leg.id, carIdx);
        carIdx++;
      }
    }
    return map;
  }, [itinerary]);

  return (
    <div
      className={`relative w-full overflow-hidden ${
        borderless ? '' : 'rounded-2xl border border-[var(--border)]'
      } ${isDarkTheme ? 'commute-map-dark' : 'commute-map-light'} ${heightClass}`}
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
          maxZoom={19}
          url={tileUrl}
        />
        <MapBoundsController
          points={fitPoints}
          boundsKey={boundsKey}
          paddingBottom={fitPaddingBottom}
        />

        {/* Preview Rides when no specific itinerary is selected */}
        {!itinerary &&
          previewRides.map((ride, idx) => {
            const coords = getEffectiveRidePolyline(ride);
            const positions = coords.map((p) => [p.lat, p.lng] as [number, number]);
            const strokeColor = idx % 2 === 0 ? driver1Color : driver2Color;
            return (
              <span key={ride.id}>
                <Polyline
                  positions={positions}
                  interactive={false}
                  pathOptions={{
                    color: casingColor,
                    weight: 10,
                    opacity: isDarkTheme ? 0.85 : 0.92,
                    lineCap: 'round',
                    lineJoin: 'round',
                  }}
                />
                <Polyline
                  positions={positions}
                  pathOptions={{
                    color: strokeColor,
                    weight: 5.5,
                    opacity: 0.98,
                    lineCap: 'round',
                    lineJoin: 'round',
                  }}
                >
                  <Popup>
                    <div className="text-xs">
                      <strong>{ride.driverName}</strong>
                      {ride.carModel ? ` (${ride.carModel})` : ''}
                      <br />
                      {ride.originLabel} → {ride.destinationLabel}
                      <br />
                      Plecare: {ride.departureTime} • {ride.availableSeats} locuri
                    </div>
                  </Popup>
                </Polyline>
              </span>
            );
          })}

        {/* Active Selected Multi-Leg Itinerary */}
        {itinerary?.legs.map((leg, idx) => {
          const legCoords = getEffectiveLegPolyline(leg);
          const positions = legCoords.map((p) => [p.lat, p.lng] as [number, number]);

          if (leg.type === 'walk') {
            return (
              <Polyline
                key={leg.id}
                positions={positions}
                pathOptions={{
                  color: walkStrokeColor,
                  weight: 4,
                  opacity: 0.92,
                  dashArray: '2 9',
                  lineCap: 'round',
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
          }

          if (leg.type === 'metro') {
            const lineColor = getMetroDisplayColor(leg.color, leg.metroLines?.[0], isDarkTheme);
            return (
              <span key={leg.id}>
                <Polyline
                  positions={positions}
                  interactive={false}
                  pathOptions={{
                    color: casingColor,
                    weight: 8,
                    opacity: 0.85,
                    lineCap: 'round',
                    lineJoin: 'round',
                  }}
                />
                <Polyline
                  positions={positions}
                  pathOptions={{
                    color: lineColor,
                    weight: 4.5,
                    opacity: 0.96,
                    dashArray: '10 7',
                    lineCap: 'round',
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
              </span>
            );
          }

          const carIndex = carpoolLegOrderMap.get(leg.id) ?? 0;
          const isSecondDriver = carIndex > 0 || leg.color.toUpperCase() === '#4F46E5';
          const carColor = isSecondDriver ? driver2Color : driver1Color;

          return (
            <span key={leg.id}>
              <Polyline
                positions={positions}
                interactive={false}
                pathOptions={{
                  color: casingColor,
                  weight: 10,
                  opacity: isDarkTheme ? 0.85 : 0.92,
                  lineCap: 'round',
                  lineJoin: 'round',
                }}
              />
              <Polyline
                positions={positions}
                pathOptions={{
                  color: carColor,
                  weight: 5.5,
                  opacity: 0.98,
                  lineCap: 'round',
                  lineJoin: 'round',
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
            </span>
          );
        })}

        {/* Dotted walk connectors closing any >15m gap between pins A/B and route */}
        {endpointConnectors.map((conn) => (
          <Polyline
            key={conn.id}
            positions={conn.coords.map((p) => [p.lat, p.lng])}
            interactive={false}
            pathOptions={{
              color: walkStrokeColor,
              weight: 4,
              opacity: 0.9,
              dashArray: '2 9',
              lineCap: 'round',
            }}
          />
        ))}

        {/* Transfer points between legs */}
        {itinerary?.legs.slice(0, -1).map((leg, idx) => {
          const nextLeg = itinerary.legs[idx + 1];
          const isMetroTransfer = leg.type === 'metro' || nextLeg?.type === 'metro';
          const isMetroToMetro = leg.type === 'metro' && nextLeg?.type === 'metro';
          const fromLine = leg.metroLines?.[0];
          const toLine = nextLeg?.metroLines?.[0];
          return (
            <Marker
              key={`xfer-${leg.id}`}
              position={[leg.toCoords.lat, leg.toCoords.lng]}
              icon={isMetroTransfer ? metroTransferIcon : relayTransferIcon}
            >
              <Tooltip direction="top" offset={[0, -10]}>
                {isMetroToMetro && fromLine && toLine
                  ? `Schimb metrou la ${leg.toLabel} (${fromLine} → ${toLine})`
                  : `Transfer: ${leg.toLabel}`}
              </Tooltip>
              <Popup>
                <span className="text-xs font-medium">
                  {isMetroToMetro && fromLine && toLine
                    ? `Schimb metrou: ${fromLine} → ${toLine} la ${leg.toLabel}`
                    : `Punct de transfer: ${leg.toLabel}`}
                </span>
              </Popup>
            </Marker>
          );
        })}

        {/* Metro station dots */}
        {itinerary?.legs
          .filter((l) => l.type === 'metro')
          .flatMap((l) => {
            const lineCode = l.metroLines?.[0];
            const dotColor = getMetroDisplayColor(l.color, lineCode, isDarkTheme);
            return l.polyline.map((pt, i) => (
              <CircleMarker
                key={`metro-dot-${l.id}-${i}`}
                center={[pt.lat, pt.lng]}
                radius={4.5}
                pathOptions={{
                  color: '#FFFFFF',
                  weight: 1.5,
                  fillColor: dotColor,
                  fillOpacity: 1,
                }}
              >
                {l.metroStations?.[i] && (
                  <Tooltip direction="top" offset={[0, -6]}>
                    {lineCode ? `${l.metroStations[i]} · ${lineCode}` : l.metroStations[i]}
                  </Tooltip>
                )}
              </CircleMarker>
            ));
          })}

        {origin && (
          <Marker position={[origin.lat, origin.lng]} icon={originIcon}>
            {originLabel && (
              <Tooltip direction="top" offset={[0, -14]}>
                {originLabel}
              </Tooltip>
            )}
            <Popup>{originLabel || 'Plecare'}</Popup>
          </Marker>
        )}

        {destination && (
          <Marker position={[destination.lat, destination.lng]} icon={destIcon}>
            {destinationLabel && (
              <Tooltip direction="top" offset={[0, -14]}>
                {destinationLabel}
              </Tooltip>
            )}
            <Popup>{destinationLabel || 'Destinație'}</Popup>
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

      {/* Recenter map button below Leaflet zoom control */}
      <button
        type="button"
        onClick={() => setRecenterToken((t) => t + 1)}
        aria-label="Recentrează traseul"
        title="Recentrează traseul"
        className="absolute top-[90px] right-[10px] z-[400] flex h-[34px] w-[34px] items-center justify-center rounded-[10px] border border-[var(--border)] bg-[var(--card)] text-[var(--ink)] shadow-md transition hover:bg-[var(--subtle)]"
      >
        <LocateFixed className="h-4 w-4" />
      </button>

      {floatingTopLeft && (
        <div className="pointer-events-none absolute top-3.5 left-3.5 z-[400]">
          {floatingTopLeft}
        </div>
      )}

      {showLegend && (
        <div
          className={`pointer-events-none absolute ${legendOffsetClass} z-[400] flex flex-wrap items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--card)]/95 px-3 py-1.5 text-[11px] font-medium shadow-sm backdrop-blur`}
        >
          <span className="inline-flex items-center gap-1.5 text-[var(--brand-text)]">
            <span className="inline-block h-1 w-4 rounded-full bg-[#14b8a6]" />
            Șofer 1
          </span>
          <span className="inline-flex items-center gap-1.5 text-[var(--relay)]">
            <span className="inline-block h-1 w-4 rounded-full bg-[var(--relay)]" />
            Șofer 2
          </span>
          <span className="inline-flex items-center gap-1.5 text-[var(--metro-text)]">
            <span
              className="inline-block w-4 border-t-[3px] border-dashed"
              style={{ borderColor: metroStrokeColor }}
            />
            Metrorex
          </span>
          <span className="inline-flex items-center gap-1.5 text-[var(--muted)]">
            <span
              className="inline-block w-4 border-t-[3px] border-dotted"
              style={{ borderColor: walkStrokeColor }}
            />
            Pe jos
          </span>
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
