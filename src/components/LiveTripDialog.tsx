import { useEffect, useMemo, useState } from 'react';
import { Check, Circle, ShieldCheck } from 'lucide-react';
import type { Booking, CommuteItinerary, LatLng } from '../types/commute';
import { interpolateAlongPolyline } from '../engine/geo';
import { fetchRoadRouteViaWaypoints } from '../engine/routingService';
import { CommuteMap } from './CommuteMap';
import { NativeDialog } from './NativeDialog';

interface LiveTripDialogProps {
  open: boolean;
  onClose: () => void;
  booking: Booking | null;
  isDarkTheme: boolean;
  onCompleteBooking: (bookingId: string) => Promise<void>;
}

export function LiveTripDialog({
  open,
  onClose,
  booking,
  isDarkTheme,
  onCompleteBooking,
}: LiveTripDialogProps) {
  const [progress, setProgress] = useState(0);
  const [speedMultiplier, setSpeedMultiplier] = useState<1 | 3 | 5>(1);
  const [running, setRunning] = useState(true);
  const [completing, setCompleting] = useState(false);
  const [safetyCopied, setSafetyCopied] = useState(false);
  const [snappedRoute, setSnappedRoute] = useState<{ bookingId: string; coords: LatLng[] } | null>(
    null,
  );

  const bookingId = booking?.id ?? null;
  const bookingSliceCoords = booking?.routeSliceCoords ?? null;

  useEffect(() => {
    if (!open || !bookingId || !bookingSliceCoords || bookingSliceCoords.length >= 25) return;
    let cancelled = false;
    fetchRoadRouteViaWaypoints(bookingSliceCoords).then((res) => {
      if (cancelled || res.coords.length < 2) return;
      setSnappedRoute({ bookingId, coords: res.coords });
    });
    return () => {
      cancelled = true;
    };
  }, [open, bookingId, bookingSliceCoords]);

  const effectiveCoords = useMemo(() => {
    if (!booking) return [];
    if (snappedRoute && snappedRoute.bookingId === booking.id) {
      return snappedRoute.coords;
    }
    return booking.routeSliceCoords;
  }, [booking, snappedRoute]);

  const handleClose = () => {
    setProgress(0);
    setRunning(true);
    setSafetyCopied(false);
    onClose();
  };

  useEffect(() => {
    if (!open || !running || progress >= 1) return;
    const interval = setInterval(() => {
      setProgress((prev) => {
        const step = 0.008 * speedMultiplier;
        const next = Math.min(1, prev + step);
        if (next >= 1) setRunning(false);
        return next;
      });
    }, 100);
    return () => clearInterval(interval);
  }, [open, running, speedMultiplier, progress]);

  const previewItinerary: CommuteItinerary | null = useMemo(() => {
    if (!booking) return null;
    return {
      id: `live-${booking.id}`,
      kind: 'direct',
      title: `Cursă live cu ${booking.driverName}`,
      subtitle: `${booking.pickupLabel} → ${booking.dropoffLabel}`,
      legs: [
        {
          id: `live-leg-${booking.id}`,
          type: 'carpool',
          label: `Live: ${booking.driverName}`,
          fromLabel: booking.pickupLabel,
          toLabel: booking.dropoffLabel,
          fromCoords: booking.pickupCoords,
          toCoords: booking.dropoffCoords,
          durationMinutes: booking.estimatedMinutes,
          distanceMeters: Math.round(booking.sharedKm * 1000),
          polyline: effectiveCoords,
          color: '#087f75',
        },
      ],
      totalMinutes: booking.estimatedMinutes,
      totalWalkMinutes: 0,
      totalDriveMinutes: booking.estimatedMinutes,
      totalMetroMinutes: 0,
      totalSharedKm: booking.sharedKm,
      totalCo2SavedKg: booking.co2SavedKg,
      totalPointsForDrivers: booking.pointsReward,
      matchScore: 98,
      departureTime: booking.scheduledDeparture,
      arrivalTime: booking.scheduledDeparture,
    };
  }, [booking, effectiveCoords]);

  const carPosition = useMemo(() => {
    if (!booking || effectiveCoords.length < 2) return null;
    return interpolateAlongPolyline(effectiveCoords, progress);
  }, [booking, effectiveCoords, progress]);

  if (!booking) return null;

  const pct = Math.round(progress * 100);
  const shortDest = booking.dropoffLabel.split('(')[0].trim();

  const handleComplete = async () => {
    setCompleting(true);
    try {
      await onCompleteBooking(booking.id);
      handleClose();
    } finally {
      setCompleting(false);
    }
  };

  return (
    <NativeDialog
      open={open}
      onClose={handleClose}
      title="Tracking Live Cursă"
      subtitle={`${booking.driverName} · ${booking.carModel}`}
      maxWidthClass="max-w-xl"
    >
      <div className="flex flex-col gap-4">
        <CommuteMap
          itinerary={previewItinerary}
          origin={booking.pickupCoords}
          destination={booking.dropoffCoords}
          originLabel={booking.pickupLabel}
          destinationLabel={booking.dropoffLabel}
          liveCarPosition={carPosition}
          isDarkTheme={isDarkTheme}
          heightClass="h-60"
          showLegend={false}
          floatingTopLeft={
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--card)]/95 px-3 py-1 font-mono-tabular text-[11px] font-semibold text-[var(--ink)] shadow-sm">
              <span className="h-2 w-2 rounded-full bg-[var(--brand)]" />
              LIVE · {booking.licensePlate}
            </div>
          }
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[16px] font-semibold text-[var(--ink)]">
            {pct >= 99 ? `Ai ajuns la ${shortDest}` : `Spre ${shortDest}`} ·{' '}
            <span className="font-mono-tabular">{pct}%</span>
          </p>
          <span className="rounded-full bg-[var(--brand-soft)] px-3 py-1 font-mono-tabular text-[11px] font-semibold text-[var(--eco-text)]">
            +{booking.pointsReward} pct / {booking.co2SavedKg.toFixed(2).replace('.', ',')} kg CO₂
          </span>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--subtle)]">
          <div
            className="h-full rounded-full bg-[var(--action)] transition-all duration-150"
            style={{ width: `${pct}%` }}
          />
        </div>

        {/* 3-Step Journey Stage Indicator (Figma Page 5) */}
        <div className="grid grid-cols-3 text-[12px]">
          <span className="inline-flex items-center gap-1 font-medium text-[var(--muted)]">
            <Check className="h-3.5 w-3.5 text-[var(--brand)]" /> Preluare
          </span>
          <span
            className={`inline-flex items-center justify-center gap-1.5 font-semibold ${
              pct < 99 ? 'text-[var(--brand-text)]' : 'text-[var(--muted)]'
            }`}
          >
            <span className="h-2 w-2 rounded-full bg-[var(--brand)]" /> În deplasare
          </span>
          <span
            className={`inline-flex items-center justify-end gap-1 font-medium ${
              pct >= 99 ? 'text-[var(--eco-text)] font-semibold' : 'text-[var(--muted)]'
            }`}
          >
            <Circle className="h-3 w-3" /> Sosire
          </span>
        </div>

        {/* Speed Controls + Safety Link */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            {([1, 3, 5] as const).map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => setSpeedMultiplier(spd)}
                className={`rounded-[10px] px-3.5 py-2 font-mono-tabular text-xs font-semibold transition ${
                  speedMultiplier === spd
                    ? 'bg-[var(--action)] text-white'
                    : 'bg-[var(--subtle)] text-[var(--ink)] hover:bg-[var(--brand-soft)]'
                }`}
              >
                {spd}x
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                if (progress >= 1) {
                  setProgress(0);
                  setRunning(true);
                } else {
                  setRunning((r) => !r);
                }
              }}
              className="rounded-[10px] bg-[var(--subtle)] px-4 py-2 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--brand-soft)]"
            >
              {progress >= 1 ? 'Repornește' : running ? 'Pauză' : 'Continuă'}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSafetyCopied(true)}
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--brand-text)] hover:underline"
          >
            <ShieldCheck className="h-4 w-4" />
            {safetyCopied ? 'Traseu partajat!' : 'Partajează traseul (Safety)'}
          </button>
        </div>

        {/* Bottom Actions */}
        <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={handleClose}
            className="rounded-[12px] bg-[var(--subtle)] px-5 py-2.5 text-[13px] font-semibold text-[var(--ink)] hover:bg-[var(--border)]"
          >
            Închide
          </button>
          {booking.status === 'accepted' && (
            <button
              type="button"
              disabled={completing}
              onClick={handleComplete}
              className="rounded-[12px] bg-[var(--action)] px-6 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[var(--action-hover)] disabled:opacity-50"
            >
              {completing ? 'Se finalizează...' : 'Finalizează Cursa & Acordă Puncte'}
            </button>
          )}
        </div>
      </div>
    </NativeDialog>
  );
}
