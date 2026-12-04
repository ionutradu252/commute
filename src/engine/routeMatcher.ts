import type {
  CommuteItinerary,
  CommuteLeg,
  Ride,
  SearchParams,
} from '../types/commute';
import {
  BUCHAREST_METRO_STATIONS,
  findMetroRoute,
  findNearestMetroStations,
  type MetroRouteResult,
} from './bucharestMetro';
import {
  calculateCo2SavedKg,
  calculateDriverPoints,
  formatMinutesToTime,
  parseTimeToMinutes,
  polylineDistanceMeters,
  projectPointOntoPolyline,
  slicePolylineByFraction,
  walkingMinutes,
} from './geo';

const MIN_CARPOOL_FRACTION_SPAN = 0.08;
const MAX_TRANSFER_WALK_METERS = 550;

function estimateTimeAtFraction(ride: Ride, fraction: number): number {
  const start = parseTimeToMinutes(ride.departureTime);
  const end = parseTimeToMinutes(ride.arrivalTime);
  const duration = Math.max(10, end >= start ? end - start : 30);
  return start + duration * fraction;
}

function isDepartureCompatible(
  actualDepartureMin: number,
  desiredDepartureMin: number,
  maxOffsetMin = 75,
): boolean {
  return Math.abs(actualDepartureMin - desiredDepartureMin) <= maxOffsetMin;
}

function buildWalkLeg(
  id: string,
  fromLabel: string,
  toLabel: string,
  fromCoords: { lat: number; lng: number },
  toCoords: { lat: number; lng: number },
  distanceMeters: number,
): CommuteLeg {
  return {
    id,
    type: 'walk',
    label: `Mers pe jos (${Math.round(distanceMeters)} m)`,
    fromLabel,
    toLabel,
    fromCoords,
    toCoords,
    durationMinutes: walkingMinutes(distanceMeters),
    distanceMeters: Math.round(distanceMeters),
    polyline: [fromCoords, toCoords],
    color: '#10B981',
  };
}

function buildMetroLegs(idPrefix: string, metro: MetroRouteResult): CommuteLeg[] {
  return metro.segments.map((seg, idx) => {
    const stationsCount = seg.stations.length - 1;
    return {
      id: `${idPrefix}-${seg.line}-${idx}`,
      type: 'metro',
      label: `Metrou ${seg.line} (${stationsCount} ${stationsCount === 1 ? 'stație' : 'stații'})`,
      fromLabel: seg.stations[0].name,
      toLabel: seg.stations[seg.stations.length - 1].name,
      fromCoords: seg.stations[0].coords,
      toCoords: seg.stations[seg.stations.length - 1].coords,
      durationMinutes: seg.durationMinutes,
      distanceMeters: Math.round(polylineDistanceMeters(seg.polyline)),
      polyline: seg.polyline,
      color: seg.color,
      metroLines: [seg.line],
      metroStations: seg.stations.map((s) => s.name),
      transfers: idx > 0 ? 1 : 0,
    };
  });
}

function buildCarpoolLeg(
  id: string,
  ride: Ride,
  fromLabel: string,
  toLabel: string,
  pickupFrac: number,
  dropoffFrac: number,
  pickupCoords: { lat: number; lng: number },
  dropoffCoords: { lat: number; lng: number },
  color = '#0D9488',
): CommuteLeg {
  const slice = slicePolylineByFraction(ride.routeCoords, pickupFrac, dropoffFrac);
  const distM = polylineDistanceMeters(slice);
  const depMin = estimateTimeAtFraction(ride, pickupFrac);
  const arrMin = estimateTimeAtFraction(ride, dropoffFrac);
  const durationMinutes = Math.max(4, Math.round(arrMin - depMin));
  const sharedKm = Number((distM / 1000).toFixed(1));

  return {
    id,
    type: 'carpool',
    label: `Carpool cu ${ride.driverName}`,
    fromLabel,
    toLabel,
    fromCoords: pickupCoords,
    toCoords: dropoffCoords,
    durationMinutes,
    distanceMeters: Math.round(distM),
    polyline: slice,
    color,
    ride,
    pickupFraction: pickupFrac,
    dropoffFraction: dropoffFrac,
    departureTime: formatMinutesToTime(depMin),
    arrivalTime: formatMinutesToTime(arrMin),
    pointsReward: calculateDriverPoints(sharedKm),
  };
}

function computeScore(
  totalMinutes: number,
  totalWalkMeters: number,
  avgDriverRating: number,
  legPenalty: number,
  timeDeltaMin: number,
): number {
  const raw =
    96 -
    totalMinutes * 0.45 -
    (totalWalkMeters / 100) * 1.4 -
    timeDeltaMin * 0.25 -
    legPenalty +
    (avgDriverRating - 4.5) * 8;
  return Math.max(42, Math.min(99, Math.round(raw)));
}

/**
 * Intermodal Commute Matcher:
 * 1) Direct Carpool (1 driver, strict pickupFraction < dropoffFraction)
 * 2) 2-Driver Carpool Relay (Driver A -> short transfer walk <= 550m -> Driver B)
 * 3) Carpool + Bucharest Metro Hybrid (Carpool -> Metro or Metro -> Carpool)
 */
export function findCommuteItineraries(
  rides: Ride[],
  params: SearchParams,
  excludeDriverId?: string,
): CommuteItinerary[] {
  const activeRides = rides.filter(
    (r) =>
      r.status === 'active' &&
      r.availableSeats >= 1 &&
      r.routeCoords.length >= 2 &&
      (!excludeDriverId || r.driverId !== excludeDriverId),
  );

  const desiredMin = parseTimeToMinutes(params.desiredDeparture);
  const results: CommuteItinerary[] = [];

  // Precompute projections of origin & destination onto all active rides
  const projections = activeRides.map((ride) => ({
    ride,
    originProj: projectPointOntoPolyline(params.origin, ride.routeCoords),
    destProj: projectPointOntoPolyline(params.destination, ride.routeCoords),
  }));

  // -------------------------------------------------------------------------
  // 1. DIRECT CARPOOL MATCHES
  // -------------------------------------------------------------------------
  for (const { ride, originProj, destProj } of projections) {
    if (originProj.distanceMeters > params.maxWalkMeters) continue;
    if (destProj.distanceMeters > params.maxWalkMeters) continue;
    if (originProj.fraction + MIN_CARPOOL_FRACTION_SPAN >= destProj.fraction) continue;

    const depMin = estimateTimeAtFraction(ride, originProj.fraction);
    if (!isDepartureCompatible(depMin, desiredMin)) continue;

    const legs: CommuteLeg[] = [];
    if (originProj.distanceMeters > 60) {
      legs.push(
        buildWalkLeg(
          `walk-orig-${ride.id}`,
          params.originLabel,
          `Îmbarcare ${ride.driverName}`,
          params.origin,
          originProj.closestPoint,
          originProj.distanceMeters,
        ),
      );
    }

    const carLeg = buildCarpoolLeg(
      `car-${ride.id}`,
      ride,
      `Îmbarcare pe ruta ${ride.originLabel}`,
      `Coborâre spre ${params.destinationLabel}`,
      originProj.fraction,
      destProj.fraction,
      originProj.closestPoint,
      destProj.closestPoint,
    );
    legs.push(carLeg);

    if (destProj.distanceMeters > 60) {
      legs.push(
        buildWalkLeg(
          `walk-dest-${ride.id}`,
          'Punct coborâre',
          params.destinationLabel,
          destProj.closestPoint,
          params.destination,
          destProj.distanceMeters,
        ),
      );
    }

    const walkMin = legs.filter((l) => l.type === 'walk').reduce((s, l) => s + l.durationMinutes, 0);
    const totalMin = legs.reduce((s, l) => s + l.durationMinutes, 0);
    const sharedKm = Number((carLeg.distanceMeters / 1000).toFixed(1));
    const walkDist = originProj.distanceMeters + destProj.distanceMeters;
    const startClock = depMin - (originProj.distanceMeters > 60 ? walkingMinutes(originProj.distanceMeters) : 0);

    results.push({
      id: `direct-${ride.id}`,
      kind: 'direct',
      title: `Cursă directă cu ${ride.driverName}`,
      subtitle: `${ride.carModel} • ${ride.availableSeats} locuri libere`,
      legs,
      totalMinutes: totalMin,
      totalWalkMinutes: walkMin,
      totalDriveMinutes: carLeg.durationMinutes,
      totalMetroMinutes: 0,
      totalSharedKm: sharedKm,
      totalCo2SavedKg: calculateCo2SavedKg(sharedKm),
      totalPointsForDrivers: carLeg.pointsReward ?? 0,
      matchScore: computeScore(totalMin, walkDist, ride.driverRating, 0, Math.abs(depMin - desiredMin)),
      departureTime: formatMinutesToTime(startClock),
      arrivalTime: formatMinutesToTime(startClock + totalMin),
    });
  }

  // -------------------------------------------------------------------------
  // 2. 2-DRIVER CARPOOL RELAY MATCHES (Driver A -> Short Walk -> Driver B)
  // -------------------------------------------------------------------------
  if (params.allowRelay) {
    const startCandidates = projections.filter(
      (p) => p.originProj.distanceMeters <= params.maxWalkMeters && p.originProj.fraction < 0.85,
    );
    const endCandidates = projections.filter(
      (p) => p.destProj.distanceMeters <= params.maxWalkMeters && p.destProj.fraction > 0.15,
    );

    for (const a of startCandidates) {
      const pickupAMin = estimateTimeAtFraction(a.ride, a.originProj.fraction);
      if (!isDepartureCompatible(pickupAMin, desiredMin)) continue;

      for (const b of endCandidates) {
        if (a.ride.id === b.ride.id || a.ride.driverId === b.ride.driverId) continue;

        // Sample points along rideA after pickup and project onto rideB before dropoff
        let bestTransfer: {
          fracA: number;
          fracB: number;
          ptA: { lat: number; lng: number };
          ptB: { lat: number; lng: number };
          walkM: number;
          waitMin: number;
        } | null = null;

        for (let idx = 1; idx < a.ride.routeCoords.length; idx++) {
          const ptA = a.ride.routeCoords[idx];
          const projOnA = projectPointOntoPolyline(ptA, a.ride.routeCoords);
          if (projOnA.fraction <= a.originProj.fraction + MIN_CARPOOL_FRACTION_SPAN) continue;

          const projOnB = projectPointOntoPolyline(ptA, b.ride.routeCoords);
          if (projOnB.distanceMeters > MAX_TRANSFER_WALK_METERS) continue;
          if (projOnB.fraction + MIN_CARPOOL_FRACTION_SPAN >= b.destProj.fraction) continue;

          const arrivalTransferA = estimateTimeAtFraction(a.ride, projOnA.fraction);
          const walkTransferMin = projOnB.distanceMeters > 40 ? walkingMinutes(projOnB.distanceMeters) : 0;
          const departureTransferB = estimateTimeAtFraction(b.ride, projOnB.fraction);
          const waitMin = departureTransferB - (arrivalTransferA + walkTransferMin);

          if (waitMin < 0 || waitMin > 25) continue;

          if (
            !bestTransfer ||
            projOnB.distanceMeters + waitMin * 25 < bestTransfer.walkM + bestTransfer.waitMin * 25
          ) {
            bestTransfer = {
              fracA: projOnA.fraction,
              fracB: projOnB.fraction,
              ptA,
              ptB: projOnB.closestPoint,
              walkM: projOnB.distanceMeters,
              waitMin,
            };
          }
        }

        if (!bestTransfer) continue;

        const legs: CommuteLeg[] = [];
        if (a.originProj.distanceMeters > 60) {
          legs.push(
            buildWalkLeg(
              `relay-walk-start-${a.ride.id}-${b.ride.id}`,
              params.originLabel,
              `Preluare ${a.ride.driverName}`,
              params.origin,
              a.originProj.closestPoint,
              a.originProj.distanceMeters,
            ),
          );
        }

        const legA = buildCarpoolLeg(
          `relay-car-a-${a.ride.id}-${b.ride.id}`,
          a.ride,
          'Punct îmbarcare',
          'Punct transfer șoferi',
          a.originProj.fraction,
          bestTransfer.fracA,
          a.originProj.closestPoint,
          bestTransfer.ptA,
          '#0D9488',
        );
        legs.push(legA);

        if (bestTransfer.walkM > 40) {
          legs.push(
            buildWalkLeg(
              `relay-walk-xfer-${a.ride.id}-${b.ride.id}`,
              `Coborâre ${a.ride.driverName}`,
              `Îmbarcare ${b.ride.driverName}`,
              bestTransfer.ptA,
              bestTransfer.ptB,
              bestTransfer.walkM,
            ),
          );
        }

        const legB = buildCarpoolLeg(
          `relay-car-b-${a.ride.id}-${b.ride.id}`,
          b.ride,
          'Punct transfer șoferi',
          params.destinationLabel,
          bestTransfer.fracB,
          b.destProj.fraction,
          bestTransfer.ptB,
          b.destProj.closestPoint,
          '#4F46E5',
        );
        legs.push(legB);

        if (b.destProj.distanceMeters > 60) {
          legs.push(
            buildWalkLeg(
              `relay-walk-end-${a.ride.id}-${b.ride.id}`,
              'Coborâre finală',
              params.destinationLabel,
              b.destProj.closestPoint,
              params.destination,
              b.destProj.distanceMeters,
            ),
          );
        }

        const walkMin = legs.filter((l) => l.type === 'walk').reduce((s, l) => s + l.durationMinutes, 0);
        const driveMin = legA.durationMinutes + legB.durationMinutes;
        const totalMin = walkMin + driveMin + Math.round(bestTransfer.waitMin);
        const sharedKm = Number(((legA.distanceMeters + legB.distanceMeters) / 1000).toFixed(1));
        const walkDist = a.originProj.distanceMeters + bestTransfer.walkM + b.destProj.distanceMeters;
        const startClock =
          pickupAMin - (a.originProj.distanceMeters > 60 ? walkingMinutes(a.originProj.distanceMeters) : 0);

        results.push({
          id: `relay-${a.ride.id}-${b.ride.id}`,
          kind: 'relay',
          title: `Combinat 2 șoferi: ${a.ride.driverName.split(' ')[0]} → ${b.ride.driverName.split(' ')[0]}`,
          subtitle: `Transfer (${Math.round(bestTransfer.walkM)} m, așteptare ${Math.round(bestTransfer.waitMin)} min)`,
          legs,
          totalMinutes: totalMin,
          totalWalkMinutes: walkMin,
          totalDriveMinutes: driveMin,
          totalMetroMinutes: 0,
          totalSharedKm: sharedKm,
          totalCo2SavedKg: calculateCo2SavedKg(sharedKm),
          totalPointsForDrivers: (legA.pointsReward ?? 0) + (legB.pointsReward ?? 0),
          matchScore: computeScore(
            totalMin,
            walkDist,
            (a.ride.driverRating + b.ride.driverRating) / 2,
            6,
            Math.abs(pickupAMin - desiredMin),
          ),
          departureTime: formatMinutesToTime(startClock),
          arrivalTime: formatMinutesToTime(startClock + totalMin),
          transferLabel: `Schimb între ${a.ride.driverName.split(' ')[0]} și ${b.ride.driverName.split(' ')[0]}`,
        });
      }
    }
  }

  // -------------------------------------------------------------------------
  // 3. CARPOOL + BUCHAREST METRO HYBRID MATCHES
  // -------------------------------------------------------------------------
  if (params.allowMetro) {
    const destStations = findNearestMetroStations(params.destination, params.maxWalkMeters);
    const origStations = findNearestMetroStations(params.origin, params.maxWalkMeters);

    // Pattern A: Carpool -> Metro
    if (destStations.length > 0) {
      const targetMetro = destStations[0];
      for (const { ride, originProj } of projections) {
        if (originProj.distanceMeters > params.maxWalkMeters) continue;
        if (originProj.fraction >= 0.8) continue;

        const depMin = estimateTimeAtFraction(ride, originProj.fraction);
        if (!isDepartureCompatible(depMin, desiredMin)) continue;

        // Find best Metro hub along ride AFTER pickup
        let bestHub: {
          stationId: string;
          stationName: string;
          stationCoords: { lat: number; lng: number };
          rideDropFrac: number;
          rideDropPt: { lat: number; lng: number };
          walkToMetroM: number;
          metro: NonNullable<ReturnType<typeof findMetroRoute>>;
        } | null = null;

        for (const st of BUCHAREST_METRO_STATIONS) {
          if (st.id === targetMetro.station.id) continue;
          const proj = projectPointOntoPolyline(st.coords, ride.routeCoords);
          if (proj.distanceMeters > MAX_TRANSFER_WALK_METERS) continue;
          if (proj.fraction <= originProj.fraction + MIN_CARPOOL_FRACTION_SPAN) continue;

          const metro = findMetroRoute(st.id, targetMetro.station.id);
          if (!metro) continue;

          if (!bestHub || metro.totalMinutes + proj.distanceMeters / 80 < bestHub.metro.totalMinutes + bestHub.walkToMetroM / 80) {
            bestHub = {
              stationId: st.id,
              stationName: st.name,
              stationCoords: st.coords,
              rideDropFrac: proj.fraction,
              rideDropPt: proj.closestPoint,
              walkToMetroM: proj.distanceMeters,
              metro,
            };
          }
        }

        if (!bestHub) continue;

        const legs: CommuteLeg[] = [];
        if (originProj.distanceMeters > 60) {
          legs.push(
            buildWalkLeg(
              `hyb-a-w1-${ride.id}`,
              params.originLabel,
              `Îmbarcare ${ride.driverName}`,
              params.origin,
              originProj.closestPoint,
              originProj.distanceMeters,
            ),
          );
        }

        const carLeg = buildCarpoolLeg(
          `hyb-a-car-${ride.id}`,
          ride,
          'Preluare',
          `Metrou ${bestHub.stationName}`,
          originProj.fraction,
          bestHub.rideDropFrac,
          originProj.closestPoint,
          bestHub.rideDropPt,
        );
        legs.push(carLeg);

        if (bestHub.walkToMetroM > 60) {
          legs.push(
            buildWalkLeg(
              `hyb-a-w2-${ride.id}`,
              'Coborâre mașină',
              `Stația ${bestHub.stationName}`,
              bestHub.rideDropPt,
              bestHub.stationCoords,
              bestHub.walkToMetroM,
            ),
          );
        }

        const metroDistM = polylineDistanceMeters(bestHub.metro.polyline);
        legs.push(...buildMetroLegs(`hyb-a-metro-${ride.id}`, bestHub.metro));

        if (targetMetro.distanceMeters > 60) {
          legs.push(
            buildWalkLeg(
              `hyb-a-w3-${ride.id}`,
              `Stația ${targetMetro.station.name}`,
              params.destinationLabel,
              targetMetro.station.coords,
              params.destination,
              targetMetro.distanceMeters,
            ),
          );
        }

        const walkMin = legs.filter((l) => l.type === 'walk').reduce((s, l) => s + l.durationMinutes, 0);
        const totalMin = legs.reduce((s, l) => s + l.durationMinutes, 0);
        const sharedKm = Number((carLeg.distanceMeters / 1000).toFixed(1));
        const walkDist = originProj.distanceMeters + bestHub.walkToMetroM + targetMetro.distanceMeters;
        const startClock = depMin - (originProj.distanceMeters > 60 ? walkingMinutes(originProj.distanceMeters) : 0);
        const metroTransferNames = bestHub.metro.segments
          .slice(0, -1)
          .map((s) => s.stations[s.stations.length - 1].name)
          .join(', ');

        results.push({
          id: `hybrid-car-metro-${ride.id}-${bestHub.stationId}`,
          kind: 'hybrid',
          title: `Carpool (${ride.driverName.split(' ')[0]}) + Metrou ${bestHub.metro.lines.join('/')}`,
          subtitle: `Transfer la ${bestHub.stationName} → ${targetMetro.station.name}${
            metroTransferNames ? ` (schimb ${bestHub.metro.lines.join('→')} la ${metroTransferNames})` : ''
          }`,
          legs,
          totalMinutes: totalMin,
          totalWalkMinutes: walkMin,
          totalDriveMinutes: carLeg.durationMinutes,
          totalMetroMinutes: bestHub.metro.totalMinutes,
          totalSharedKm: sharedKm,
          totalCo2SavedKg: calculateCo2SavedKg(sharedKm + metroDistM / 1000),
          totalPointsForDrivers: carLeg.pointsReward ?? 0,
          matchScore: computeScore(totalMin, walkDist, ride.driverRating, 4, Math.abs(depMin - desiredMin)),
          departureTime: formatMinutesToTime(startClock),
          arrivalTime: formatMinutesToTime(startClock + totalMin),
          transferLabel: `Hub Metrou ${bestHub.stationName}`,
        });
      }
    }

    // Pattern B: Metro -> Carpool
    if (origStations.length > 0) {
      const startMetro = origStations[0];
      for (const { ride, destProj } of projections) {
        if (destProj.distanceMeters > params.maxWalkMeters) continue;
        if (destProj.fraction <= 0.2) continue;

        let bestHub: {
          stationId: string;
          stationName: string;
          stationCoords: { lat: number; lng: number };
          ridePickFrac: number;
          ridePickPt: { lat: number; lng: number };
          walkFromMetroM: number;
          metro: NonNullable<ReturnType<typeof findMetroRoute>>;
        } | null = null;

        for (const st of BUCHAREST_METRO_STATIONS) {
          if (st.id === startMetro.station.id) continue;
          const proj = projectPointOntoPolyline(st.coords, ride.routeCoords);
          if (proj.distanceMeters > MAX_TRANSFER_WALK_METERS) continue;
          if (proj.fraction + MIN_CARPOOL_FRACTION_SPAN >= destProj.fraction) continue;

          const pickupClock = estimateTimeAtFraction(ride, proj.fraction);
          const metro = findMetroRoute(startMetro.station.id, st.id);
          if (!metro) continue;

          const earliestArrivalAtHub =
            desiredMin + walkingMinutes(startMetro.distanceMeters) + metro.totalMinutes + walkingMinutes(proj.distanceMeters);
          if (pickupClock < earliestArrivalAtHub - 10 || pickupClock > earliestArrivalAtHub + 45) continue;

          if (!bestHub || metro.totalMinutes < bestHub.metro.totalMinutes) {
            bestHub = {
              stationId: st.id,
              stationName: st.name,
              stationCoords: st.coords,
              ridePickFrac: proj.fraction,
              ridePickPt: proj.closestPoint,
              walkFromMetroM: proj.distanceMeters,
              metro,
            };
          }
        }

        if (!bestHub) continue;

        const legs: CommuteLeg[] = [];
        if (startMetro.distanceMeters > 60) {
          legs.push(
            buildWalkLeg(
              `hyb-b-w1-${ride.id}`,
              params.originLabel,
              `Stația ${startMetro.station.name}`,
              params.origin,
              startMetro.station.coords,
              startMetro.distanceMeters,
            ),
          );
        }

        const metroDistM = polylineDistanceMeters(bestHub.metro.polyline);
        legs.push(...buildMetroLegs(`hyb-b-metro-${ride.id}`, bestHub.metro));

        if (bestHub.walkFromMetroM > 60) {
          legs.push(
            buildWalkLeg(
              `hyb-b-w2-${ride.id}`,
              `Stația ${bestHub.stationName}`,
              `Îmbarcare ${ride.driverName}`,
              bestHub.stationCoords,
              bestHub.ridePickPt,
              bestHub.walkFromMetroM,
            ),
          );
        }

        const carLeg = buildCarpoolLeg(
          `hyb-b-car-${ride.id}`,
          ride,
          `Metrou ${bestHub.stationName}`,
          params.destinationLabel,
          bestHub.ridePickFrac,
          destProj.fraction,
          bestHub.ridePickPt,
          destProj.closestPoint,
          '#4F46E5',
        );
        legs.push(carLeg);

        if (destProj.distanceMeters > 60) {
          legs.push(
            buildWalkLeg(
              `hyb-b-w3-${ride.id}`,
              'Coborâre mașină',
              params.destinationLabel,
              destProj.closestPoint,
              params.destination,
              destProj.distanceMeters,
            ),
          );
        }

        const walkMin = legs.filter((l) => l.type === 'walk').reduce((s, l) => s + l.durationMinutes, 0);
        const totalMin = legs.reduce((s, l) => s + l.durationMinutes, 0);
        const sharedKm = Number((carLeg.distanceMeters / 1000).toFixed(1));
        const walkDist = startMetro.distanceMeters + bestHub.walkFromMetroM + destProj.distanceMeters;
        const pickupClock = estimateTimeAtFraction(ride, bestHub.ridePickFrac);
        const startClock = pickupClock - bestHub.metro.totalMinutes - walkingMinutes(startMetro.distanceMeters);
        const metroTransferNames = bestHub.metro.segments
          .slice(0, -1)
          .map((s) => s.stations[s.stations.length - 1].name)
          .join(', ');

        results.push({
          id: `hybrid-metro-car-${ride.id}-${bestHub.stationId}`,
          kind: 'hybrid',
          title: `Metrou ${bestHub.metro.lines.join('/')} + Carpool (${ride.driverName.split(' ')[0]})`,
          subtitle: `${startMetro.station.name} → ${bestHub.stationName}${
            metroTransferNames ? ` (schimb ${bestHub.metro.lines.join('→')} la ${metroTransferNames})` : ''
          }, apoi cu mașina`,
          legs,
          totalMinutes: totalMin,
          totalWalkMinutes: walkMin,
          totalDriveMinutes: carLeg.durationMinutes,
          totalMetroMinutes: bestHub.metro.totalMinutes,
          totalSharedKm: sharedKm,
          totalCo2SavedKg: calculateCo2SavedKg(sharedKm + metroDistM / 1000),
          totalPointsForDrivers: carLeg.pointsReward ?? 0,
          matchScore: computeScore(totalMin, walkDist, ride.driverRating, 5, Math.abs(startClock - desiredMin)),
          departureTime: formatMinutesToTime(startClock),
          arrivalTime: formatMinutesToTime(startClock + totalMin),
          transferLabel: `Preluare de la Metrou ${bestHub.stationName}`,
        });
      }
    }
  }

  // Deduplicate by id and sort best match first (direct bonus + higher score)
  const unique = new Map<string, CommuteItinerary>();
  for (const it of results) {
    if (!unique.has(it.id)) {
      unique.set(it.id, it);
    }
  }

  return Array.from(unique.values()).sort((a, b) => b.matchScore - a.matchScore);
}
