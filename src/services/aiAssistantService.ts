import type { AppStateSnapshot } from './repository';
import { supabase } from './supabaseClient';

export interface AiReplyResult {
  reply: string;
  interactionId?: string;
  source: 'gemini-edge' | 'local-context';
}

function buildUserContextSummary(state: AppStateSnapshot): string {
  const user = state.users.find((u) => u.id === state.currentUserId) ?? state.users[0];
  const activeRides = state.rides.filter((r) => r.status === 'active');
  const myBookings = state.bookings.filter(
    (b) => b.passengerId === user.id || b.driverId === user.id,
  );
  const affordable = state.rewards.filter((r) => user.points >= r.pointsCost);

  return [
    `Utilizator activ: ${user.name}, Puncte: ${user.points}, CO2 economisit: ${user.co2SavedKg} kg, Curse finalizate: ${user.completedRidesCount}.`,
    `Curse active în platformă (${activeRides.length}): ${activeRides
      .slice(0, 5)
      .map((r) => `${r.driverName} (${r.originLabel} -> ${r.destinationLabel} la ${r.departureTime}, ${r.availableSeats} locuri)`)
      .join('; ')}.`,
    `Rezervări proprii: ${myBookings.length}.`,
    `Recompense accesibile acum: ${affordable.map((a) => `${a.title} (${a.pointsCost} pct)`).join(', ') || 'niciuna încă'}.`,
  ].join(' ');
}

function generateLocalContextReply(prompt: string, state: AppStateSnapshot): string {
  const q = prompt.toLowerCase();
  const user = state.users.find((u) => u.id === state.currentUserId) ?? state.users[0];
  const activeRides = state.rides.filter((r) => r.status === 'active');

  if (q.includes('punct') || q.includes('reward') || q.includes('recompens') || q.includes('voucher')) {
    const affordable = state.rewards
      .filter((r) => user.points >= r.pointsCost)
      .sort((a, b) => b.pointsCost - a.pointsCost);
    if (affordable.length > 0) {
      return `Ai ${user.points} puncte disponibile și ${user.co2SavedKg} kg CO₂ economisit! Îți poți revendica deja: ${affordable
        .slice(0, 3)
        .map((r) => `${r.title} (${r.pointsCost} pct)`)
        .join(', ')} din tab-ul Recompense & Eco.`;
    }
    const cheapest = [...state.rewards].sort((a, b) => a.pointsCost - b.pointsCost)[0];
    return `Momentan ai ${user.points} puncte. Cea mai apropiată recompensă este "${cheapest?.title}" (${cheapest?.pointsCost} pct) — mai ai nevoie de ${Math.max(0, (cheapest?.pointsCost ?? 0) - user.points)} puncte!`;
  }

  if (q.includes('2 șoferi') || q.includes('2 soferi') || q.includes('relay') || q.includes('metrou') || q.includes('combin')) {
    return `Motorul intermodal Commute combină automat: (1) Curse directe cu 1 șofer; (2) Relay cu 2 șoferi — de exemplu din Drumul Taberei sau Militari până la Piața Victoriei, apoi transfer pe jos ≤ 550 m către al doilea șofer spre Pipera; (3) Hibrid Carpool + Metrorex (M1–M5), calculat cu Dijkstra pe rețeaua de metrou.`;
  }

  if (q.includes('pipera') || q.includes('curs') || q.includes('traseu') || q.includes('militari') || q.includes('drumul taberei')) {
    const matches = activeRides.filter(
      (r) =>
        r.destinationLabel.toLowerCase().includes('pipera') ||
        r.originLabel.toLowerCase().includes('militari') ||
        r.originLabel.toLowerCase().includes('drumul taberei') ||
        r.originLabel.toLowerCase().includes('victoriei'),
    );
    if (matches.length > 0) {
      return `Avem ${matches.length} curse relevante active acum: ${matches
        .slice(0, 3)
        .map((r) => `${r.driverName} (${r.originLabel} → ${r.destinationLabel}, plecare ${r.departureTime}, ${r.availableSeats} locuri)`)
        .join(' • ')}. Caută în mod Pasager cu opțiunile Relay & Metrou activate pentru a vedea toate combinațiile pe hartă!`;
    }
  }

  if (q.includes('rezerv') || q.includes('status') || q.includes('chat')) {
    const myBookings = state.bookings.filter(
      (b) => b.passengerId === user.id || b.driverId === user.id,
    );
    if (myBookings.length === 0) {
      return 'Nu ai încă rezervări active pe acest cont. Caută un traseu în tab-ul Pasager și apasă „Rezervă Cursa”, sau schimbă pe Mod Șofer pentru a accepta cereri.';
    }
    return `Ai ${myBookings.length} rezervări în sistem (${myBookings
      .slice(0, 3)
      .map((b) => `${b.pickupLabel} → ${b.dropoffLabel}: ${b.status}`)
      .join('; ')}). Poți deschide Chat-ul direct sau Simularea Live din cardul fiecărei rezervări.`;
  }

  return `Salut, ${user.name.split(' ')[0]}! Sunt asistentul Commute. În acest moment sunt ${activeRides.length} curse active în București și ai ${user.points} puncte eco. Întreabă-mă despre curse spre Pipera, combinarea cu 2 șoferi / metrou sau recompensele pe care le poți revendica.`;
}

export async function askCommuteAssistant(
  prompt: string,
  state: AppStateSnapshot,
  previousInteractionId?: string,
): Promise<AiReplyResult> {
  const customEndpoint = import.meta.env.VITE_AI_ENDPOINT as string | undefined;
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const endpoint =
    customEndpoint || (supabaseUrl ? `${supabaseUrl}/functions/v1/commute-ai` : '');

  if (endpoint) {
    try {
      let token = '';
      if (supabase) {
        const { data } = await supabase.auth.getSession();
        token = data.session?.access_token ?? '';
      }
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          prompt,
          previousInteractionId,
          contextSummary: buildUserContextSummary(state),
        }),
        signal: AbortSignal.timeout(8000),
      });

      if (res.ok) {
        const data = await res.json();
        if (typeof data?.reply === 'string' && data.reply.trim()) {
          return {
            reply: data.reply,
            interactionId: data.interactionId,
            source: 'gemini-edge',
          };
        }
      }
    } catch {
      // Fall back gracefully to local context assistant
    }
  }

  return {
    reply: generateLocalContextReply(prompt, state),
    source: 'local-context',
  };
}
