import { useState } from 'react';
import { Star } from 'lucide-react';
import type { Booking } from '../types/commute';
import { NativeDialog } from './NativeDialog';

interface ReviewDialogProps {
  open: boolean;
  onClose: () => void;
  booking: Booking | null;
  onSubmitReview: (bookingId: string, rating: number, comment: string) => Promise<void>;
}

export function ReviewDialog({ open, onClose, booking, onSubmitReview }: ReviewDialogProps) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);

  if (!booking) return null;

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
      title={`Evaluează cursa cu ${booking.driverName}`}
      subtitle={`${booking.pickupLabel} → ${booking.dropoffLabel}`}
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <span className="mb-2 block text-xs font-medium text-[var(--text-secondary)]">
            Acordă un rating șoferului
          </span>
          <div className="flex items-center gap-2">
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
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-[var(--text-muted)]'
                  }`}
                />
              </button>
            ))}
            <span className="ml-2 text-sm font-semibold text-[var(--text-primary)]">
              {rating}/5
            </span>
          </div>
        </div>

        <div>
          <label
            htmlFor="review-comment"
            className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
          >
            Recenzie (opțional)
          </label>
          <textarea
            id="review-comment"
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Punctualitate, confort, comunicare..."
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-sm text-[var(--text-primary)] focus:border-teal-500 focus:outline-none"
          />
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            Mai târziu
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-teal-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-teal-700 disabled:opacity-50"
          >
            {saving ? 'Se salvează...' : 'Trimite Recenzia'}
          </button>
        </div>
      </form>
    </NativeDialog>
  );
}
