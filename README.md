# Commute — Intermodal Urban Carpooling Platform

**[Live Demo (GitHub Pages) →](https://ionutradu252.github.io/commute/)** · *Runs immediately in Demo Mode (zero backend or API keys required)*

> **OpenHack 2025 → Portfolio v2:** Originally built during OpenHack 2025 by **Ionuț Radu** and **Cezar Coman** (Team IDCrew) and re-engineered into a production-ready, zero-cost-tier intermodal urban mobility web application (PWA).
> The original hackathon Flutter prototype is preserved under git tag [`v1-openhack-2025`](../../releases/tag/v1-openhack-2025).

---

## Core Idea

Daily urban commuters drive alone with 3–4 empty seats while public transit is overcrowded. **Commute** connects solo drivers with nearby passengers heading in the same direction — **100% free for passengers and drivers** — and rewards drivers with **eco-points** redeemable for partner QR vouchers (fuel, coffee, car wash, parking).

Unlike classic point-to-point ride apps, **Commute v2** introduces an **Intermodal & Relay Matching Engine**:
1. **Direct Carpool:** Matches passengers onto a driver's corridor (`pickupFraction < dropoffFraction`) within a configurable walking radius.
2. **2-Driver Carpool Relay:** Combines two drivers along sequential corridors (e.g., *Drumul Taberei → Piața Victoriei* with Driver A, short walk ≤ 550 m, then *Piața Victoriei → Pipera* with Driver B within a synchronized transfer window).
3. **Carpool + Metrorex Hybrid:** Uses Dijkstra shortest-path routing across the **Bucharest Metrorex M1–M5 graph** to bridge first-mile/last-mile gaps (Carpool → Metro or Metro → Carpool).

---

## Architecture

```mermaid
flowchart LR
  UI["React 19 + TypeScript + Vite PWA\n(Leaflet / OpenStreetMap / Tailwind v4)"] --> Engine["Intermodal Matching Engine\n(Corridor Projection + Relay + Metro Dijkstra)"]
  UI --> Repo{"Dual-Mode Repository"}
  Repo -- "Demo Mode (Default)" --> Local["LocalDemoRepository\n(Seeded Bucharest Routes + localStorage)"]
  Repo -- "Live Mode (Env Configured)" --> Supa["Supabase\n(PostgreSQL + PostGIS + Auth + Atomic RPCs)"]
  UI --> AI["AI Assistant Drawer"]
  AI -- "Live Mode" --> Edge["Supabase Edge Function\n(@google/genai + gemini-4-hydrogen)"]
  AI -- "Demo Mode" --> LocalAI["Context-Aware Local Fallback"]
```

---

## Tech Stack (Zero-Cost Infrastructure)

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, `qrcode.react`
- **Maps & Routing (€0, no billing API keys):** Leaflet + `react-leaflet`, OpenStreetMap tiles with automatic light/dark CSS theming, directional FOSSGIS Valhalla (`valhalla1.openstreetmap.de`) road routing with OSRM (`router.project-osrm.org`) & geometric fallback, per-line Bucharest Metrorex `M1–M5` transfers, Photon geocoding (`photon.komoot.io`) + curated Bucharest landmarks
- **Backend & Geospatial DB (Ready to Deploy):** Supabase PostgreSQL + PostGIS (`ST_DWithin`, `ST_LineLocatePoint`, GIST index), atomic PL/pgSQL RPCs (`accept_booking_atomic`, `complete_booking_atomic`, `redeem_reward_atomic`), Row Level Security (RLS)
- **AI Support:** Supabase Edge Function (`supabase/functions/commute-ai/index.ts`) using `@google/genai` (`gemini-4-hydrogen` via Interactions API), rate-limiting, and user context injection
- **Testing & CI:** Vitest unit suite (`9` tests) + ESLint + GitHub Actions CI (Node 22) & automated GitHub Pages deployment

---

## Quick Start (Local Demo Mode)

No API keys or external database required — runs immediately with realistic seeded Bucharest routes and `localStorage` persistence:

```bash
npm install
npm run dev
```

Try the **1-Click Persona Switcher** in the **Profil** tab to switch between **Alexandru Ionescu (Passenger)**, **Mihai Popescu (Driver)**, and **Elena Marin (Driver)** and test the full booking → accept → live tracking → completion → eco-points → QR voucher flow.

### Verification Commands

```bash
npm run lint
npm test
npm run build
```

---

## Connecting Live Supabase + Gemini (Optional)

1. Create a free project on [Supabase](https://supabase.com) and run [`supabase/migrations/001_init_postgis.sql`](supabase/migrations/001_init_postgis.sql) in the SQL Editor.
2. Copy `.env.example` to `.env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (never commit `.env`).
3. Deploy the Gemini Edge Function:
   ```bash
   supabase secrets set GEMINI_API_KEY="your-key"
   supabase functions deploy commute-ai
   ```

---

## Team & License

Built by **Ionuț Radu** and **Cezar Coman** (OpenHack 2025 — IDCrew).
Licensed under the [MIT License](LICENSE).
