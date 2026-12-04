import { useState } from 'react';
import { ArrowUp } from 'lucide-react';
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

const QUICK_REPLIES = ['Am ajuns', 'Întârzii 2 min'];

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
      title="Chat Pasager–Șofer"
      subtitle={`${partnerName} · ${booking.carModel}`}
      maxWidthClass="max-w-md"
    >
      <div className="flex flex-col gap-3.5">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-soft)] px-3 py-1 font-mono-tabular text-[11px] font-semibold text-[var(--brand-text)]">
            <span className="h-2 w-2 rounded-full bg-[var(--brand)]" />
            Online · preluare la {booking.scheduledDeparture}
          </span>
        </div>

        <div className="flex max-h-64 min-h-48 flex-col gap-2.5 overflow-y-auto py-1">
          {thread.length === 0 ? (
            <p className="my-auto text-center text-xs text-[var(--muted)]">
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
                    className={`max-w-[82%] rounded-[18px] px-4 py-2.5 text-[13px] leading-relaxed ${
                      isMine
                        ? 'bg-[var(--brand-soft)] text-[var(--ink)]'
                        : 'bg-[var(--subtle)] text-[var(--ink)]'
                    }`}
                  >
                    <p className="m-0">{msg.text}</p>
                  </div>
                  <span className="mt-1 font-mono-tabular text-[10px] text-[var(--muted)]">
                    {msg.senderName.split(' ')[0]} ·{' '}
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

        {/* 2 Quick Replies matching Figma Page 5 */}
        <div className="grid grid-cols-2 gap-2">
          {QUICK_REPLIES.map((qr) => (
            <button
              key={qr}
              type="button"
              onClick={() => handleSend(qr)}
              className="rounded-[12px] bg-[var(--subtle)] py-2.5 text-[13px] font-semibold text-[var(--ink)] transition hover:bg-[var(--brand-soft)] hover:text-[var(--brand-text)]"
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
          className="flex items-center gap-2 rounded-[16px] bg-[var(--subtle)] p-1.5 pl-4"
        >
          <input
            id="chat-message-input"
            name="chatMessage"
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Scrie un mesaj..."
            aria-label="Mesaj chat"
            className="flex-1 bg-transparent text-sm text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !text.trim()}
            aria-label="Trimite mesaj"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[var(--action)] text-white transition hover:bg-[var(--action-hover)] disabled:opacity-45"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        </form>
      </div>
    </NativeDialog>
  );
}
