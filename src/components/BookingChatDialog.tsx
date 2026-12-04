import { useState } from 'react';
import { Send } from 'lucide-react';
import type { Booking, ChatMessage } from '../types/commute';
import { NativeDialog } from './NativeDialog';

interface BookingChatDialogProps {
  open: boolean;
  onClose: () => void;
  booking: Booking | null;
  messages: ChatMessage[];
  currentUserId: string;
  onSendMessage: (bookingId: string, text: string) => Promise<void>;
}

const QUICK_REPLIES = [
  'Sunt la punctul de preluare.',
  'Ajung în 3 minute!',
  'Sunt chiar lângă gura de metrou.',
  'Mulțumesc pentru cursă!',
];

export function BookingChatDialog({
  open,
  onClose,
  booking,
  messages,
  currentUserId,
  onSendMessage,
}: BookingChatDialogProps) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  if (!booking) return null;

  const thread = messages.filter((m) => m.bookingId === booking.id);
  const partnerName =
    booking.driverId === currentUserId ? booking.passengerName : booking.driverName;

  const handleSend = async (msgText: string) => {
    const trimmed = msgText.trim();
    if (!trimmed || sending) return;
    setSending(true);
    try {
      await onSendMessage(booking.id, trimmed);
      setText('');
    } finally {
      setSending(false);
    }
  };

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      title={`Chat cu ${partnerName}`}
      subtitle={`${booking.pickupLabel} → ${booking.dropoffLabel} (${booking.scheduledDeparture})`}
    >
      <div className="flex flex-col gap-3">
        <div className="flex max-h-64 min-h-40 flex-col gap-2 overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3">
          {thread.length === 0 ? (
            <p className="my-auto text-center text-xs text-[var(--text-muted)]">
              Niciun mesaj încă. Trimite un mesaj rapid pentru coordonare.
            </p>
          ) : (
            thread.map((msg) => {
              const isMine = msg.senderId === currentUserId;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-sm ${
                      isMine
                        ? 'bg-teal-600 text-white'
                        : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                    }`}
                  >
                    <p className="m-0">{msg.text}</p>
                  </div>
                  <span className="mt-0.5 text-[10px] text-[var(--text-muted)]">
                    {msg.senderName.split(' ')[0]} •{' '}
                    {new Date(msg.createdAt).toLocaleTimeString('ro-RO', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              );
            })
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {QUICK_REPLIES.map((qr) => (
            <button
              key={qr}
              type="button"
              onClick={() => handleSend(qr)}
              className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs text-[var(--text-secondary)] transition hover:border-teal-500 hover:text-[var(--text-primary)]"
            >
              {qr}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend(text);
          }}
          className="flex gap-2"
        >
          <input
            id="chat-message-input"
            name="chatMessage"
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Scrie un mesaj..."
            aria-label="Mesaj chat"
            className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-teal-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !text.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-teal-700 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            Trimite
          </button>
        </form>
      </div>
    </NativeDialog>
  );
}
