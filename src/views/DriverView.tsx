import { useEffect, useRef, useState } from 'react';
import {
  Car,
  MessageSquare,
  Navigation,
  Plus,
  Trash2,
} from 'lucide-react';
import type { Booking, LatLng, Ride } from '../types/commute';
import type { AppStateSnapshot, CreateRideInput } from '../services/repository';
import { BUCHAREST_LANDMARKS } from '../data/seedBucharest';
import { calculateDriverPoints, formatMinutesToTime, parseTimeToMinutes } from '../engine/geo';
import { fetchRoadRoute } from '../engine/routingService';
import { CommuteMap } from '../components/CommuteMap';
import { PlaceAutocomplete } from '../components/PlaceAutocomplete';

interface DriverViewProps {
  appState: AppStateSnapshot;
  isDarkTheme: boolean;
  onCreateRide: (input: CreateRideInput) => Promise<void>;
  onCancelRide: (rideId: string) => Promise<void>;
  onRespondBooking: (bookingId: string, accept: boolean) => Promise<void>;
  onOpenChat: (booking: Booking) => void;
  onOpenLiveTrip: (booking: Booking) => void;
}

const WEEKDAYS = ['L', 'Ma', 'Mi', 'J', 'V', 'S', 'D'];

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

export function DriverView({
  appState,
  isDarkTheme,
  onCreateRide,
  onCancelRide,
  onRespondBooking,
  onOpenChat,
  onOpenLiveTrip,
}: DriverViewProps) {
  const [originText, setOriginText] = useState(BUCHAREST_LANDMARKS[1].label);
  const [originCoords, setOriginCoords] = useState<LatLng>(BUCHAREST_LANDMARKS[1].coords);
  const [destText, setDestText] = useState(BUCHAREST_LANDMARKS[3].label);
  const [destCoords, setDestCoords] = useState<LatLng>(BUCHAREST_LANDMARKS[3].coords);
  const [departureTime, setDepartureTime] = useState('08:00');
  const [arrivalTime, setArrivalTime] = useState('08:35');
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([0, 1, 2, 3, 4]);
  const [totalSeats, setTotalSeats] = useState(3);

  const [previewCoords, setPreviewCoords] = useState<LatLng[]>([]);
  const [previewStats, setPreviewStats] = useState<{ km: number; min: number } | null>(null);
  const [routeLoading, setRouteLoading] = useState(true);
  const [inspectedRideId, setInspectedRideId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);

  const departureTimeRef = useRef(departureTime);
  useEffect(() => {
    departureTimeRef.current = departureTime;
  }, [departureTime]);

  const myRides = appState.rides.filter(
    (r) => r.driverId === appState.currentUserId && r.status === 'active',
  );
  const inspectedRide = inspectedRideId
    ? myRides.find((r) => r.id === inspectedRideId) ?? null
    : null;
  const incomingBookings = appState.bookings.filter(
    (b) => b.driverId === appState.currentUserId,
  );
  const pendingCount = incomingBookings.filter((b) => b.status === 'pending').length;

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setRouteLoading(true);
      fetchRoadRoute(originCoords, destCoords)
        .then((road) => {
          if (cancelled) return;
          setPreviewCoords(road.coords);
          setPreviewStats({ km: road.distanceKm, min: road.durationMinutes });
          setArrivalTime(
            formatMinutesToTime(parseTimeToMinutes(departureTimeRef.current) + road.durationMinutes),
          );
        })
        .finally(() => {
          if (!cancelled) setRouteLoading(false);
        });
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [originCoords.lat, originCoords.lng, destCoords.lat, destCoords.lng, originCoords, destCoords]);

  const toggleDay = (dayIndex: number) => {
    setDaysOfWeek((prev) =>
      prev.includes(dayIndex) ? prev.filter((d) => d !== dayIndex) : [...prev, dayIndex].sort(),
    );
  };

  const handlePreviewRoute = async () => {
    setFormError(null);
    setInspectedRideId(null);
    setRouteLoading(true);
    try {
      const road = await fetchRoadRoute(originCoords, destCoords);
      setPreviewCoords(road.coords);
      setPreviewStats({ km: road.distanceKm, min: road.durationMinutes });
      setArrivalTime(
        formatMinutesToTime(parseTimeToMinutes(departureTime) + road.durationMinutes),
      );
    } finally {
      setRouteLoading(false);
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!originText.trim() || !destText.trim()) {
      setFormError('Completează adresa de plecare și destinația.');
      return;
    }
    if (parseTimeToMinutes(arrivalTime) <= parseTimeToMinutes(departureTime)) {
      setFormError('Ora sosirii trebuie să fie după ora plecării.');
      return;
    }

    setPublishing(true);
    try {
      const road =
        previewCoords.length >= 2
          ? {
              coords: previewCoords,
              distanceKm: previewStats?.km ?? 8,
              durationMinutes: previewStats?.min ?? 25,
            }
          : await fetchRoadRoute(originCoords, destCoords);

      await onCreateRide({
        originLabel: originText.trim(),
        originCoords,
        destinationLabel: destText.trim(),
        destinationCoords: destCoords,
        routeCoords: road.coords,
        departureTime,
        arrivalTime,
        daysOfWeek,
        totalSeats,
      });
      setPreviewCoords(road.coords);
      setPreviewStats({ km: road.distanceKm, min: road.durationMinutes });
      setInspectedRideId(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Eroare la publicare.');
    } finally {
      setPublishing(false);
    }
  };

  const formPreviewRide: Ride = {
    id: 'preview-driver-route',
    driverId: appState.currentUserId,
    driverName: 'Ruta ta nouă',
    driverAvatarUrl: '',
    driverRating: 5,
    driverReviewsCount: 0,
    carModel: '',
    licensePlate: '',
    driverBio: '',
    originLabel: originText,
    originCoords,
    destinationLabel: destText,
    destinationCoords: destCoords,
    routeCoords: previewCoords.length >= 2 ? previewCoords : [originCoords, destCoords],
    departureTime,
    arrivalTime,
    daysOfWeek,
    totalSeats,
    availableSeats: totalSeats,
    status: 'active',
    createdAt: '',
  };

  const mapPreviewRides: Ride[] = inspectedRide ? [inspectedRide] : [formPreviewRide];
  const mapOrigin = inspectedRide ? inspectedRide.originCoords : originCoords;
  const mapDestination = inspectedRide ? inspectedRide.destinationCoords : destCoords;
  const mapOriginLabel = inspectedRide ? inspectedRide.originLabel : originText;
  const mapDestinationLabel = inspectedRide ? inspectedRide.destinationLabel : destText;

  return (
    <div className="flex flex-col gap-6">
      {/* Page Hero Header (Figma Page 3 & Page 4) */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-[var(--ink)] lg:text-[34px]">
            Fă loc unui drum mai bun.
          </h1>
          <p className="mt-1 text-[14px] text-[var(--muted)]">
            Publică traseul tău obișnuit. Ajută un vecin. Câștigă puncte eco.
          </p>
        </div>
        <span className="rounded-full bg-[var(--brand-soft)] px-3 py-1 text-[12px] font-semibold text-[var(--brand-text)]">
          100% gratuit
        </span>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Column: Publish Form + Active Rides */}
        <div className="flex flex-col gap-4 lg:col-span-4">
          <section className="surface-card rounded-[20px] p-5">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="text-[16px] font-semibold text-[var(--ink)]">
                Publică o cursă (Gratis)
              </h2>
              <span className="rounded-full bg-[var(--brand-soft)] px-2.5 py-1 font-mono-tabular text-[11px] font-semibold text-[var(--brand-text)]">
                +{calculateDriverPoints(previewStats?.km ?? 8)} pct
              </span>
            </div>

            <form onSubmit={handlePublish} className="flex flex-col gap-3.5">
              <PlaceAutocomplete
                label="Punct plecare"
                placeholder="Ex. Militari / Lujerului"
                value={originText}
                onTextChange={setOriginText}
                onSelect={(place) => {
                  setOriginText(place.label);
                  setOriginCoords(place.coords);
                  setPreviewCoords([]);
                  setInspectedRideId(null);
                }}
                accentColor="teal"
              />

              <PlaceAutocomplete
                label="Destinație"
                placeholder="Ex. Pipera Business Hub"
                value={destText}
                onTextChange={setDestText}
                onSelect={(place) => {
                  setDestText(place.label);
                  setDestCoords(place.coords);
                  setPreviewCoords([]);
                  setInspectedRideId(null);
                }}
                accentColor="indigo"
              />

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="drv-dep"
                    className="mb-1.5 block text-xs font-medium text-[var(--muted)]"
                  >
                    Ora plecării
                  </label>
                  <input
                    id="drv-dep"
                    type="time"
                    required
                    value={departureTime}
                    onChange={(e) => {
                      const nextDep = e.target.value;
                      setDepartureTime(nextDep);
                      if (previewStats?.min) {
                        setArrivalTime(
                          formatMinutesToTime(parseTimeToMinutes(nextDep) + previewStats.min),
                        );
                      }
                    }}
                    className="w-full rounded-[12px] border border-[var(--border)] bg-[var(--card)] px-3 py-2 font-mono-tabular text-sm text-[var(--ink)] focus:border-[var(--relay)] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="drv-arr"
                    className="mb-1.5 block text-xs font-medium text-[var(--muted)]"
                  >
                    Sosire estimată
                  </label>
                  <input
                    id="drv-arr"
                    type="time"
                    required
                    value={arrivalTime}
                    onChange={(e) => setArrivalTime(e.target.value)}
                    className="w-full rounded-[12px] border border-[var(--border)] bg-[var(--card)] px-3 py-2 font-mono-tabular text-sm text-[var(--ink)] focus:border-[var(--relay)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <span className="mb-2 block text-xs font-medium text-[var(--muted)]">
                  Repetă în zilele
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {WEEKDAYS.map((day, idx) => {
                    const active = daysOfWeek.includes(idx);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleDay(idx)}
                        className={`h-9 w-9 rounded-full text-xs font-semibold transition ${
                          active
                            ? 'bg-[var(--brand-soft)] text-[var(--brand-text)]'
                            : 'bg-[var(--subtle)] text-[var(--muted)]'
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="mb-2 block text-xs font-medium text-[var(--muted)]">
                  Locuri disponibile
                </span>
                <div className="grid grid-cols-4 gap-2">
                  {[1, 2, 3, 4].map((seats) => (
                    <button
                      key={seats}
                      type="button"
                      onClick={() => setTotalSeats(seats)}
                      className={`rounded-[10px] py-2 text-xs font-semibold transition ${
                        totalSeats === seats
                          ? 'bg-[var(--ink-pill-bg)] text-[var(--ink-pill-text)]'
                          : 'bg-[var(--subtle)] text-[var(--muted)] hover:text-[var(--ink)]'
                      }`}
                    >
                      {seats} {seats === 1 ? 'loc' : 'locuri'}
                    </button>
                  ))}
                </div>
              </div>

              {formError && (
                <p className="rounded-xl bg-[var(--rose-soft)] px-3 py-2 text-xs font-medium text-[var(--rose-text)]">
                  {formError}
                </p>
              )}

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handlePreviewRoute}
                  className="rounded-[12px] bg-[var(--subtle)] py-2.5 text-[13px] font-semibold text-[var(--ink)] transition hover:bg-[var(--brand-soft)] hover:text-[var(--brand-text)]"
                >
                  Previzualizează
                </button>
                <button
                  type="submit"
                  disabled={publishing}
                  className="inline-flex items-center justify-center gap-1.5 rounded-[12px] bg-[var(--action)] py-2.5 text-[13px] font-semibold text-white transition hover:bg-[var(--action-hover)] disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                  {publishing ? 'Se publică...' : 'Publică Cursa'}
                </button>
              </div>
            </form>
          </section>

          <section className="surface-card rounded-[20px] p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[15px] font-semibold text-[var(--ink)]">Cursele mele active</h3>
              <span className="rounded-full bg-[var(--brand-soft)] px-2.5 py-0.5 font-mono-tabular text-[11px] font-semibold text-[var(--brand-text)]">
                {myRides.length} {myRides.length === 1 ? 'cursă' : 'curse'}
              </span>
            </div>

            {myRides.length === 0 ? (
              <p className="text-xs text-[var(--muted)]">
                Nu ai curse publicate pe acest cont. Publică o cursă sau comută pe Mihai / Elena din Profil.
              </p>
            ) : (
              <div className="flex flex-col gap-2.5">
                {myRides.map((ride) => {
                  const isInspected = inspectedRide?.id === ride.id;
                  return (
                    <div
                      key={ride.id}
                      onClick={() => setInspectedRideId(isInspected ? null : ride.id)}
                      className={`flex cursor-pointer items-center justify-between gap-2 rounded-[14px] p-3 transition ${
                        isInspected
                          ? 'border border-[var(--brand)] bg-[var(--brand-soft)]/40'
                          : 'border border-transparent bg-[var(--subtle)] hover:border-[var(--border)]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold text-[var(--ink)]">
                          {ride.originLabel.split('(')[0].trim()} →{' '}
                          {ride.destinationLabel.split('(')[0].trim()}
                        </p>
                        <p className="font-mono-tabular text-[11px] text-[var(--muted)]">
                          {ride.departureTime} · {ride.availableSeats}/{ride.totalSeats} locuri
                          {isInspected ? ' · Pe hartă' : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (inspectedRideId === ride.id) {
                            setInspectedRideId(null);
                          }
                          onCancelRide(ride.id);
                        }}
                        aria-label="Anulează cursa"
                        className="rounded-lg p-2 text-[var(--rose-text)] transition hover:bg-[var(--rose-soft)]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Map + Passenger Requests */}
        <div className="flex flex-col gap-4 lg:col-span-8">
          <CommuteMap
            previewRides={mapPreviewRides}
            origin={mapOrigin}
            destination={mapDestination}
            originLabel={mapOriginLabel}
            destinationLabel={mapDestinationLabel}
            isDarkTheme={isDarkTheme}
            heightClass="h-[320px] lg:h-[380px]"
            showLegend={false}
            floatingTopLeft={
              inspectedRide ? (
                <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--card)]/95 px-3.5 py-1.5 text-[11px] font-semibold text-[var(--ink)] shadow-sm backdrop-blur">
                  <span className="font-mono-tabular tracking-wide">
                    CURSĂ ACTIVĂ · {inspectedRide.originLabel.split('(')[0].trim()} →{' '}
                    {inspectedRide.destinationLabel.split('(')[0].trim()}
                  </span>
                  <button
                    type="button"
                    onClick={() => setInspectedRideId(null)}
                    className="rounded-full bg-[var(--brand-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--brand-text)] transition hover:bg-[var(--action)] hover:text-white"
                  >
                    Înapoi la cursă nouă
                  </button>
                </div>
              ) : (
                <div className="rounded-full border border-[var(--border)] bg-[var(--card)]/95 px-3.5 py-1.5 font-mono-tabular text-[11px] font-semibold tracking-wide text-[var(--ink)] shadow-sm backdrop-blur">
                  TRASEUL TĂU ·{' '}
                  {routeLoading
                    ? 'Se calculează ruta...'
                    : previewStats
                      ? `${previewStats.min} MIN · ${previewStats.km} KM`
                      : 'BUCUREȘTI'}
                </div>
              )
            }
          />

          <section className="surface-card rounded-[20px] p-5">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h3 className="text-[18px] font-semibold text-[var(--ink)]">
                Cereri de la pasageri
              </h3>
              {pendingCount > 0 && (
                <span className="rounded-full bg-[var(--metro-soft)] px-2.5 py-1 font-mono-tabular text-[11px] font-semibold text-[var(--metro-text)]">
                  {pendingCount} {pendingCount === 1 ? 'nouă' : 'noi'}
                </span>
              )}
            </div>

            {incomingBookings.length === 0 ? (
              <div className="rounded-[16px] bg-[var(--subtle)]/70 p-6 text-center">
                <Car className="mx-auto mb-2 h-6 w-6 text-[var(--muted)]" />
                <p className="text-sm font-semibold text-[var(--ink)]">
                  Nicio cerere primită încă pe acest cont
                </p>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  Sfat demo: Schimbă persona pe „Mihai Popescu” din Profil pentru a vedea o cerere în așteptare.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {incomingBookings.map((b) => (
                  <div
                    key={b.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-[var(--border)] bg-[var(--card)] p-3.5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--brand-soft)] text-xs font-semibold text-[var(--brand-text)]">
                        {getInitials(b.passengerName)}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-semibold text-[var(--ink)]">
                          {b.passengerName} ·{' '}
                          <span className="font-mono-tabular text-[12px] text-[var(--brand-text)]">
                            +{b.pointsReward} pct
                          </span>
                        </p>
                        <p className="truncate text-[12px] text-[var(--muted)]">
                          <span className="font-mono-tabular">{b.scheduledDeparture}</span> ·{' '}
                          {b.pickupLabel.split('(')[0].trim()} → {b.dropoffLabel.split('(')[0].trim()}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {b.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            onClick={() => onRespondBooking(b.id, false)}
                            className="rounded-[10px] bg-[var(--subtle)] px-3.5 py-2 text-[12px] font-semibold text-[var(--ink)] transition hover:bg-[var(--rose-soft)] hover:text-[var(--rose-text)]"
                          >
                            Respinge
                          </button>
                          <button
                            type="button"
                            onClick={() => onRespondBooking(b.id, true)}
                            className="rounded-[10px] bg-[var(--action)] px-4 py-2 text-[12px] font-semibold text-white transition hover:bg-[var(--action-hover)]"
                          >
                            Acceptă
                          </button>
                        </>
                      )}
                      {b.status === 'accepted' && (
                        <button
                          type="button"
                          onClick={() => onOpenLiveTrip(b)}
                          className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--action)] px-4 py-2 text-[12px] font-semibold text-white transition hover:bg-[var(--action-hover)]"
                        >
                          <Navigation className="h-3.5 w-3.5" /> Pornește Cursa Live
                        </button>
                      )}
                      {b.status === 'completed' && (
                        <span className="rounded-full bg-[var(--brand-soft)] px-3 py-1 font-mono-tabular text-[11px] font-semibold text-[var(--eco-text)]">
                          Finalizată (+{b.pointsReward} pct)
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenChat(b)}
                        className="inline-flex items-center gap-1 rounded-[10px] bg-[var(--subtle)] px-3 py-2 text-[12px] font-semibold text-[var(--brand-text)] hover:bg-[var(--brand-soft)]"
                      >
                        <MessageSquare className="h-3.5 w-3.5" /> Chat
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
