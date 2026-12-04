import { useRef, useState } from 'react';
import { Bot, Send, Sparkles } from 'lucide-react';
import type { AiMessage } from '../types/commute';
import type { AppStateSnapshot } from '../services/repository';
import { askCommuteAssistant } from '../services/aiAssistantService';
import { NativeDialog } from './NativeDialog';

interface AiAssistantDrawerProps {
  open: boolean;
  onClose: () => void;
  appState: AppStateSnapshot;
}

const SUGGESTED_PROMPTS = [
  'Ce cursă recomandată am spre Pipera?',
  'Cum funcționează combinarea cu 2 șoferi sau metrou?',
  'Câte puncte am și ce recompense pot revendica?',
];

export function AiAssistantDrawer({ open, onClose, appState }: AiAssistantDrawerProps) {
  const [messages, setMessages] = useState<AiMessage[]>([
    {
      id: 'ai-welcome',
      role: 'assistant',
      text: 'Salut! Sunt asistentul inteligent Commute. Te ajut să găsești combinații rapide (șoferi + metrou), să îți verifici punctele eco sau să rezolvi orice problemă în cursă.',
      createdAt: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [interactionId, setInteractionId] = useState<string | undefined>(undefined);
  const msgCounter = useRef(0);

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
      subtitle="Gemini 4 Hydrogen Edge Function + Context live al curselor"
    >
      <div className="flex flex-col gap-3">
        <div className="flex max-h-72 min-h-48 flex-col gap-2.5 overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex items-start gap-2 ${
                m.role === 'user' ? 'justify-end' : 'justify-start'
              }`}
            >
              {m.role === 'assistant' && (
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-600 text-white">
                  <Bot className="h-4 w-4" />
                </div>
              )}
              <div
                className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-indigo-600 text-white'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
              <Sparkles className="h-4 w-4 animate-spin text-teal-500" />
              Asistentul analizează cursele și punctele...
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {SUGGESTED_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => handleAsk(prompt)}
              className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1 text-xs text-[var(--text-secondary)] transition hover:border-teal-500 hover:text-[var(--text-primary)]"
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
          className="flex gap-2"
        >
          <input
            id="ai-prompt-input"
            name="aiPrompt"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Întreabă despre curse, combinații sau puncte..."
            aria-label="Întrebare pentru asistentul AI"
            className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-teal-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-teal-700 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            Întreabă
          </button>
        </form>
      </div>
    </NativeDialog>
  );
}
