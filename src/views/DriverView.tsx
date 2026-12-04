import { useState } from 'react';
import {
  Calendar,
  Car,
  Check,
  MessageSquare,
  Navigation,
  PlusCircle,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { Booking, LatLng, Ride } from '../types/commute';
import type { AppStateSnapshot, CreateRideInput } from '../services/repository';
import { BUCHAREST_LANDMARKS } from '../data/seedBucharest';
import { calculateDriverPoints, parseTimeToMinutes } from '../engine/geo';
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
  const [formError, setFormError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);

  const myRides = appState.rides.filter(
    (r) => r.driverId === appState.currentUserId && r.status === 'active',
  );
  const incomingBookings = appState.bookings.filter(
    (b) => b.driverId === appState.currentUserId,
  );

  const toggleDay = (dayIndex: number) => {
    setDaysOfWeek((prev) =>
      prev.includes(dayIndex) ? prev.filter((d) => d !== dayIndex) : [...prev, dayIndex].sort(),
    );
  };

  const handlePreviewRoute = async () => {
    setFormError(null);
    const road = await fetchRoadRoute(originCoords, destCoords);
    setPreviewCoords(road.coords);
    setPreviewStats({ km: road.distanceKm, min: road.durationMinutes });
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
          ? { coords: previewCoords, distanceKm: previewStats?.km ?? 8, durationMinutes: previewStats?.min ?? 25 }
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
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Eroare la publicare.');
    } finally {
      setPublishing(false);
    }
  };

  const previewRideAsList: Ride[] =
    previewCoords.length >= 2
      ? [
          {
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
            routeCoords: previewCoords,
            departureTime,
            arrivalTime,
            daysOfWeek,
            totalSeats,
            availableSeats: totalSeats,
            status: 'active',
            createdAt: '',
          },
        ]
      : myRides;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left: Publish Ride Form + My Rides */}
      <div className="flex flex-col gap-4 lg:col-span-5">
        <section className="surface-card rounded-2xl p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Publică o cursă (Gratis)
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Primești puncte eco pentru fiecare pasager preluat pe traseul tău
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-teal-500/15 px-2.5 py-1 text-[11px] font-semibold text-teal-700 dark:text-teal-300">
              <Sparkles className="h-3 w-3" /> +{calculateDriverPoints(previewStats?.km ?? 8)} pct
            </span>
          </div>

          <form onSubmit={handlePublish} className="flex flex-col gap-3">
            <PlaceAutocomplete
              label="Punct plecare"
              placeholder="Ex. Militari / Lujerului"
              value={originText}
              onTextChange={setOriginText}
              onSelect={(place) => {
                setOriginText(place.label);
                setOriginCoords(place.coords);
                setPreviewCoords([]);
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
              }}
              accentColor="indigo"
            />

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="drv-dep"
                  className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Ora plecării
                </label>
                <input
                  id="drv-dep"
                  type="time"
                  required
                  value={departureTime}
                  onChange={(e) => setDepartureTime(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
                />
              </div>
              <div>
                <label
                  htmlFor="drv-arr"
                  className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Ora sosirii (aprox.)
                </label>
                <input
                  id="drv-arr"
                  type="time"
                  required
                  value={arrivalTime}
                  onChange={(e) => setArrivalTime(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
                />
              </div>
            </div>

            <div>
              <span className="mb-1.5 flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)]">
                <Calendar className="h-3.5 w-3.5" /> Zile recurente
              </span>
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAYS.map((day, idx) => {
                  const active = daysOfWeek.includes(idx);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleDay(idx)}
                      className={`h-8 w-9 rounded-lg text-xs font-semibold transition ${
                        active
                          ? 'bg-teal-600 text-white'
                          : 'border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                Locuri disponibile
              </span>
              <div className="flex gap-2">
                {[1, 2, 3, 4].map((seats) => (
                  <button
                    key={seats}
                    type="button"
                    onClick={() => setTotalSeats(seats)}
                    className={`flex-1 rounded-xl py-2 text-xs font-semibold transition ${
                      totalSeats === seats
                        ? 'bg-indigo-600 text-white'
                        : 'border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {seats} {seats === 1 ? 'loc' : 'locuri'}
                  </button>
                ))}
              </div>
            </div>

            {formError && (
              <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-300">
                {formError}
              </p>
            )}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={handlePreviewRoute}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-teal-500"
              >
                Previzualizează Ruta
              </button>
              <button
                type="submit"
                disabled={publishing}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-700 disabled:opacity-50"
              >
                <PlusCircle className="h-4 w-4" />
                {publishing ? 'Se publică...' : 'Publică Cursa'}
              </button>
            </div>
          </form>
        </section>

        {/* My Active Rides */}
        <section className="surface-card rounded-2xl p-4 shadow-sm">
          <h3 className="mb-3 text-sm font-bold text-[var(--text-primary)]">
            Cursele mele active ({myRides.length})
          </h3>
          {myRides.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">
              Nu ai curse publicate pe acest cont. Publică o cursă mai sus sau comută pe persona Mihai / Elena din Profil!
            </p>
          ) : (
            <div className="flex flex-col gap-2.5">
              {myRides.map((ride) => (
                <div
                  key={ride.id}
                  className="surface-subtle flex items-center justify-between gap-2 rounded-xl p-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      {ride.originLabel} → {ride.destinationLabel}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {ride.departureTime} – {ride.arrivalTime} • {ride.availableSeats}/{ride.totalSeats} locuri libere
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onCancelRide(ride.id)}
                    aria-label="Anulează cursa"
                    className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-2 text-rose-600 hover:bg-rose-500/20 dark:text-rose-300"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Right: Map + Incoming Passenger Requests */}
      <div className="flex flex-col gap-4 lg:col-span-7">
        <CommuteMap
          previewRides={previewRideAsList}
          origin={originCoords}
          destination={destCoords}
          isDarkTheme={isDarkTheme}
          heightClass="h-[340px] lg:h-[430px]"
        />

        <section className="surface-card rounded-2xl p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              Cereri de la pasageri ({incomingBookings.length})
            </h3>
            {previewStats && (
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Rută calculată: {previewStats.km} km (~{previewStats.min} min)
              </span>
            )}
          </div>

          {incomingBookings.length === 0 ? (
            <div className="surface-subtle rounded-xl p-5 text-center">
              <Car className="mx-auto mb-2 h-6 w-6 text-[var(--text-muted)]" />
              <p className="text-sm font-medium text-[var(--text-primary)]">
                Nicio cerere primită încă pe acest cont
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Sfat demo: Schimbă persona pe „Mihai Popescu” din Profil pentru a vedea o cerere în așteptare, sau rezervă o cursă ca Alex și apoi răspunde ca Șofer!
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {incomingBookings.map((b) => (
                <div key={b.id} className="surface-subtle rounded-xl p-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <img
                        src={b.passengerAvatarUrl}
                        alt={b.passengerName}
                        className="h-10 w-10 rounded-full border border-[var(--border-subtle)]"
                      />
                      <div>
                        <p className="text-sm font-semibold text-[var(--text-primary)]">
                          {b.passengerName}
                        </p>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {b.pickupLabel} → {b.dropoffLabel} ({b.scheduledDeparture})
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full bg-teal-500/15 px-2.5 py-0.5 text-xs font-semibold text-teal-700 dark:text-teal-300">
                      +{b.pointsReward} pct
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {b.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() => onRespondBooking(b.id, true)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <Check className="h-3.5 w-3.5" /> Acceptă
                        </button>
                        <button
                          type="button"
                          onClick={() => onRespondBooking(b.id, false)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-300"
                        >
                          <X className="h-3.5 w-3.5" /> Respinge
                        </button>
                      </>
                    )}
                    {b.status === 'accepted' && (
                      <button
                        type="button"
                        onClick={() => onOpenLiveTrip(b)}
                        className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
                      >
                        <Navigation className="h-3.5 w-3.5" /> Pornește Cursa Live
                      </button>
                    )}
                    {b.status === 'completed' && (
                      <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                        Finalizată (+{b.pointsReward} pct acordate)
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenChat(b)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)]"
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
  );
}
