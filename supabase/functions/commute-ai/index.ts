// Secure Supabase Edge Function for Commute AI Assistant
// Uses official @google/genai SDK (Interactions API) with gemini-4-hydrogen
import { GoogleGenAI } from "npm:@google/genai@latest";
import { createClient } from "npm:@supabase/supabase-js@2";

const ALLOWED_ORIGINS = (Deno.env.get("ALLOWED_ORIGINS") ?? "*")
  .split(",")
  .map((o) => o.trim());

const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 20;
const requestWindows = new Map<string, { count: number; resetAt: number }>();

function corsHeaders(origin: string | null) {
  const allowOrigin =
    ALLOWED_ORIGINS.includes("*") || (origin && ALLOWED_ORIGINS.includes(origin))
      ? origin ?? "*"
      : ALLOWED_ORIGINS[0] ?? "*";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
}

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = requestWindows.get(key);
  if (!entry || now > entry.resetAt) {
    requestWindows.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX_REQUESTS) {
    return false;
  }
  entry.count += 1;
  return true;
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const headers = { ...corsHeaders(origin), "Content-Type": "application/json" };

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers });
  }

  try {
    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    if (!geminiKey) {
      return new Response(JSON.stringify({ error: "GEMINI_API_KEY is not configured" }), {
        status: 500,
        headers,
      });
    }

    // Optional Supabase user verification when auth header is provided
    let rateKey = req.headers.get("x-forwarded-for") ?? "anonymous";
    const authHeader = req.headers.get("authorization");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseAnon = Deno.env.get("SUPABASE_ANON_KEY");

    if (authHeader && supabaseUrl && supabaseAnon) {
      const sb = createClient(supabaseUrl, supabaseAnon, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data } = await sb.auth.getUser();
      if (data?.user?.id) {
        rateKey = data.user.id;
      }
    }

    if (!checkRateLimit(rateKey)) {
      return new Response(
        JSON.stringify({ error: "Prea multe cereri. Încearcă din nou peste câteva minute." }),
        { status: 429, headers },
      );
    }

    const body = await req.json();
    const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
    const previousInteractionId =
      typeof body?.previousInteractionId === "string" ? body.previousInteractionId : undefined;
    const contextSummary =
      typeof body?.contextSummary === "string" ? body.contextSummary.slice(0, 1200) : "";

    if (!prompt || prompt.length > 1000) {
      return new Response(
        JSON.stringify({ error: "Prompt-ul trebuie să aibă între 1 și 1000 de caractere." }),
        { status: 400, headers },
      );
    }

    const ai = new GoogleGenAI({ apiKey: geminiKey });

    const systemInstruction = `Ești asistentul oficial Commute — aplicația de carpooling urban și transport intermodal (2 șoferi + Metrorex) din București.
Răspunde concis, prietenos și practic în limba română (maxim 4-5 propoziții).
Reguli:
- Șoferii nu plătesc nimic și primesc puncte eco pe baza km împărțiți, revendicabile pe vouchere QR (combustibil, cafenele, spălătorii auto, supermarketuri eco, parcări).
- Pasagerii pot alege curse directe, rute combinate cu 2 șoferi (relay) sau rute hibride Carpool + Metrou.
- Folosește contextul curent al utilizatorului dacă este furnizat, fără să inventezi curse inexistente.
Context utilizator: ${contextSummary || "Nespecificat"}`;

    const interaction = await ai.interactions.create({
      model: "gemini-4-hydrogen",
      input: prompt,
      system_instruction: systemInstruction,
      ...(previousInteractionId ? { previous_interaction_id: previousInteractionId } : {}),
    });

    return new Response(
      JSON.stringify({
        reply: interaction.output_text ?? "Nu am putut genera un răspuns momentan.",
        interactionId: interaction.id,
      }),
      { status: 200, headers },
    );
  } catch (err) {
    console.error("commute-ai error:", err);
    return new Response(
      JSON.stringify({ error: "Eroare internă la procesarea asistentului AI." }),
      { status: 500, headers },
    );
  }
});
