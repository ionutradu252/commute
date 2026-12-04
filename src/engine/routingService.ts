import type { LatLng, PlaceOption } from '../types/commute';
import { BUCHAREST_LANDMARKS } from '../data/seedBucharest';
import { haversineMeters } from './geo';

const routeCache = new Map<string, { coords: LatLng[]; durationMinutes: number; distanceKm: number }>();

export interface RoadRouteResult {
  coords: LatLng[];
  durationMinutes: number;
  distanceKm: number;
  fromFallback: boolean;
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
    const url =
      `https://router.project-osrm.org/route/v1/driving/` +
      `${origin.lng},${origin.lat};${destination.lng},${destination.lat}` +
      `?overview=full&geometries=geojson`;

    const response = await fetch(url, { signal: AbortSignal.timeout(4500) });
    if (!response.ok) {
      throw new Error(`OSRM HTTP ${response.status}`);
    }

    const data = await response.json();
    const route = data?.routes?.[0];
    if (!route?.geometry?.coordinates?.length) {
      throw new Error('Empty OSRM geometry');
    }

    const coords: LatLng[] = route.geometry.coordinates.map(([lng, lat]: [number, number]) => ({
      lat,
      lng,
    }));
    const durationMinutes = Math.max(4, Math.round((route.duration ?? 900) / 60));
    const distanceKm = Number(((route.distance ?? 5000) / 1000).toFixed(1));

    const result = { coords, durationMinutes, distanceKm };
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
