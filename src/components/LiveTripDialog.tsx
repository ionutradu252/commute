import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Gauge, Play, RotateCcw, ShieldCheck } from 'lucide-react';
import type { Booking, CommuteItinerary } from '../types/commute';
import { interpolateAlongPolyline } from '../engine/geo';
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
  const [speedMultiplier, setSpeedMultiplier] = useState<1 | 3 | 5>(3);
  const [running, setRunning] = useState(true);
  const [completing, setCompleting] = useState(false);
  const [safetyCopied, setSafetyCopied] = useState(false);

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
          polyline: booking.routeSliceCoords,
          color: '#0D9488',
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
  }, [booking]);

  const carPosition = useMemo(() => {
    if (!booking || booking.routeSliceCoords.length < 2) return null;
    return interpolateAlongPolyline(booking.routeSliceCoords, progress);
  }, [booking, progress]);

  if (!booking) return null;

  const stageLabel =
    progress < 0.15
      ? `${booking.driverName} se apropie de punctul de preluare...`
      : progress < 0.99
        ? `În deplasare spre ${booking.dropoffLabel} (${Math.round(progress * 100)}%)`
        : 'Ați ajuns la destinație!';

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
      subtitle={`${booking.driverName} • ${booking.carModel} (${booking.licensePlate})`}
      maxWidthClass="max-w-2xl"
    >
      <div className="flex flex-col gap-4">
        <CommuteMap
          itinerary={previewItinerary}
          origin={booking.pickupCoords}
          destination={booking.dropoffCoords}
          liveCarPosition={carPosition}
          isDarkTheme={isDarkTheme}
          heightClass="h-72"
        />

        <div className="surface-subtle rounded-xl p-3.5">
          <div className="mb-2 flex items-center justify-between gap-2 text-sm">
            <span className="font-medium text-[var(--text-primary)]">{stageLabel}</span>
            <span className="rounded-full bg-teal-500/15 px-2.5 py-0.5 text-xs font-semibold text-teal-600 dark:text-teal-300">
              +{booking.pointsReward} pct / {booking.co2SavedKg} kg CO₂
            </span>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
            <div
              className="h-full rounded-full bg-teal-500 transition-all duration-150"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Gauge className="h-4 w-4 text-[var(--text-secondary)]" />
              {([1, 3, 5] as const).map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => setSpeedMultiplier(spd)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    speedMultiplier === spd
                      ? 'bg-teal-600 text-white'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  {spd}x
                </button>
              ))}
              {progress >= 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    setProgress(0);
                    setRunning(true);
                  }}
                  className="ml-1 inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Repornește
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setRunning((r) => !r)}
                  className="ml-1 inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)]"
                >
                  <Play className="h-3.5 w-3.5" /> {running ? 'Pauză' : 'Continuă'}
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSafetyCopied(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300"
            >
              <ShieldCheck className="h-4 w-4" />
              {safetyCopied ? 'Link siguranță partajat!' : 'Partajează traseul (Safety)'}
            </button>
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={handleClose}
            className="rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            Închide
          </button>
          {booking.status === 'accepted' && (
            <button
              type="button"
              disabled={completing}
              onClick={handleComplete}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {completing ? 'Se finalizează...' : 'Finalizează Cursa & Acordă Puncte'}
            </button>
          )}
        </div>
      </div>
    </NativeDialog>
  );
}
