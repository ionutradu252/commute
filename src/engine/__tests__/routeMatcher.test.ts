import { describe, expect, it } from 'vitest';
import { BUCHAREST_LANDMARKS, SEED_RIDES } from '../../data/seedBucharest';
import { findMetroRoute, findNearestMetroStations } from '../bucharestMetro';
import { interpolateAlongPolyline, projectPointOntoPolyline } from '../geo';
import { findCommuteItineraries } from '../routeMatcher';
import { LocalDemoRepository } from '../../services/repository';

describe('Geo & Polyline Engine', () => {
  it('projects points onto a polyline and enforces directional fraction', () => {
    const line = [
      { lat: 44.4342, lng: 26.0341 }, // Lujerului
      { lat: 44.4521, lng: 26.0861 }, // Piata Victoriei
    ];
    const nearStart = projectPointOntoPolyline({ lat: 44.435, lng: 26.036 }, line);
    const nearEnd = projectPointOntoPolyline({ lat: 44.451, lng: 26.084 }, line);

    expect(nearStart.fraction).toBeLessThan(0.2);
    expect(nearEnd.fraction).toBeGreaterThan(0.8);
    expect(nearStart.distanceMeters).toBeLessThan(250);
  });

  it('interpolates smoothly without exceeding polyline bounds', () => {
    const line = [
      { lat: 44.42, lng: 26.03 },
      { lat: 44.44, lng: 26.06 },
      { lat: 44.48, lng: 26.11 },
    ];
    const start = interpolateAlongPolyline(line, 0);
    const mid = interpolateAlongPolyline(line, 0.5);
    const end = interpolateAlongPolyline(line, 1);

    expect(start.position.lat).toBeCloseTo(44.42, 4);
    expect(end.position.lat).toBeCloseTo(44.48, 4);
    expect(mid.position.lat).toBeGreaterThan(44.43);
    expect(mid.position.lat).toBeLessThan(44.47);
  });
});

describe('Bucharest Metro Graph (Dijkstra)', () => {
  it('finds shortest path from Politehnica (M3) to Pipera (M2) with transfer at Unirii', () => {
    const res = findMetroRoute('politehnica', 'pipera');
    expect(res).not.toBeNull();
    expect(res!.stations[0].id).toBe('politehnica');
    expect(res!.stations[res!.stations.length - 1].id).toBe('pipera');
    expect(res!.lines).toContain('M2');
    expect(res!.transfers).toBeGreaterThanOrEqual(1);
    expect(res!.totalMinutes).toBeGreaterThan(15);
  });

  it('finds nearest Metro stations within walking distance', () => {
    const piperaHub = BUCHAREST_LANDMARKS[3].coords;
    const nearest = findNearestMetroStations(piperaHub, 500);
    expect(nearest.length).toBeGreaterThan(0);
    expect(nearest[0].station.id).toBe('pipera');
  });

  it('splits multi-line metro routes (M5 -> M1) into separate per-line segments at Eroilor', () => {
    const res = findMetroRoute('parc-drumul-taberei', 'dristor');
    expect(res).not.toBeNull();
    expect(res!.lines).toEqual(['M5', 'M1']);
    expect(res!.transfers).toBe(1);
    expect(res!.segments).toHaveLength(2);
    expect(res!.segments[0].line).toBe('M5');
    expect(res!.segments[0].stations.at(-1)?.name).toBe('Eroilor');
    expect(res!.segments[1].line).toBe('M1');
    expect(res!.segments[1].stations[0].name).toBe('Eroilor');
    const sumMinutes = res!.segments.reduce((s, seg) => s + seg.durationMinutes, 0);
    expect(sumMinutes).toBe(res!.totalMinutes);
  });
});

describe('Intermodal Route Matcher', () => {
  it('rejects reverse-direction drivers (dropoff before pickup)', () => {
    // Search Pipera -> Drumul Taberei; all seed rides run West/Center -> Pipera/Victoriei
    const pipera = BUCHAREST_LANDMARKS[3];
    const drTaberei = BUCHAREST_LANDMARKS[0];
    const results = findCommuteItineraries(SEED_RIDES, {
      origin: pipera.coords,
      originLabel: pipera.label,
      destination: drTaberei.coords,
      destinationLabel: drTaberei.label,
      desiredDeparture: '08:00',
      maxWalkMeters: 650,
      allowRelay: true,
      allowMetro: false,
    });
    const directMatches = results.filter((r) => r.kind === 'direct' || r.kind === 'relay');
    expect(directMatches).toHaveLength(0);
  });

  it('finds direct carpool when route covers origin -> destination', () => {
    const upb = BUCHAREST_LANDMARKS[2]; // UPB Politehnica
    const pipera = BUCHAREST_LANDMARKS[3]; // Pipera
    const results = findCommuteItineraries(SEED_RIDES, {
      origin: upb.coords,
      originLabel: upb.label,
      destination: pipera.coords,
      destinationLabel: pipera.label,
      desiredDeparture: '08:10',
      maxWalkMeters: 700,
      allowRelay: true,
      allowMetro: true,
    });
    expect(results.some((r) => r.kind === 'direct')).toBe(true);
  });

  it('combines 2 drivers (Relay) AND Carpool + Metro for Drumul Taberei -> Pipera', () => {
    const drTaberei = BUCHAREST_LANDMARKS[0];
    const pipera = BUCHAREST_LANDMARKS[3];

    const results = findCommuteItineraries(SEED_RIDES, {
      origin: drTaberei.coords,
      originLabel: drTaberei.label,
      destination: pipera.coords,
      destinationLabel: pipera.label,
      desiredDeparture: '08:00',
      maxWalkMeters: 700,
      allowRelay: true,
      allowMetro: true,
    });

    const relay = results.find((r) => r.kind === 'relay');
    const hybrid = results.find((r) => r.kind === 'hybrid');

    expect(relay).toBeDefined();
    expect(relay!.legs.filter((l) => l.type === 'carpool')).toHaveLength(2);

    expect(hybrid).toBeDefined();
    expect(hybrid!.legs.some((l) => l.type === 'metro')).toBe(true);

    const ioanaHybrid = results.find((r) => r.kind === 'hybrid' && r.id.includes('ioana'));
    expect(ioanaHybrid).toBeDefined();
    const metroLegs = ioanaHybrid!.legs.filter((l) => l.type === 'metro');
    expect(metroLegs).toHaveLength(2);
    expect(metroLegs[0].metroLines).toEqual(['M5']);
    expect(metroLegs[1].metroLines).toEqual(['M1']);
    expect(metroLegs[0].toLabel).toBe('Eroilor');
  });
});

describe('LocalDemoRepository Atomic Workflows', () => {
  it('supports multi-leg relay booking, driver acceptance, completion points, and QR voucher redemption', async () => {
    const repo = new LocalDemoRepository();
    const initial = await repo.resetDemoData();

    const drTaberei = BUCHAREST_LANDMARKS[0];
    const pipera = BUCHAREST_LANDMARKS[3];
    const itineraries = findCommuteItineraries(
      initial.rides,
      {
        origin: drTaberei.coords,
        originLabel: drTaberei.label,
        destination: pipera.coords,
        destinationLabel: pipera.label,
        desiredDeparture: '08:00',
        maxWalkMeters: 700,
        allowRelay: true,
        allowMetro: false,
      },
      initial.currentUserId,
    );

    const relayItinerary = itineraries.find((i) => i.kind === 'relay')!;
    expect(relayItinerary).toBeDefined();

    const { createdBookings } = await repo.bookItinerary(relayItinerary);
    expect(createdBookings).toHaveLength(2);
    expect(createdBookings[0].totalLegs).toBe(2);

    // Driver accepts first leg -> seat decrements atomically
    const firstBooking = createdBookings[0];
    const rideBefore = initial.rides.find((r) => r.id === firstBooking.rideId)!;
    const afterAccept = await repo.respondToBooking(firstBooking.id, true);
    const rideAfterAccept = afterAccept.rides.find((r) => r.id === firstBooking.rideId)!;
    expect(rideAfterAccept.availableSeats).toBe(rideBefore.availableSeats - 1);

    // Complete booking -> driver points and CO2 increase
    const driverBefore = afterAccept.users.find((u) => u.id === firstBooking.driverId);
    const afterComplete = await repo.completeBooking(firstBooking.id);
    if (driverBefore) {
      const driverAfter = afterComplete.users.find((u) => u.id === firstBooking.driverId)!;
      expect(driverAfter.points).toBe(driverBefore.points + firstBooking.pointsReward);
    }

    // Redeem a reward -> deducts points & produces CMT-* QR voucher
    const userBeforeRedeem = afterComplete.users.find((u) => u.id === afterComplete.currentUserId)!;
    const { state: afterRedeem, voucher } = await repo.redeemReward('rew-coffee');
    const userAfterRedeem = afterRedeem.users.find((u) => u.id === afterRedeem.currentUserId)!;
    expect(voucher.code).toMatch(/^CMT-/);
    expect(userAfterRedeem.points).toBe(userBeforeRedeem.points - 350);
  });
});
