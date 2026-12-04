import type { LatLng } from '../types/commute';
import { haversineMeters } from './geo';

export type MetroLineCode = 'M1' | 'M2' | 'M3' | 'M4' | 'M5';

export const METRO_LINE_COLORS: Record<MetroLineCode, string> = {
  M1: '#F59E0B', // Amber/Yellow
  M2: '#2563EB', // Blue
  M3: '#DC2626', // Red
  M4: '#16A34A', // Green
  M5: '#EA580C', // Orange
};

export interface MetroStation {
  id: string;
  name: string;
  coords: LatLng;
  lines: MetroLineCode[];
}

export interface MetroEdge {
  to: string;
  line: MetroLineCode;
  minutes: number;
}

/**
 * Curated Metrorex network covering M1, M2, M3, M4, and M5 across Bucharest
 * with accurate GPS coordinates and realistic inter-station travel times.
 */
export const BUCHAREST_METRO_STATIONS: MetroStation[] = [
  // M2 (North - South)
  { id: 'pipera', name: 'Pipera', coords: { lat: 44.4809, lng: 26.1157 }, lines: ['M2'] },
  { id: 'aurel-vlaicu', name: 'Aurel Vlaicu', coords: { lat: 44.4776, lng: 26.1018 }, lines: ['M2'] },
  { id: 'aviatorilor', name: 'Aviatorilor', coords: { lat: 44.4667, lng: 26.0867 }, lines: ['M2'] },
  { id: 'victoriei', name: 'Piața Victoriei', coords: { lat: 44.4521, lng: 26.0861 }, lines: ['M1', 'M2'] },
  { id: 'romana', name: 'Piața Romană', coords: { lat: 44.4447, lng: 26.0972 }, lines: ['M2'] },
  { id: 'universitate', name: 'Universitate', coords: { lat: 44.4357, lng: 26.1023 }, lines: ['M2'] },
  { id: 'unirii', name: 'Piața Unirii', coords: { lat: 44.4272, lng: 26.1040 }, lines: ['M1', 'M2', 'M3'] },
  { id: 'tineretului', name: 'Tineretului', coords: { lat: 44.4148, lng: 26.1046 }, lines: ['M2'] },
  { id: 'eroii-revolutiei', name: 'Eroii Revoluției', coords: { lat: 44.4044, lng: 26.0968 }, lines: ['M2'] },
  { id: 'berceni', name: 'Berceni / Dimitrie Leonida', coords: { lat: 44.3679, lng: 26.1353 }, lines: ['M2'] },

  // M1 + M3 West & Center & East
  { id: 'preciziei', name: 'Preciziei', coords: { lat: 44.4307, lng: 25.9935 }, lines: ['M3'] },
  { id: 'pacii', name: 'Păcii', coords: { lat: 44.4337, lng: 26.0063 }, lines: ['M3'] },
  { id: 'gorjului', name: 'Gorjului', coords: { lat: 44.4342, lng: 26.0209 }, lines: ['M3'] },
  { id: 'lujerului', name: 'Lujerului', coords: { lat: 44.4342, lng: 26.0341 }, lines: ['M3'] },
  { id: 'politehnica', name: 'Politehnica', coords: { lat: 44.4355, lng: 26.0542 }, lines: ['M3'] },
  { id: 'grozavesti', name: 'Grozăvești', coords: { lat: 44.4426, lng: 26.0605 }, lines: ['M1'] },
  { id: 'crangasi', name: 'Crângași', coords: { lat: 44.4517, lng: 26.0468 }, lines: ['M1'] },
  { id: 'basarab', name: 'Basarab', coords: { lat: 44.4511, lng: 26.0684 }, lines: ['M1', 'M4'] },
  { id: 'gara-de-nord', name: 'Gara de Nord', coords: { lat: 44.4472, lng: 26.0746 }, lines: ['M1', 'M4'] },
  { id: 'stefan-cel-mare', name: 'Ștefan cel Mare', coords: { lat: 44.4529, lng: 26.1045 }, lines: ['M1'] },
  { id: 'obor', name: 'Obor', coords: { lat: 44.4495, lng: 26.1243 }, lines: ['M1'] },
  { id: 'iancului', name: 'Piața Iancului', coords: { lat: 44.4413, lng: 26.1322 }, lines: ['M1'] },
  { id: 'muncii', name: 'Piața Muncii', coords: { lat: 44.4319, lng: 26.1381 }, lines: ['M1'] },
  { id: 'dristor', name: 'Dristor', coords: { lat: 44.4198, lng: 26.1401 }, lines: ['M1', 'M3'] },
  { id: 'nicolae-grigorescu', name: 'Nicolae Grigorescu', coords: { lat: 44.4134, lng: 26.1613 }, lines: ['M1', 'M3'] },
  { id: 'titan', name: 'Titan', coords: { lat: 44.4254, lng: 26.1636 }, lines: ['M1'] },
  { id: 'pantelimon', name: 'Pantelimon', coords: { lat: 44.4408, lng: 26.1912 }, lines: ['M1'] },
  { id: 'eroilor', name: 'Eroilor', coords: { lat: 44.4351, lng: 26.0757 }, lines: ['M1', 'M3', 'M5'] },
  { id: 'izvor', name: 'Izvor', coords: { lat: 44.4331, lng: 26.0890 }, lines: ['M1', 'M3'] },
  { id: 'timpuri-noi', name: 'Timpuri Noi', coords: { lat: 44.4170, lng: 26.1135 }, lines: ['M1', 'M3'] },
  { id: 'mihai-bravu', name: 'Mihai Bravu', coords: { lat: 44.4112, lng: 26.1267 }, lines: ['M1', 'M3'] },

  // M4 North-West
  { id: '1-mai', name: '1 Mai', coords: { lat: 44.4706, lng: 26.0510 }, lines: ['M4'] },
  { id: 'straulesti', name: 'Străulești', coords: { lat: 44.4998, lng: 26.0294 }, lines: ['M4'] },

  // M5 Drumul Taberei
  { id: 'raul-doamnei', name: 'Râul Doamnei', coords: { lat: 44.4177, lng: 26.0176 }, lines: ['M5'] },
  { id: 'valea-ialomitei', name: 'Valea Ialomiței', coords: { lat: 44.4175, lng: 26.0265 }, lines: ['M5'] },
  { id: 'romancierilor', name: 'Romancierilor', coords: { lat: 44.4218, lng: 26.0263 }, lines: ['M5'] },
  { id: 'parc-drumul-taberei', name: 'Parc Drumul Taberei', coords: { lat: 44.4237, lng: 26.0345 }, lines: ['M5'] },
  { id: 'favorit', name: 'Favorit', coords: { lat: 44.4270, lng: 26.0468 }, lines: ['M5'] },
  { id: 'orizont', name: 'Orizont', coords: { lat: 44.4292, lng: 26.0545 }, lines: ['M5'] },
  { id: 'academia-militara', name: 'Academia Militară', coords: { lat: 44.4316, lng: 26.0641 }, lines: ['M5'] },
];

const STATION_MAP = new Map<string, MetroStation>(
  BUCHAREST_METRO_STATIONS.map((s) => [s.id, s]),
);

const RAW_CONNECTIONS: Array<[string, string, MetroLineCode, number]> = [
  // M2
  ['pipera', 'aurel-vlaicu', 'M2', 2],
  ['aurel-vlaicu', 'aviatorilor', 'M2', 3],
  ['aviatorilor', 'victoriei', 'M2', 2],
  ['victoriei', 'romana', 'M2', 2],
  ['romana', 'universitate', 'M2', 2],
  ['universitate', 'unirii', 'M2', 2],
  ['unirii', 'tineretului', 'M2', 2],
  ['tineretului', 'eroii-revolutiei', 'M2', 2],
  ['eroii-revolutiei', 'berceni', 'M2', 7],

  // M1 Ring + East
  ['dristor', 'nicolae-grigorescu', 'M1', 3],
  ['nicolae-grigorescu', 'titan', 'M1', 3],
  ['titan', 'pantelimon', 'M1', 5],
  ['dristor', 'mihai-bravu', 'M1', 2],
  ['mihai-bravu', 'timpuri-noi', 'M1', 2],
  ['timpuri-noi', 'unirii', 'M1', 2],
  ['unirii', 'izvor', 'M1', 2],
  ['izvor', 'eroilor', 'M1', 2],
  ['eroilor', 'grozavesti', 'M1', 2],
  ['grozavesti', 'crangasi', 'M1', 3],
  ['crangasi', 'basarab', 'M1', 2],
  ['basarab', 'gara-de-nord', 'M1', 2],
  ['gara-de-nord', 'victoriei', 'M1', 2],
  ['victoriei', 'stefan-cel-mare', 'M1', 2],
  ['stefan-cel-mare', 'obor', 'M1', 3],
  ['obor', 'iancului', 'M1', 2],
  ['iancului', 'muncii', 'M1', 2],
  ['muncii', 'dristor', 'M1', 2],

  // M3 West-East
  ['preciziei', 'pacii', 'M3', 2],
  ['pacii', 'gorjului', 'M3', 2],
  ['gorjului', 'lujerului', 'M3', 2],
  ['lujerului', 'politehnica', 'M3', 3],
  ['politehnica', 'eroilor', 'M3', 3],
  ['eroilor', 'izvor', 'M3', 2],
  ['izvor', 'unirii', 'M3', 2],
  ['unirii', 'timpuri-noi', 'M3', 2],
  ['timpuri-noi', 'mihai-bravu', 'M3', 2],
  ['mihai-bravu', 'dristor', 'M3', 2],
  ['dristor', 'nicolae-grigorescu', 'M3', 3],

  // M4
  ['gara-de-nord', 'basarab', 'M4', 2],
  ['basarab', '1-mai', 'M4', 4],
  ['1-mai', 'straulesti', 'M4', 6],

  // M5
  ['raul-doamnei', 'valea-ialomitei', 'M5', 2],
  ['valea-ialomitei', 'romancierilor', 'M5', 2],
  ['romancierilor', 'parc-drumul-taberei', 'M5', 2],
  ['parc-drumul-taberei', 'favorit', 'M5', 2],
  ['favorit', 'orizont', 'M5', 2],
  ['orizont', 'academia-militara', 'M5', 2],
  ['academia-militara', 'eroilor', 'M5', 2],
];

const ADJACENCY = new Map<string, MetroEdge[]>();
for (const s of BUCHAREST_METRO_STATIONS) {
  ADJACENCY.set(s.id, []);
}
for (const [a, b, line, minutes] of RAW_CONNECTIONS) {
  ADJACENCY.get(a)?.push({ to: b, line, minutes });
  ADJACENCY.get(b)?.push({ to: a, line, minutes });
}

export interface MetroLineSegment {
  line: MetroLineCode;
  color: string;
  stations: MetroStation[];
  durationMinutes: number;
  polyline: LatLng[];
}

export interface MetroRouteResult {
  stations: MetroStation[];
  lines: MetroLineCode[];
  segments: MetroLineSegment[];
  totalMinutes: number;
  transfers: number;
  polyline: LatLng[];
  primaryColor: string;
}

export function getMetroStationById(id: string): MetroStation | undefined {
  return STATION_MAP.get(id);
}

export function findNearestMetroStations(
  point: LatLng,
  maxMeters = 900,
): Array<{ station: MetroStation; distanceMeters: number }> {
  return BUCHAREST_METRO_STATIONS.map((station) => ({
    station,
    distanceMeters: haversineMeters(point, station.coords),
  }))
    .filter((entry) => entry.distanceMeters <= maxMeters)
    .sort((a, b) => a.distanceMeters - b.distanceMeters);
}

/**
 * Finds the fastest Metrorex path between two stations using Dijkstra's algorithm,
 * adding a realistic 4-minute platform transfer penalty whenever switching lines.
 */
export function findMetroRoute(fromId: string, toId: string): MetroRouteResult | null {
  if (fromId === toId) return null;
  if (!STATION_MAP.has(fromId) || !STATION_MAP.has(toId)) return null;

  interface NodeState {
    stationId: string;
    line: MetroLineCode | null;
    cost: number;
    transfers: number;
    path: string[];
    linesUsed: MetroLineCode[];
    edgeLines: MetroLineCode[];
    edgeMinutes: number[];
  }

  const bestCost = new Map<string, number>();
  const queue: NodeState[] = [
    {
      stationId: fromId,
      line: null,
      cost: 0,
      transfers: 0,
      path: [fromId],
      linesUsed: [],
      edgeLines: [],
      edgeMinutes: [],
    },
  ];

  let winner: NodeState | null = null;

  while (queue.length > 0) {
    queue.sort((a, b) => a.cost - b.cost);
    const current = queue.shift()!;
    const key = `${current.stationId}:${current.line ?? 'START'}`;

    if (bestCost.has(key) && bestCost.get(key)! < current.cost) continue;

    if (current.stationId === toId) {
      winner = current;
      break;
    }

    const edges = ADJACENCY.get(current.stationId) ?? [];
    for (const edge of edges) {
      const isTransfer = current.line !== null && current.line !== edge.line;
      const transferPenalty = isTransfer ? 4 : 0;
      const nextCost = current.cost + edge.minutes + transferPenalty;
      const nextKey = `${edge.to}:${edge.line}`;

      if (!bestCost.has(nextKey) || nextCost < bestCost.get(nextKey)!) {
        bestCost.set(nextKey, nextCost);
        const nextLines =
          current.linesUsed[current.linesUsed.length - 1] === edge.line
            ? current.linesUsed
            : [...current.linesUsed, edge.line];
        queue.push({
          stationId: edge.to,
          line: edge.line,
          cost: nextCost,
          transfers: current.transfers + (isTransfer ? 1 : 0),
          path: [...current.path, edge.to],
          linesUsed: nextLines,
          edgeLines: [...current.edgeLines, edge.line],
          edgeMinutes: [...current.edgeMinutes, edge.minutes],
        });
      }
    }
  }

  if (!winner) return null;

  const stations = winner.path
    .map((id) => STATION_MAP.get(id))
    .filter((s): s is MetroStation => Boolean(s));

  const segments: MetroLineSegment[] = [];
  if (winner.edgeLines.length > 0 && stations.length === winner.edgeLines.length + 1) {
    let segStartEdge = 0;
    for (let i = 1; i <= winner.edgeLines.length; i++) {
      const isBoundary = i === winner.edgeLines.length || winner.edgeLines[i] !== winner.edgeLines[segStartEdge];
      if (!isBoundary) continue;

      const line = winner.edgeLines[segStartEdge];
      const segStations = stations.slice(segStartEdge, i + 1);
      const rideMinutes = winner.edgeMinutes
        .slice(segStartEdge, i)
        .reduce((sum, m) => sum + m, 0);
      const overhead = segments.length === 0 ? 3 : 4;

      segments.push({
        line,
        color: METRO_LINE_COLORS[line],
        stations: segStations,
        durationMinutes: rideMinutes + overhead,
        polyline: segStations.map((s) => s.coords),
      });
      segStartEdge = i;
    }
  }

  // Add 3 min average platform wait time
  const totalMinutes = winner.cost + 3;
  const primaryLine = winner.linesUsed[0] ?? 'M2';

  return {
    stations,
    lines: winner.linesUsed,
    segments,
    totalMinutes,
    transfers: winner.transfers,
    polyline: stations.map((s) => s.coords),
    primaryColor: METRO_LINE_COLORS[primaryLine],
  };
}
