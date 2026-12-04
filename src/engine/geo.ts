import type { LatLng } from '../types/commute';

const EARTH_RADIUS_M = 6371000;
const CO2_KG_PER_KM = 0.145;

export function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineMeters(a: LatLng, b: LatLng): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function polylineDistanceMeters(polyline: LatLng[]): number {
  if (polyline.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < polyline.length - 1; i++) {
    total += haversineMeters(polyline[i], polyline[i + 1]);
  }
  return total;
}

export interface PolylineProjection {
  closestPoint: LatLng;
  distanceMeters: number;
  segmentIndex: number;
  /** Normalized position [0, 1] along the full polyline length */
  fraction: number;
}

/**
 * Projects a point orthogonally onto the closest segment of a polyline,
 * returning both the distance in meters and the normalized length fraction [0..1].
 */
export function projectPointOntoPolyline(point: LatLng, polyline: LatLng[]): PolylineProjection {
  if (polyline.length === 0) {
    return { closestPoint: point, distanceMeters: Infinity, segmentIndex: 0, fraction: 0 };
  }
  if (polyline.length === 1) {
    return {
      closestPoint: polyline[0],
      distanceMeters: haversineMeters(point, polyline[0]),
      segmentIndex: 0,
      fraction: 0,
    };
  }

  const cosLat = Math.cos(toRadians(point.lat));
  const segLengths: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < polyline.length - 1; i++) {
    const len = haversineMeters(polyline[i], polyline[i + 1]);
    segLengths.push(len);
    totalLen += len;
  }

  let bestDist = Infinity;
  let bestPoint = polyline[0];
  let bestSeg = 0;
  let cumulativeBefore = 0;
  let bestCumulative = 0;

  for (let i = 0; i < polyline.length - 1; i++) {
    const a = polyline[i];
    const b = polyline[i + 1];

    // Local equirectangular projection for fast orthogonal segment projection
    const ax = a.lng * cosLat;
    const ay = a.lat;
    const bx = b.lng * cosLat;
    const by = b.lat;
    const px = point.lng * cosLat;
    const py = point.lat;

    const abx = bx - ax;
    const aby = by - ay;
    const abLenSq = abx * abx + aby * aby;

    let t = 0;
    if (abLenSq > 1e-14) {
      t = ((px - ax) * abx + (py - ay) * aby) / abLenSq;
      t = Math.max(0, Math.min(1, t));
    }

    const candidate: LatLng = {
      lat: a.lat + (b.lat - a.lat) * t,
      lng: a.lng + (b.lng - a.lng) * t,
    };
    const dist = haversineMeters(point, candidate);

    if (dist < bestDist) {
      bestDist = dist;
      bestPoint = candidate;
      bestSeg = i;
      bestCumulative = cumulativeBefore + segLengths[i] * t;
    }

    cumulativeBefore += segLengths[i];
  }

  const fraction = totalLen > 0 ? bestCumulative / totalLen : 0;
  return {
    closestPoint: bestPoint,
    distanceMeters: bestDist,
    segmentIndex: bestSeg,
    fraction: Math.max(0, Math.min(1, fraction)),
  };
}

/**
 * Slices a polyline between two normalized fractions [startFrac, endFrac].
 */
export function slicePolylineByFraction(
  polyline: LatLng[],
  startFrac: number,
  endFrac: number,
): LatLng[] {
  if (polyline.length < 2) return [...polyline];
  const s = Math.max(0, Math.min(1, startFrac));
  const e = Math.max(s, Math.min(1, endFrac));

  const startPt = interpolateAlongPolyline(polyline, s).position;
  const endPt = interpolateAlongPolyline(polyline, e).position;

  const totalLen = polylineDistanceMeters(polyline);
  if (totalLen <= 0) return [startPt, endPt];

  const out: LatLng[] = [startPt];
  let acc = 0;
  for (let i = 0; i < polyline.length - 1; i++) {
    acc += haversineMeters(polyline[i], polyline[i + 1]);
    const vertexFrac = acc / totalLen;
    if (vertexFrac > s && vertexFrac < e) {
      out.push(polyline[i + 1]);
    }
  }
  out.push(endPt);
  return out;
}

/**
 * Smoothly interpolates position and bearing along a polyline for t in [0, 1].
 * Fixes the classic length vs length-1 off-by-one jitter bug.
 */
export function interpolateAlongPolyline(
  polyline: LatLng[],
  tInput: number,
): { position: LatLng; bearingDeg: number } {
  if (polyline.length === 0) {
    return { position: { lat: 44.4396, lng: 26.0963 }, bearingDeg: 0 };
  }
  if (polyline.length === 1) {
    return { position: polyline[0], bearingDeg: 0 };
  }

  const t = Math.max(0, Math.min(1, tInput));
  const segLengths: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < polyline.length - 1; i++) {
    const len = haversineMeters(polyline[i], polyline[i + 1]);
    segLengths.push(len);
    totalLen += len;
  }

  if (totalLen <= 0) {
    return { position: polyline[0], bearingDeg: 0 };
  }

  const targetDist = t * totalLen;
  let acc = 0;
  for (let i = 0; i < segLengths.length; i++) {
    const segLen = segLengths[i];
    if (acc + segLen >= targetDist || i === segLengths.length - 1) {
      const localT = segLen > 0 ? Math.max(0, Math.min(1, (targetDist - acc) / segLen)) : 0;
      const p1 = polyline[i];
      const p2 = polyline[i + 1];
      return {
        position: {
          lat: p1.lat + (p2.lat - p1.lat) * localT,
          lng: p1.lng + (p2.lng - p1.lng) * localT,
        },
        bearingDeg: bearingDegrees(p1, p2),
      };
    }
    acc += segLen;
  }

  const last = polyline[polyline.length - 1];
  const prev = polyline[polyline.length - 2];
  return { position: last, bearingDeg: bearingDegrees(prev, last) };
}

export function bearingDegrees(a: LatLng, b: LatLng): number {
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);
  const dLng = toRadians(b.lng - a.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export function walkingMinutes(meters: number): number {
  return Math.max(1, Math.round(meters / 78));
}

export function calculateCo2SavedKg(sharedKm: number): number {
  return Number((sharedKm * CO2_KG_PER_KM).toFixed(2));
}

export function calculateDriverPoints(sharedKm: number): number {
  return Math.max(25, 20 + Math.round(sharedKm * 8));
}

export function parseTimeToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return 8 * 60;
  return h * 60 + m;
}

export function formatMinutesToTime(totalMinutes: number): string {
  const normalized = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
