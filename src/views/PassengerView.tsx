import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  ArrowUpRight,
  Car,
  Check,
  CheckCircle2,
  Footprints,
  Navigation,
  Search,
  Star,
  TrainFront,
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

function shortLabel(full: string): string {
  return full.split('(')[0].trim();
}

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
  const [mobileEditingRoute, setMobileEditingRoute] = useState(false);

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

  const handleSwapEndpoints = () => {
    setOriginText(destText);
    setOriginCoords(destCoords);
    setDestText(originText);
    setDestCoords(originCoords);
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
        <span className="inline-flex items-center rounded-full bg-[var(--brand-soft)] px-2.5 py-1 text-[11px] font-medium text-[var(--brand-text)]">
          Direct
        </span>
      );
    }
    if (kind === 'relay') {
      return (
        <span className="inline-flex items-center rounded-full bg-[var(--relay-soft)] px-2.5 py-1 text-[11px] font-medium text-[var(--relay)]">
          Combinat 2 Șoferi
        </span>
      );
    }
    return (
      <span className="inline-flex items-center rounded-full bg-[var(--metro-soft)] px-2.5 py-1 text-[11px] font-medium text-[var(--metro-text)]">
        Carpool + Metrou
      </span>
    );
  };

  const renderLegChip = (leg: CommuteItinerary['legs'][number], legIndex: number) => {
    if (leg.type === 'walk') {
      return (
        <span
          key={leg.id}
          className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--subtle)] px-2.5 py-1.5 text-[12px] font-medium text-[var(--muted)]"
        >
          <Footprints className="h-3.5 w-3.5" />
          Pe jos · {leg.durationMinutes}m
        </span>
      );
    }
    if (leg.type === 'metro') {
      return (
        <span
          key={leg.id}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[10px] bg-[var(--metro-soft)] px-2.5 py-1.5 text-[12px] font-semibold text-[var(--metro-text)]"
        >
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: leg.color }}
          />
          <TrainFront className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">
            {leg.metroLines?.[0] ?? 'M'} · {leg.durationMinutes}m
          </span>
        </span>
      );
    }
    const isSecondDriver = legIndex > 1;
    const firstName = leg.ride?.driverName.split(' ')[0] ?? 'Șofer';
    return (
      <span
        key={leg.id}
        className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-[10px] px-2.5 py-1.5 text-[12px] font-semibold ${
          isSecondDriver
            ? 'bg-[var(--relay-soft)] text-[var(--relay)]'
            : 'bg-[var(--brand-soft)] text-[var(--brand-text)]'
        }`}
      >
        <Car className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">
          {firstName} · {leg.durationMinutes}m
        </span>
      </span>
    );
  };

  const renderItineraryCard = (it: CommuteItinerary) => {
    const isSelected = selectedItinerary?.id === it.id;
    const visualLegs = it.legs.filter((l) => l.type !== 'walk' || it.legs.length <= 2);

    return (
      <article
        key={it.id}
        onClick={() => setSelectedItineraryId(it.id)}
        className={`cursor-pointer rounded-[16px] border p-4 transition ${
          isSelected
            ? 'border-[var(--brand)] bg-[var(--card)] shadow-sm'
            : 'border-[var(--border)] bg-[var(--card)] hover:bg-[var(--card-hover)]'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono-tabular text-[30px] font-semibold leading-none tracking-tight text-[var(--ink)]">
              {it.totalMinutes}
            </span>
            <span className="text-[13px] font-medium text-[var(--muted)]">min</span>
          </div>
          {kindBadge(it.kind)}
        </div>

        <div className="mt-2.5 flex items-center justify-between text-[12px]">
          <span className="font-mono-tabular font-medium text-[var(--ink)]">
            {it.departureTime} → {it.arrivalTime}
          </span>
          <span className="font-mono-tabular text-[var(--muted)]">Scor {it.matchScore}%</span>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {visualLegs.map((leg, idx) => renderLegChip(leg, idx))}
        </div>

        <p className="mt-2.5 truncate text-[12px] text-[var(--muted)]">
          {it.subtitle}
        </p>

        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="font-mono-tabular text-[12px] font-semibold text-[var(--eco-text)]">
            -{it.totalCo2SavedKg.toFixed(2).replace('.', ',')} kg CO₂
          </span>
          <button
            type="button"
            disabled={bookingInProgressId === it.id}
            onClick={(e) => {
              e.stopPropagation();
              handleBook(it);
            }}
            className={`rounded-[12px] px-4 py-2 text-[13px] font-semibold transition disabled:opacity-50 ${
              isSelected
                ? 'bg-[var(--action)] text-white hover:bg-[var(--action-hover)]'
                : 'bg-[var(--subtle)] text-[var(--ink)] hover:bg-[var(--brand-soft)] hover:text-[var(--brand-text)]'
            }`}
          >
            {bookingInProgressId === it.id ? 'Se rezervă...' : 'Rezervă Cursa'}
          </button>
        </div>
      </article>
    );
  };

  const renderBookingsList = () => {
    if (myBookings.length === 0) return null;
    return (
      <section className="pt-2">
        <div className="mb-2.5 flex items-center justify-between">
          <h3 className="text-[14px] font-semibold text-[var(--ink)]">
            Rezervările mele ({myBookings.length})
          </h3>
        </div>
        <div className="flex flex-col gap-2">
          {myBookings.map((b) => (
            <div
              key={b.id}
              className="rounded-[14px] border border-[var(--border)] bg-[var(--subtle)]/60 p-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-[var(--ink)]">
                    {b.driverName}
                  </p>
                  <p className="truncate text-[11px] text-[var(--muted)]">
                    <span className="font-mono-tabular">{b.scheduledDeparture}</span> · {b.carModel}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-[var(--muted)]">
                    {shortLabel(b.pickupLabel)} → {shortLabel(b.dropoffLabel)}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                    b.status === 'accepted'
                      ? 'bg-[var(--brand-soft)] text-[var(--brand-text)]'
                      : b.status === 'completed'
                        ? 'bg-[var(--subtle)] text-[var(--ink)]'
                        : b.status === 'rejected' || b.status === 'cancelled'
                          ? 'bg-[var(--rose-soft)] text-[var(--rose-text)]'
                          : 'bg-[var(--metro-soft)] text-[var(--metro-text)]'
                  }`}
                >
                  {b.status === 'pending' && 'În așteptare'}
                  {b.status === 'accepted' && 'Confirmată'}
                  {b.status === 'completed' && 'Finalizată'}
                  {b.status === 'rejected' && 'Respinsă'}
                  {b.status === 'cancelled' && 'Anulată'}
                </span>
              </div>

              <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
                {b.status === 'accepted' && (
                  <button
                    type="button"
                    onClick={() => onOpenLiveTrip(b)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[var(--action)] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[var(--action-hover)]"
                  >
                    <Navigation className="h-3 w-3" /> Urmărește Live
                  </button>
                )}
                {b.status === 'completed' && !b.reviewedByPassenger && (
                  <button
                    type="button"
                    onClick={() => onOpenReview(b)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[var(--metro-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--metro-text)]"
                  >
                    <Star className="h-3 w-3" /> Lasă Recenzie
                  </button>
                )}
                {b.reviewedByPassenger && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-[var(--eco-text)]">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Recenzie trimisă
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onOpenChat(b)}
                  className="inline-flex items-center gap-0.5 text-[12px] font-semibold text-[var(--brand-text)] hover:underline"
                >
                  Chat <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  };

  const renderPlannerForm = (isMobileEditor: boolean) => (
    <div className="flex flex-col gap-3">
      {!isMobileEditor && (
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[20px] font-semibold tracking-tight text-[var(--ink)]">
            Unde mergem azi?
          </h2>
          <span className="rounded-full bg-[var(--brand-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--brand-text)]">
            100% gratuit
          </span>
        </div>
      )}

      {/* Presets */}
      <div className="flex flex-wrap gap-1.5">
        {PRESET_ROUTES.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => applyPreset(preset)}
            className="rounded-full bg-[var(--subtle)] px-3 py-1 text-[11px] font-medium text-[var(--muted)] transition hover:bg-[var(--brand-soft)] hover:text-[var(--brand-text)]"
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* Origin & Destination with Swap Button */}
      <div className="flex items-center gap-2">
        <div className="flex flex-1 flex-col gap-2">
          <PlaceAutocomplete
            label="Plecare"
            hideLabel={!isMobileEditor}
            placeholder="De la (Plecare)"
            value={originText}
            onTextChange={setOriginText}
            onSelect={(place) => {
              setOriginText(place.label);
              setOriginCoords(place.coords);
            }}
            accentColor="teal"
          />
          <PlaceAutocomplete
            label="Destinație"
            hideLabel={!isMobileEditor}
            placeholder="Până la (Destinație)"
            value={destText}
            onTextChange={setDestText}
            onSelect={(place) => {
              setDestText(place.label);
              setDestCoords(place.coords);
            }}
            accentColor="indigo"
          />
        </div>
        <button
          type="button"
          onClick={handleSwapEndpoints}
          aria-label="Inversează sensul traseului"
          title="Inversează sensul traseului"
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[var(--subtle)] text-[var(--ink)] transition hover:bg-[var(--brand-soft)] hover:text-[var(--brand-text)] ${
            isMobileEditor ? 'mt-5' : ''
          }`}
        >
          <ArrowUpDown className="h-4 w-4" />
        </button>
      </div>

      {/* Time & Walk Distance */}
      <div className="grid grid-cols-2 gap-3 pt-0.5">
        <div>
          <label
            htmlFor={isMobileEditor ? 'pax-time-mob' : 'pax-time'}
            className="mb-1 block text-[11px] font-medium text-[var(--muted)]"
          >
            Plecare
          </label>
          <input
            id={isMobileEditor ? 'pax-time-mob' : 'pax-time'}
            type="time"
            value={desiredDeparture}
            onChange={(e) => setDesiredDeparture(e.target.value)}
            className="w-full rounded-[12px] border border-[var(--border)] bg-[var(--subtle)] px-3 py-2 font-mono-tabular text-[13px] font-medium text-[var(--ink)] focus:border-[var(--relay)] focus:outline-none"
          />
        </div>
        <div>
          <div className="mb-1 flex items-center justify-between text-[11px]">
            <label
              htmlFor={isMobileEditor ? 'pax-walk-mob' : 'pax-walk'}
              className="font-medium text-[var(--muted)]"
            >
              Mers pe jos, max.
            </label>
            <span className="font-mono-tabular font-semibold text-[var(--ink)]">
              {maxWalkMeters} m
            </span>
          </div>
          <input
            id={isMobileEditor ? 'pax-walk-mob' : 'pax-walk'}
            type="range"
            min={300}
            max={1000}
            step={50}
            value={maxWalkMeters}
            onChange={(e) => setMaxWalkMeters(Number(e.target.value))}
            className="mt-2.5 w-full accent-[var(--brand)]"
          />
        </div>
      </div>

      {/* Pastel Intermodal Toggles */}
      <div className="grid grid-cols-2 gap-2">
        <label
          htmlFor={isMobileEditor ? 'pax-allow-relay-mob' : 'pax-allow-relay'}
          className={`flex cursor-pointer items-center gap-2 rounded-[12px] px-3 py-2 text-[12px] font-medium transition ${
            allowRelay
              ? 'bg-[var(--brand-soft)] text-[var(--brand-text)]'
              : 'bg-[var(--subtle)] text-[var(--muted)]'
          }`}
        >
          <input
            id={isMobileEditor ? 'pax-allow-relay-mob' : 'pax-allow-relay'}
            name="allowRelay"
            type="checkbox"
            checked={allowRelay}
            onChange={(e) => setAllowRelay(e.target.checked)}
            className="sr-only"
          />
          <Check className={`h-3.5 w-3.5 ${allowRelay ? 'opacity-100' : 'opacity-30'}`} />
          <span>2 șoferi (Relay)</span>
        </label>

        <label
          htmlFor={isMobileEditor ? 'pax-allow-metro-mob' : 'pax-allow-metro'}
          className={`flex cursor-pointer items-center gap-2 rounded-[12px] px-3 py-2 text-[12px] font-medium transition ${
            allowMetro
              ? 'bg-[var(--brand-soft)] text-[var(--brand-text)]'
              : 'bg-[var(--subtle)] text-[var(--muted)]'
          }`}
        >
          <input
            id={isMobileEditor ? 'pax-allow-metro-mob' : 'pax-allow-metro'}
            name="allowMetro"
            type="checkbox"
            checked={allowMetro}
            onChange={(e) => setAllowMetro(e.target.checked)}
            className="sr-only"
          />
          <Check className={`h-3.5 w-3.5 ${allowMetro ? 'opacity-100' : 'opacity-30'}`} />
          <span>Cu Metrorex</span>
        </label>
      </div>
    </div>
  );

  const renderFilterRow = (isMobile = false) => (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between">
        <h3 className="text-[14px] font-semibold text-[var(--ink)]">
          <span className="font-mono-tabular">{itineraries.length}</span> rute pentru tine
        </h3>
        <select
          id={isMobile ? 'pax-sort-mob' : 'pax-sort'}
          name={isMobile ? 'sortByMob' : 'sortBy'}
          aria-label="Sortează rutele"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'score' | 'time' | 'eco')}
          className="bg-transparent text-[12px] font-medium text-[var(--muted)] focus:outline-none"
        >
          <option value="score">Potrivire optimă</option>
          <option value="time">Cel mai rapid</option>
          <option value="eco">Impact CO₂ maxim</option>
        </select>
      </div>

      <div className="flex flex-wrap gap-1.5">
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
            className={`rounded-full px-3.5 py-1.5 text-[12px] font-medium transition ${
              modeFilter === val
                ? 'bg-[var(--ink-pill-bg)] text-[var(--ink-pill-text)]'
                : 'border border-[var(--border)] bg-[var(--card)] text-[var(--ink)] hover:bg-[var(--subtle)]'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>
    </div>
  );

  const renderEmptyState = () => (
    <div className="rounded-[16px] border border-[var(--border)] bg-[var(--subtle)]/50 p-5 text-center">
      <Search className="mx-auto mb-2 h-5 w-5 text-[var(--muted)]" />
      <p className="text-sm font-semibold text-[var(--ink)]">
        Nicio rută exactă pentru aceste filtre
      </p>
      <p className="mt-1 text-xs text-[var(--muted)]">
        Mărește distanța de mers pe jos sau activează combinarea cu 2 șoferi / Metrorex.
      </p>
    </div>
  );

  const floatingRouteCard = selectedItinerary ? (
    <div className="rounded-[18px] border border-[var(--border)] bg-[var(--card)]/95 p-4 shadow-lg backdrop-blur">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-[16px] font-semibold text-[var(--ink)]">
            {selectedItinerary.kind === 'direct'
              ? 'Drum direct, fără schimburi.'
              : selectedItinerary.kind === 'relay'
                ? 'Transfer sincronizat între 2 șoferi.'
                : 'Un transfer. Mai puțin trafic.'}
          </h3>
          <p className="mt-0.5 text-[12px] text-[var(--muted)]">
            {selectedItinerary.title} ·{' '}
            <span className="font-mono-tabular">
              {selectedItinerary.departureTime} → {selectedItinerary.arrivalTime}
            </span>
          </p>
        </div>
        <span className="rounded-full bg-[var(--brand-soft)] px-3 py-1 font-mono-tabular text-[12px] font-semibold text-[var(--eco-text)]">
          -{selectedItinerary.totalCo2SavedKg.toFixed(2).replace('.', ',')} kg CO₂
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2.5 border-t border-[var(--border)] pt-3">
        {(selectedItinerary.legs.length <= 4
          ? selectedItinerary.legs
          : selectedItinerary.legs.filter((l) => l.type !== 'walk')
        ).map((leg, idx) => (
          <div key={leg.id} className="flex min-w-[140px] flex-1 items-center gap-2.5">
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono-tabular text-[11px] font-semibold ${
                leg.type === 'metro'
                  ? 'bg-[var(--metro-soft)] text-[var(--metro-text)]'
                  : leg.type === 'carpool' && idx > 0
                    ? 'bg-[var(--relay-soft)] text-[var(--relay)]'
                    : 'bg-[var(--brand-soft)] text-[var(--brand-text)]'
              }`}
            >
              {leg.type === 'metro' ? (leg.metroLines?.[0] ?? 'M') : idx + 1}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[12px] font-semibold text-[var(--ink)]">
                {leg.type === 'carpool'
                  ? leg.ride?.driverName ?? leg.label
                  : leg.type === 'metro'
                    ? `${leg.fromLabel} → ${leg.toLabel}`
                    : leg.toLabel}
              </p>
              <p className="truncate font-mono-tabular text-[11px] text-[var(--muted)]">
                {leg.durationMinutes} min ·{' '}
                {leg.distanceMeters >= 1000
                  ? `${(leg.distanceMeters / 1000).toFixed(1).replace('.', ',')} km`
                  : `${leg.distanceMeters} m`}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  ) : null;

  return (
    <>
      {/* DESKTOP SPLIT-PANE (Figma Page 3) */}
      <div className="hidden lg:grid lg:h-[calc(100vh-4rem)] lg:grid-cols-[440px_1fr]">
        <aside className="flex flex-col gap-5 overflow-y-auto border-r border-[var(--border)] bg-[var(--card)] p-5">
          {renderPlannerForm(false)}
          <div className="border-t border-[var(--border)] pt-4 flex flex-col gap-3">
            {renderFilterRow()}
            {itineraries.length === 0 ? (
              renderEmptyState()
            ) : (
              <div className="flex flex-col gap-3">
                {itineraries.map(renderItineraryCard)}
              </div>
            )}
          </div>
          {renderBookingsList()}
        </aside>

        <section className="relative h-full w-full">
          <CommuteMap
            itinerary={selectedItinerary}
            previewRides={appState.rides.filter((r) => r.status === 'active')}
            origin={originCoords}
            destination={destCoords}
            originLabel={originText}
            destinationLabel={destText}
            fitPaddingBottom={selectedItinerary ? 175 : 48}
            isDarkTheme={isDarkTheme}
            heightClass="h-full"
            borderless
            legendOffsetClass={selectedItinerary ? 'bottom-40 left-4' : 'bottom-4 left-4'}
            floatingTopLeft={
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--card)]/95 px-3.5 py-1.5 text-[12px] shadow-sm backdrop-blur">
                <span className="font-semibold text-[var(--ink)]">București</span>
                <span className="text-[var(--muted)]">Trafic moderat · Motor intermodal</span>
              </div>
            }
            floatingBottom={floatingRouteCard}
          />
        </section>
      </div>

      {/* MOBILE MAP-FIRST PWA (Figma Page 4) */}
      <div className="lg:hidden">
        {mobileEditingRoute ? (
          <div className="px-4 py-5 flex flex-col gap-4">
            <button
              type="button"
              onClick={() => setMobileEditingRoute(false)}
              className="inline-flex items-center gap-2 self-start text-sm font-semibold text-[var(--ink)]"
            >
              <ArrowLeft className="h-4 w-4" /> Planifică traseul
            </button>
            <div>
              <h2 className="text-[28px] font-semibold leading-tight tracking-tight text-[var(--ink)]">
                Un drum mai simplu.
              </h2>
              <p className="mt-1 text-[13px] text-[var(--muted)]">
                Carpooling gratuit, cu legături inteligente prin oraș.
              </p>
            </div>
            {renderPlannerForm(true)}
            <button
              type="button"
              onClick={() => setMobileEditingRoute(false)}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-[12px] bg-[var(--action)] py-3 text-sm font-semibold text-white"
            >
              Aplică și vezi rutele ({itineraries.length}) <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="flex flex-col">
            <CommuteMap
              itinerary={selectedItinerary}
              previewRides={appState.rides.filter((r) => r.status === 'active')}
              origin={originCoords}
              destination={destCoords}
              originLabel={originText}
              destinationLabel={destText}
              isDarkTheme={isDarkTheme}
              heightClass="h-[270px]"
              borderless
              showLegend={false}
              floatingTopLeft={
                <div className="rounded-full border border-[var(--border)] bg-[var(--card)]/95 px-3 py-1 text-[11px] font-semibold text-[var(--brand-text)] shadow-sm backdrop-blur">
                  București · 100% gratuit
                </div>
              }
            />

            <div className="relative z-10 -mt-5 flex flex-col gap-4 rounded-t-[24px] border-t border-[var(--border)] bg-[var(--card)] px-4 pt-3 pb-6">
              <div className="mx-auto h-1 w-10 rounded-full bg-[var(--border)]" />

              <div className="flex items-baseline justify-between">
                <h2 className="text-[20px] font-semibold text-[var(--ink)]">Drumul tău de azi</h2>
                <span className="font-mono-tabular text-[12px] text-[var(--muted)]">
                  {itineraries.length} rute
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-[14px] bg-[var(--subtle)] px-3.5 py-2.5">
                <p className="truncate text-[13px] font-medium text-[var(--ink)]">
                  {shortLabel(originText)} → {shortLabel(destText)}
                </p>
                <button
                  type="button"
                  onClick={() => setMobileEditingRoute(true)}
                  className="shrink-0 text-[12px] font-semibold text-[var(--brand-text)]"
                >
                  Editează
                </button>
              </div>

              {renderFilterRow(true)}

              {itineraries.length === 0 ? (
                renderEmptyState()
              ) : (
                <div className="flex flex-col gap-3">
                  {itineraries.map(renderItineraryCard)}
                </div>
              )}

              {renderBookingsList()}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
