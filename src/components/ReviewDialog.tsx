import { useState } from 'react';
import { Check, Star } from 'lucide-react';
import type { Booking } from '../types/commute';
import { NativeDialog } from './NativeDialog';

interface ReviewDialogProps {
  open: boolean;
  onClose: () => void;
  booking: Booking | null;
  onSubmitReview: (bookingId: string, rating: number, comment: string) => Promise<void>;
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

export function ReviewDialog({ open, onClose, booking, onSubmitReview }: ReviewDialogProps) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);

  if (!booking) return null;

  const firstName = booking.driverName.split(' ')[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await onSubmitReview(booking.id, rating, comment);
      setComment('');
      setRating(5);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      title="Lasă Recenzie"
      subtitle="Cursa ta s-a încheiat. Mulțumim!"
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="flex flex-col items-center gap-4 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--brand-soft)] text-lg font-semibold text-[var(--brand-text)]">
          {getInitials(booking.driverName)}
        </div>

        <div>
          <h2 className="text-[20px] font-semibold text-[var(--ink)]">
            Cum a fost drumul cu {firstName}?
          </h2>
          <p className="mt-1 font-mono-tabular text-[12px] text-[var(--muted)]">
            {booking.pickupLabel.split('(')[0].trim()} →{' '}
            {booking.dropoffLabel.split('(')[0].trim()} · {booking.estimatedMinutes} min
          </p>
        </div>

        <div className="flex items-center gap-2 py-1">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => setRating(star)}
              aria-label={`${star} stele`}
              className="rounded-lg p-1 transition hover:scale-110"
            >
              <Star
                className={`h-8 w-8 ${
                  star <= rating
                    ? 'fill-amber-500 text-amber-500'
                    : 'text-[var(--border)]'
                }`}
              />
            </button>
          ))}
        </div>

        <textarea
          id="review-comment"
          rows={3}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Un șofer punctual și un drum foarte plăcut..."
          aria-label="Comentariu recenzie"
          className="w-full rounded-[14px] border border-[var(--border)] bg-[var(--card)] p-3.5 text-sm text-[var(--ink)] placeholder:text-[var(--muted)] focus:border-[var(--relay)] focus:outline-none"
        />

        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-soft)] px-3.5 py-1 font-mono-tabular text-[11px] font-semibold text-[var(--eco-text)]">
          <Check className="h-3.5 w-3.5" />
          Cursă finalizată · +{booking.pointsReward} pct acordate
        </span>

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-[12px] bg-[var(--action)] py-3 text-sm font-semibold text-white transition hover:bg-[var(--action-hover)] disabled:opacity-50"
        >
          {saving ? 'Se salvează...' : 'Trimite recenzia'}
        </button>
      </form>
    </NativeDialog>
  );
}
