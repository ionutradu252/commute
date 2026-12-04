import { useRef, useState } from 'react';
import { ArrowUp, Sparkles } from 'lucide-react';
import type { AiMessage, UserProfile } from '../types/commute';
import type { AppStateSnapshot } from '../services/repository';
import { askCommuteAssistant } from '../services/aiAssistantService';
import { NativeDialog } from './NativeDialog';

interface AiAssistantDrawerProps {
  open: boolean;
  onClose: () => void;
  appState: AppStateSnapshot;
  currentUser: UserProfile;
}

const SUGGESTED_PROMPTS = [
  'Ce cursă îmi recomanzi spre Pipera?',
  'Cum funcționează combinarea cu 2 șoferi (Relay)?',
  'Ce recompense pot revendica?',
];

export function AiAssistantDrawer({
  open,
  onClose,
  appState,
  currentUser,
}: AiAssistantDrawerProps) {
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [interactionId, setInteractionId] = useState<string | undefined>(undefined);
  const msgCounter = useRef(0);

  const firstName = currentUser.name.split(' ')[0].replace('Alexandru', 'Alex');

  const handleAsk = async (question: string) => {
    const trimmed = question.trim();
    if (!trimmed || loading) return;

    msgCounter.current += 1;
    const userMsg: AiMessage = {
      id: `u-${msgCounter.current}`,
      role: 'user',
      text: trimmed,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await askCommuteAssistant(trimmed, appState, interactionId);
      if (res.interactionId) setInteractionId(res.interactionId);
      msgCounter.current += 1;
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${msgCounter.current}`,
          role: 'assistant',
          text: res.reply,
          createdAt: new Date().toISOString(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      title="Asistent AI Commute"
      subtitle="Rute inteligente. Răspunsuri clare."
      align="right"
    >
      <div className="flex flex-1 flex-col justify-between gap-4">
        <div className="flex flex-col gap-3 overflow-y-auto pr-1">
          <div>
            <h2 className="text-[26px] font-semibold leading-tight text-[var(--ink)]">
              Bună, {firstName}.
            </h2>
            <p className="mt-1 text-[13px] text-[var(--muted)]">
              Cum îți fac drumul mai simplu astăzi?
            </p>
          </div>

          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[88%] rounded-[18px] px-4 py-3 text-[13px] leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-[var(--brand-soft)] text-[var(--ink)]'
                    : 'bg-[var(--subtle)] text-[var(--ink)]'
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
              <Sparkles className="h-4 w-4 animate-spin text-[var(--brand)]" />
              Asistentul analizează cursele și punctele...
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2.5 pt-2">
          <div className="flex flex-col gap-1.5">
            {SUGGESTED_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => handleAsk(prompt)}
                className="w-full rounded-[12px] bg-[var(--subtle)] px-3.5 py-2.5 text-center text-[12px] font-semibold text-[var(--ink)] transition hover:bg-[var(--brand-soft)] hover:text-[var(--brand-text)]"
              >
                {prompt}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAsk(input);
            }}
            className="flex items-center gap-2 rounded-[16px] bg-[var(--subtle)] p-1.5 pl-4"
          >
            <input
              id="ai-prompt-input"
              name="aiPrompt"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Întreabă despre rute sau puncte..."
              aria-label="Întrebare pentru asistentul AI"
              className="flex-1 bg-transparent text-sm text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Trimite întrebarea"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[var(--action)] text-white transition hover:bg-[var(--action-hover)] disabled:opacity-45"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          </form>

          <p className="text-[11px] text-[var(--muted)]">
            AI poate greși. Verifică detaliile cursei.
          </p>
        </div>
      </div>
    </NativeDialog>
  );
}
