import type { LatLng, PlaceOption } from '../types/commute';
import { BUCHAREST_LANDMARKS } from '../data/seedBucharest';
import { bearingDegrees, haversineMeters, polylineDistanceMeters } from './geo';

const routeCache = new Map<string, { coords: LatLng[]; durationMinutes: number; distanceKm: number }>();
const waypointRouteCache = new Map<string, { coords: LatLng[]; durationMinutes: number; distanceKm: number }>();
const inFlightWaypointRequests = new Map<string, Promise<RoadRouteResult>>();

export interface RoadRouteResult {
  coords: LatLng[];
  durationMinutes: number;
  distanceKm: number;
  fromFallback: boolean;
}

function decodePolyline6(encoded: string): LatLng[] {
  const coords: LatLng[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let shift = 0;
    let result = 0;
    let byte: number;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;

    shift = 0;
    result = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lng += result & 1 ? ~(result >> 1) : result >> 1;

    coords.push({ lat: lat / 1e6, lng: lng / 1e6 });
  }

  return coords;
}

async function fetchValhallaAttempt(
  start: LatLng,
  end: LatLng,
  heading?: number,
): Promise<{ coords: LatLng[]; durationMinutes: number; distanceKm: number } | null> {
  const locationExtra =
    heading !== undefined ? { heading, heading_tolerance: 90, radius: 150 } : {};
  const response = await fetch('https://valhalla1.openstreetmap.de/route', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      locations: [
        { lat: start.lat, lon: start.lng, ...locationExtra },
        { lat: end.lat, lon: end.lng, ...locationExtra },
      ],
      costing: 'auto',
    }),
    signal: AbortSignal.timeout(4500),
  });
  if (!response.ok) return null;

  const data = await response.json();
  const shape: string | undefined = data?.trip?.legs?.[0]?.shape;
  if (!shape) return null;

  const coords = decodePolyline6(shape);
  if (coords.length < 2) return null;

  const distanceKm = Number((data?.trip?.summary?.length ?? 5).toFixed(1));
  const durationMinutes = Math.max(4, Math.round((data?.trip?.summary?.time ?? 900) / 60));
  return { coords, durationMinutes, distanceKm };
}

async function fetchOsrmAttempt(
  url: string,
): Promise<{ coords: LatLng[]; durationMinutes: number; distanceKm: number } | null> {
  const response = await fetch(url, { signal: AbortSignal.timeout(4500) });
  if (!response.ok) return null;

  const data = await response.json();
  const route = data?.routes?.[0];
  if (!route?.geometry?.coordinates?.length) return null;

  const coords: LatLng[] = route.geometry.coordinates.map(([lng, lat]: [number, number]) => ({
    lat,
    lng,
  }));
  const durationMinutes = Math.max(4, Math.round((route.duration ?? 900) / 60));
  const distanceKm = Number(((route.distance ?? 5000) / 1000).toFixed(1));
  return { coords, durationMinutes, distanceKm };
}

async function requestOsrmDirect(
  start: LatLng,
  end: LatLng,
): Promise<{ coords: LatLng[]; durationMinutes: number; distanceKm: number }> {
  const heading = Math.round(bearingDegrees(start, end)) % 360;

  const valhallaDirectional = await fetchValhallaAttempt(start, end, heading).catch(() => null);
  if (valhallaDirectional) return valhallaDirectional;

  const valhallaPlain = await fetchValhallaAttempt(start, end).catch(() => null);
  if (valhallaPlain) return valhallaPlain;

  const baseUrl =
    `https://router.project-osrm.org/route/v1/driving/` +
    `${start.lng},${start.lat};${end.lng},${end.lat}` +
    `?overview=full&geometries=geojson&continue_straight=true`;

  const directionalUrl = `${baseUrl}&bearings=${heading},90;${heading},90&radiuses=150;150`;
  const directionalResult = await fetchOsrmAttempt(directionalUrl).catch(() => null);
  if (directionalResult) return directionalResult;

  const fallbackResult = await fetchOsrmAttempt(baseUrl);
  if (fallbackResult) return fallbackResult;

  throw new Error('Empty routing geometry');
}

/**
 * Fetches a driving route from OSRM (zero-cost, no API key), with caching and a clean
 * multi-point fallback so the UI remains 100% responsive even offline or throttled.
 */
export async function fetchRoadRoute(origin: LatLng, destination: LatLng): Promise<RoadRouteResult> {
  const key = `${origin.lat.toFixed(4)},${origin.lng.toFixed(4)}->${destination.lat.toFixed(4)},${destination.lng.toFixed(4)}`;
  const cached = routeCache.get(key);
  if (cached) {
    return { ...cached, fromFallback: false };
  }

  try {
    const result = await requestOsrmDirect(origin, destination);
    routeCache.set(key, result);
    return { ...result, fromFallback: false };
  } catch {
    // Graceful interpolated fallback
    const straightMeters = haversineMeters(origin, destination);
    const distanceKm = Number(((straightMeters * 1.28) / 1000).toFixed(1));
    const durationMinutes = Math.max(5, Math.round((distanceKm / 26) * 60));
    const steps = 8;
    const coords: LatLng[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      coords.push({
        lat: origin.lat + (destination.lat - origin.lat) * t,
        lng: origin.lng + (destination.lng - origin.lng) * t,
      });
    }
    return { coords, durationMinutes, distanceKm, fromFallback: true };
  }
}

/**
 * Fetches a direct road-snapped route between the polyline endpoints via OSRM
 * (avoiding artificial U-turns caused by divided carriageways or intermediate waypoints),
 * deduplicating in-flight requests and falling back cleanly to the input polyline.
 */
export async function fetchRoadRouteViaWaypoints(waypoints: LatLng[]): Promise<RoadRouteResult> {
  if (waypoints.length < 2) {
    return { coords: waypoints, durationMinutes: 0, distanceKm: 0, fromFallback: true };
  }

  if (waypoints.length >= 25) {
    const distanceKm = Number((polylineDistanceMeters(waypoints) / 1000).toFixed(1));
    const durationMinutes = Math.max(4, Math.round((distanceKm / 26) * 60));
    return { coords: waypoints, durationMinutes, distanceKm, fromFallback: false };
  }

  const start = waypoints[0];
  const end = waypoints[waypoints.length - 1];
  const key = `${start.lat.toFixed(4)},${start.lng.toFixed(4)}->${end.lat.toFixed(4)},${end.lng.toFixed(4)}`;

  const cached = waypointRouteCache.get(key);
  if (cached) {
    return { ...cached, fromFallback: false };
  }

  const existingRequest = inFlightWaypointRequests.get(key);
  if (existingRequest) {
    return existingRequest;
  }

  const request = (async (): Promise<RoadRouteResult> => {
    try {
      const result = await requestOsrmDirect(start, end);
      waypointRouteCache.set(key, result);
      return { ...result, fromFallback: false };
    } catch {
      const distanceKm = Number((polylineDistanceMeters(waypoints) / 1000).toFixed(1));
      const durationMinutes = Math.max(4, Math.round((distanceKm / 26) * 60));
      return { coords: waypoints, durationMinutes, distanceKm, fromFallback: true };
    } finally {
      inFlightWaypointRequests.delete(key);
    }
  })();

  inFlightWaypointRequests.set(key, request);
  return request;
}

/**
 * Searches curated Bucharest landmarks first and enriches with OpenStreetMap Photon API.
 */
export async function searchPlaces(query: string): Promise<PlaceOption[]> {
  const trimmed = query.trim().toLowerCase();
  const localMatches = BUCHAREST_LANDMARKS.filter(
    (place) =>
      !trimmed ||
      place.label.toLowerCase().includes(trimmed) ||
      (place.subtitle?.toLowerCase().includes(trimmed) ?? false),
  ).slice(0, 6);

  if (trimmed.length < 3) {
    return localMatches;
  }

  try {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&lat=44.4268&lon=26.1025&limit=5`;
    const response = await fetch(url, { signal: AbortSignal.timeout(3000) });
    if (!response.ok) return localMatches;

    const data = await response.json();
    const features = Array.isArray(data?.features) ? data.features : [];
    const remoteMatches: PlaceOption[] = features
      .map((f: { geometry?: { coordinates?: [number, number] }; properties?: Record<string, string> }, idx: number) => {
        const coords = f.geometry?.coordinates;
        if (!coords || coords.length < 2) return null;
        const props = f.properties ?? {};
        const name = props.name || props.street || props.city || 'Locație București';
        const sub = [props.street, props.district || props.city].filter(Boolean).join(', ');
        return {
          id: `photon-${idx}-${coords[1].toFixed(4)}`,
          label: name,
          subtitle: sub || 'București, România',
          coords: { lat: coords[1], lng: coords[0] },
        };
      })
      .filter((x: PlaceOption | null): x is PlaceOption => x !== null);

    // Deduplicate by label
    const seen = new Set(localMatches.map((m) => m.label.toLowerCase()));
    const merged = [...localMatches];
    for (const r of remoteMatches) {
      if (!seen.has(r.label.toLowerCase())) {
        seen.add(r.label.toLowerCase());
        merged.push(r);
      }
    }
    return merged.slice(0, 7);
  } catch {
    return localMatches;
  }
}
