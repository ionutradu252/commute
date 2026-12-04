import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Car,
  CheckCircle2,
  Clock,
  Footprints,
  Leaf,
  MessageSquare,
  Navigation,
  Search,
  Sparkles,
  Star,
  TrainFront,
  Users,
} from 'lucide-react';
import type {
  Booking,
  CommuteItinerary,
  LatLng,
  PlaceOption,
} from '../types/commute';
import type { AppStateSnapshot } from '../services/repository';
import { BUCHAREST_LANDMARKS } from '../data/seedBucharest';
import { findCommuteItineraries } from '../engine/routeMatcher';
import { CommuteMap } from '../components/CommuteMap';
import { PlaceAutocomplete } from '../components/PlaceAutocomplete';

interface PassengerViewProps {
  appState: AppStateSnapshot;
  isDarkTheme: boolean;
  onBookItinerary: (itinerary: CommuteItinerary) => Promise<void>;
  onOpenChat: (booking: Booking) => void;
  onOpenLiveTrip: (booking: Booking) => void;
  onOpenReview: (booking: Booking) => void;
}

const PRESET_ROUTES: Array<{
  label: string;
  origin: PlaceOption;
  destination: PlaceOption;
}> = [
  {
    label: 'Drumul Taberei → Pipera',
    origin: BUCHAREST_LANDMARKS[0],
    destination: BUCHAREST_LANDMARKS[3],
  },
  {
    label: 'Militari → Pipera',
    origin: BUCHAREST_LANDMARKS[1],
    destination: BUCHAREST_LANDMARKS[3],
  },
  {
    label: 'UPB Politehnica → Pipera',
    origin: BUCHAREST_LANDMARKS[2],
    destination: BUCHAREST_LANDMARKS[3],
  },
  {
    label: 'Titan → Pipera',
    origin: BUCHAREST_LANDMARKS[6],
    destination: BUCHAREST_LANDMARKS[3],
  },
];

export function PassengerView({
  appState,
  isDarkTheme,
  onBookItinerary,
  onOpenChat,
  onOpenLiveTrip,
  onOpenReview,
}: PassengerViewProps) {
  const [originText, setOriginText] = useState(BUCHAREST_LANDMARKS[0].label);
  const [originCoords, setOriginCoords] = useState<LatLng>(BUCHAREST_LANDMARKS[0].coords);
  const [destText, setDestText] = useState(BUCHAREST_LANDMARKS[3].label);
  const [destCoords, setDestCoords] = useState<LatLng>(BUCHAREST_LANDMARKS[3].coords);

  const [desiredDeparture, setDesiredDeparture] = useState('08:00');
  const [maxWalkMeters, setMaxWalkMeters] = useState(650);
  const [allowRelay, setAllowRelay] = useState(true);
  const [allowMetro, setAllowMetro] = useState(true);
  const [modeFilter, setModeFilter] = useState<'all' | 'direct' | 'relay' | 'hybrid'>('all');
  const [sortBy, setSortBy] = useState<'score' | 'time' | 'eco'>('score');
  const [selectedItineraryId, setSelectedItineraryId] = useState<string | null>(null);
  const [bookingInProgressId, setBookingInProgressId] = useState<string | null>(null);

  const itineraries = useMemo(() => {
    const raw = findCommuteItineraries(
      appState.rides,
      {
        origin: originCoords,
        originLabel: originText || 'Plecare',
        destination: destCoords,
        destinationLabel: destText || 'Destinație',
        desiredDeparture,
        maxWalkMeters,
        allowRelay,
        allowMetro,
      },
      appState.currentUserId,
    );
    const filtered =
      modeFilter === 'all' ? raw : raw.filter((it) => it.kind === modeFilter);

    return [...filtered].sort((a, b) => {
      if (sortBy === 'time') return a.totalMinutes - b.totalMinutes;
      if (sortBy === 'eco') return b.totalCo2SavedKg - a.totalCo2SavedKg;
      return b.matchScore - a.matchScore;
    });
  }, [
    appState.rides,
    appState.currentUserId,
    originCoords,
    originText,
    destCoords,
    destText,
    desiredDeparture,
    maxWalkMeters,
    allowRelay,
    allowMetro,
    modeFilter,
    sortBy,
  ]);

  const selectedItinerary =
    itineraries.find((i) => i.id === selectedItineraryId) ?? itineraries[0] ?? null;

  const myBookings = appState.bookings.filter(
    (b) => b.passengerId === appState.currentUserId,
  );

  const applyPreset = (preset: (typeof PRESET_ROUTES)[number]) => {
    setOriginText(preset.origin.label);
    setOriginCoords(preset.origin.coords);
    setDestText(preset.destination.label);
    setDestCoords(preset.destination.coords);
  };

  const handleBook = async (it: CommuteItinerary) => {
    setBookingInProgressId(it.id);
    try {
      await onBookItinerary(it);
    } finally {
      setBookingInProgressId(null);
    }
  };

  const kindBadge = (kind: CommuteItinerary['kind']) => {
    if (kind === 'direct') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-teal-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-teal-700 dark:text-teal-300">
          <Car className="h-3 w-3" /> Direct
        </span>
      );
    }
    if (kind === 'relay') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
          <Users className="h-3 w-3" /> Combinat 2 Șoferi
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
        <TrainFront className="h-3 w-3" /> Carpool + Metrou
      </span>
    );
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left Column: Search + Results + Bookings */}
      <div className="flex flex-col gap-4 lg:col-span-5">
        <section className="surface-card rounded-2xl p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Planifică deplasarea
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                100% gratuit pentru pasageri • combină șoferi sau metrou
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              <Sparkles className="h-3 w-3" /> Intermodal
            </span>
          </div>

          <div className="mb-3 flex flex-wrap gap-1.5">
            {PRESET_ROUTES.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyPreset(preset)}
                className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition hover:border-teal-500 hover:text-[var(--text-primary)]"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-3">
            <PlaceAutocomplete
              label="De la (Plecare)"
              placeholder="Alege zona sau stația..."
              value={originText}
              onTextChange={setOriginText}
              onSelect={(place) => {
                setOriginText(place.label);
                setOriginCoords(place.coords);
              }}
              accentColor="teal"
            />
            <PlaceAutocomplete
              label="Până la (Destinație)"
              placeholder="Unde mergi la muncă / facultate?"
              value={destText}
              onTextChange={setDestText}
              onSelect={(place) => {
                setDestText(place.label);
                setDestCoords(place.coords);
              }}
              accentColor="indigo"
            />

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="pax-time"
                  className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Ora dorită
                </label>
                <input
                  id="pax-time"
                  type="time"
                  value={desiredDeparture}
                  onChange={(e) => setDesiredDeparture(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-teal-500 focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="pax-walk"
                  className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Mers max: {maxWalkMeters} m
                </label>
                <input
                  id="pax-walk"
                  type="range"
                  min={300}
                  max={1000}
                  step={50}
                  value={maxWalkMeters}
                  onChange={(e) => setMaxWalkMeters(Number(e.target.value))}
                  className="mt-2 w-full accent-teal-600"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <label
                htmlFor="pax-allow-relay"
                className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--text-primary)]"
              >
                <input
                  id="pax-allow-relay"
                  name="allowRelay"
                  type="checkbox"
                  checked={allowRelay}
                  onChange={(e) => setAllowRelay(e.target.checked)}
                  className="h-4 w-4 rounded accent-indigo-600"
                />
                Combină 2 șoferi (Relay)
              </label>
              <label
                htmlFor="pax-allow-metro"
                className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--text-primary)]"
              >
                <input
                  id="pax-allow-metro"
                  name="allowMetro"
                  type="checkbox"
                  checked={allowMetro}
                  onChange={(e) => setAllowMetro(e.target.checked)}
                  className="h-4 w-4 rounded accent-amber-600"
                />
                Combină cu Metrorex
              </label>
            </div>
          </div>
        </section>

        {/* Results Filters & List */}
        <section className="surface-card rounded-2xl p-4 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              Opțiuni găsite ({itineraries.length})
            </h3>
            <select
              id="pax-sort"
              name="sortBy"
              aria-label="Sortează rutele"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'score' | 'time' | 'eco')}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)]"
            >
              <option value="score">Potrivire optimă</option>
              <option value="time">Cel mai rapid</option>
              <option value="eco">Impact CO₂ maxim</option>
            </select>
          </div>

          <div className="mb-3 flex flex-wrap gap-1.5">
            {(
              [
                ['all', 'Toate'],
                ['direct', 'Direct'],
                ['relay', '2 Șoferi'],
                ['hybrid', 'Cu Metrou'],
              ] as const
            ).map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => setModeFilter(val)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  modeFilter === val
                    ? 'bg-teal-600 text-white'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {itineraries.length === 0 ? (
            <div className="surface-subtle rounded-xl p-5 text-center">
              <Search className="mx-auto mb-2 h-6 w-6 text-[var(--text-muted)]" />
              <p className="text-sm font-medium text-[var(--text-primary)]">
                Nicio rută exactă pentru aceste filtre
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Mărește distanța de mers pe jos sau activează combinarea cu 2 șoferi / Metrorex.
              </p>
            </div>
          ) : (
            <div className="flex max-h-[420px] flex-col gap-2.5 overflow-y-auto pr-1">
              {itineraries.map((it) => {
                const isSelected = selectedItinerary?.id === it.id;
                return (
                  <article
                    key={it.id}
                    onClick={() => setSelectedItineraryId(it.id)}
                    className={`cursor-pointer rounded-xl border p-3.5 transition ${
                      isSelected
                        ? 'border-teal-500 bg-teal-500/8 shadow-sm'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-card-hover)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {kindBadge(it.kind)}
                        <span className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-primary)]">
                          Scor {it.matchScore}%
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-base font-bold text-[var(--text-primary)]">
                          {it.totalMinutes} min
                        </span>
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          {it.departureTime} → {it.arrivalTime}
                        </p>
                      </div>
                    </div>

                    <h4 className="mt-2 text-sm font-semibold text-[var(--text-primary)]">
                      {it.title}
                    </h4>
                    <p className="text-xs text-[var(--text-secondary)]">{it.subtitle}</p>

                    {/* Visual Leg Chain */}
                    <div className="mt-2.5 flex flex-wrap items-center gap-1 text-[11px]">
                      {it.legs.map((leg, i) => (
                        <span key={leg.id} className="inline-flex items-center gap-1">
                          <span
                            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-medium text-white"
                            style={{ backgroundColor: leg.color }}
                          >
                            {leg.type === 'walk' && <Footprints className="h-3 w-3" />}
                            {leg.type === 'carpool' && <Car className="h-3 w-3" />}
                            {leg.type === 'metro' && <TrainFront className="h-3 w-3" />}
                            {leg.durationMinutes}m
                          </span>
                          {i < it.legs.length - 1 && (
                            <ArrowRight className="h-3 w-3 text-[var(--text-muted)]" />
                          )}
                        </span>
                      ))}
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2.5">
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                        <Leaf className="h-3.5 w-3.5" /> -{it.totalCo2SavedKg} kg CO₂
                      </span>
                      <button
                        type="button"
                        disabled={bookingInProgressId === it.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleBook(it);
                        }}
                        className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-700 disabled:opacity-50"
                      >
                        {bookingInProgressId === it.id ? 'Se rezervă...' : 'Rezervă Cursa'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* My Passenger Bookings */}
        {myBookings.length > 0 && (
          <section className="surface-card rounded-2xl p-4 shadow-sm">
            <h3 className="mb-3 text-sm font-bold text-[var(--text-primary)]">
              Rezervările mele ({myBookings.length})
            </h3>
            <div className="flex flex-col gap-2.5">
              {myBookings.map((b) => (
                <div
                  key={b.id}
                  className="surface-subtle rounded-xl p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        {b.driverName} • {b.carModel}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {b.pickupLabel} → {b.dropoffLabel} ({b.scheduledDeparture})
                      </p>
                      {b.totalLegs > 1 && (
                        <span className="mt-1 inline-block rounded bg-indigo-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-600 dark:text-indigo-300">
                          Etapa {b.legOrder}/{b.totalLegs} (Relay)
                        </span>
                      )}
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        b.status === 'accepted'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : b.status === 'completed'
                            ? 'bg-teal-500/15 text-teal-700 dark:text-teal-300'
                            : b.status === 'rejected' || b.status === 'cancelled'
                              ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                              : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {b.status === 'pending' && 'În așteptare'}
                      {b.status === 'accepted' && 'Confirmată'}
                      {b.status === 'completed' && 'Finalizată'}
                      {b.status === 'rejected' && 'Respinsă'}
                      {b.status === 'cancelled' && 'Anulată'}
                    </span>
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenChat(b)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-teal-500"
                    >
                      <MessageSquare className="h-3.5 w-3.5" /> Chat
                    </button>
                    {b.status === 'accepted' && (
                      <button
                        type="button"
                        onClick={() => onOpenLiveTrip(b)}
                        className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-teal-700"
                      >
                        <Navigation className="h-3.5 w-3.5" /> Urmărește Live
                      </button>
                    )}
                    {b.status === 'completed' && !b.reviewedByPassenger && (
                      <button
                        type="button"
                        onClick={() => onOpenReview(b)}
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 text-xs font-medium text-white hover:bg-amber-600"
                      >
                        <Star className="h-3.5 w-3.5" /> Lasă Recenzie
                      </button>
                    )}
                    {b.reviewedByPassenger && (
                      <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Recenzie trimisă
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Right Column: Live Interactive Map + Selected Itinerary Breakdown */}
      <div className="flex flex-col gap-4 lg:col-span-7">
        <CommuteMap
          itinerary={selectedItinerary}
          previewRides={appState.rides.filter((r) => r.status === 'active')}
          origin={originCoords}
          destination={destCoords}
          isDarkTheme={isDarkTheme}
          heightClass="h-[380px] lg:h-[520px]"
        />

        {selectedItinerary && (
          <section className="surface-card rounded-2xl p-4 shadow-sm">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[var(--text-primary)]">
                  Detalii traseu: {selectedItinerary.title}
                </h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  {selectedItinerary.transferLabel ?? selectedItinerary.subtitle}
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-subtle)] px-2.5 py-1 font-medium text-[var(--text-primary)]">
                  <Clock className="h-3.5 w-3.5 text-teal-500" />
                  {selectedItinerary.totalMinutes} min total
                </span>
                <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1 font-semibold text-emerald-700 dark:text-emerald-300">
                  <Leaf className="h-3.5 w-3.5" /> {selectedItinerary.totalCo2SavedKg} kg CO₂
                </span>
              </div>
            </div>

            <ol className="flex flex-col gap-2">
              {selectedItinerary.legs.map((leg, idx) => (
                <li
                  key={leg.id}
                  className="surface-subtle flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                      style={{ backgroundColor: leg.color }}
                    >
                      {idx + 1}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        {leg.label}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {leg.fromLabel} → {leg.toLabel}
                        {leg.metroStations && leg.metroStations.length > 0
                          ? ` (${leg.metroStations.join(' • ')})`
                          : ''}
                      </p>
                    </div>
                  </div>
                  <div className="text-right text-xs">
                    <span className="font-bold text-[var(--text-primary)]">
                      {leg.durationMinutes} min
                    </span>
                    <p className="text-[var(--text-secondary)]">
                      {leg.distanceMeters >= 1000
                        ? `${(leg.distanceMeters / 1000).toFixed(1)} km`
                        : `${leg.distanceMeters} m`}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
    </div>
  );
}
