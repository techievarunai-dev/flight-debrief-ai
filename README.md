# Flight Debrief AI — Better Next Flights

A voice-first flight-training companion designed to help student pilots document post-flight reflections, identify learning gaps, receive instructor feedback, and prepare for subsequent lessons.

Built for the **Wispr Flow × Scaler Build for Bharat 2026 (Round 2)** hackathon.

---

## 1. The Challenge & Solution

Student pilots experience high cockpit workload during training sorties. Valuable reflections about navigation drift, VOR radial orientation, radio calls, approach stability, and crosswind landings fade quickly after landing. Without structured post-flight notes, learning gaps are hard to track across lessons and difficult for flight instructors to review asynchronously.

**Flight Debrief AI** solves this with a guided end-to-end loop:

1. **Voice & Text Debriefing (`New Debrief`)**: Students capture post-flight reflections via browser `SpeechRecognition` (with spoken `SpeechSynthesis` prompts and permanent editable text fallback) across English (`en-IN`), Hindi (`hi-IN`), Tamil (`ta-IN`), and Telugu (`te-IN`).
2. **AI-Powered Structured Debrief (`FlightDebriefAI`)**: The backend analyzes the student's transcript and session context via **OpenRouter** (using strict educational system rules and JSON schema validation) to summarize reflections, surface learning gaps with student evidence and confidence levels, recommend 3–5 targeted study actions, and generate next-flight recall questions—without ever overwriting the student's original words or inventing flight events.
3. **Local Rule-Engine Fallback**: If `OPENROUTER_API_KEY` is absent, rate limits/timeouts occur, or `/api/*` is offline, the deterministic rule engine (`src/engine/debriefEngine.ts`, `src/engine/fallbackRecommendations.ts`) generates structured reports locally and labels them clearly as **Local fallback used** (never claiming fallback output came from OpenRouter).
4. **Instructor Review & Approval (`Instructor Review`)**: Instructors retain final authority—inspecting the original transcript, student reflection, and AI suggestions separately, adding official observations and corrections, and either approving (`APPROVED`) or returning (`RETURNED_FOR_CHANGES`) with a mandatory explanation.
5. **Long-Term Learning Progress & Next-Flight Prep**: Instructor-approved debriefs feed analytics charts, topic frequency breakdowns, study flashcards, and personalized **Next-Flight Preparation** checklists.

---

## 2. Implemented Features

- **Student Dashboard**: Profile overview, status metrics (`Pending Review`, `Returned`, `Approved`), recent flight activity, recurring learning indicators, AI/fallback study summary, and quick **Start Flight Debrief** CTA.
- **Voice & Text Debriefing**: Pre-debrief sortie setup, live browser Web Speech recognition with permission/error handling, editable transcript turns, adaptive rule-based follow-ups, and non-blocking `Analysing reflection...` workflow.
- **AI-Generated Structured Debrief & Diagnostics**: `FlightDebriefAI` OpenRouter analysis (`AI analysis completed` vs `AI analysis unavailable` / `Local fallback used`), retry button, and **Test AI Connection** diagnostic tool in **Settings** reporting status, model, response time, and active mode without leaking keys.
- **Learning Gap Identification & Educational Revision Recommendations**: Extracts difficulties grounded in the student's own reflection across `Air Navigation`, `Meteorology`, `Air Regulations`, `Flight Procedures`, and `Aircraft Handling`.
- **Instructor Review & Approval**: Queue filtering (`Pending Review`, `Returned for Changes`, `Approved`, `All`), transcript viewer, official observations/corrections, recommended topic assignment, mandatory return comment validation, and approval sign-off.
- **Learning Progress & Study Resources**: Category frequency charts, chronological reflection pattern chart, contributing-debrief drill-down, and 15 original study modules with interactive flashcards.
- **Next-Flight Preparation**: Personalized pre-sortie study plan (`AIRecommendationsPanel`) with clickable supporting approved debrief links, separate student vs instructor vs AI cards, recall questions, and persistent checklist.
- **Admin Dashboard**: Flying School Coordinator view for monitoring school-wide rosters, reassigning student instructors, and inspecting pending review counts.

---

## 3. Technology Stack (Confirmed in Source)

| Layer | Implementation |
| --- | --- |
| Frontend | React 18 (`react`, `react-dom`), TypeScript, Vite 7, Tailwind CSS v4, Lucide Icons |
| Backend API | Node HTTP dev/container server ([server/devServer.ts](server/devServer.ts)) & Vercel Serverless Functions (`api/*.ts`) |
| AI Integration | Modular [server/ai/flightDebriefAI.ts](server/ai/flightDebriefAI.ts) & [server/ai/openrouterProvider.ts](server/ai/openrouterProvider.ts) (`POST {OPENROUTER_BASE_URL}/chat/completions`, `Bearer` auth, `HTTP-Referer`, `X-OpenRouter-Title`), plus optional Gemini provider ([server/ai/geminiProvider.ts](server/ai/geminiProvider.ts)) |
| Safety & Cost Controls | Educational guardrails ([server/ai/guardrails.ts](server/ai/guardrails.ts)), IP rate limiter ([server/rateLimiter.ts](server/rateLimiter.ts)), reflection & approved-debrief caching |
| Local Fallback Engine | Deterministic NLP & analytics ([src/engine/debriefEngine.ts](src/engine/debriefEngine.ts), [src/engine/analyticsEngine.ts](file:///Volumes/Project%20Files/Personal%20Project%20files/Flight%20Debrief%20AI/src/engine/analyticsEngine.ts), [src/engine/fallbackRecommendations.ts](src/engine/fallbackRecommendations.ts)) |
| Persistence | Dual backend store ([server/repository.ts](server/repository.ts)): Supabase Postgres ([supabase/schema.sql](supabase/schema.sql)) or local shared JSON (`.data/shared-demo-db.json`), plus browser `IndexedDB` (`flight_debrief_ai_db`) + `localStorage` fallback ([src/storage/db.ts](src/storage/db.ts)) |
| Voice Input / Output | Browser Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) & `window.speechSynthesis` ([src/services/speechService.ts](src/services/speechService.ts)) |
| Testing | Vitest, JSDOM, React Testing Library (`tests/`) |
| Containers | Docker Compose ([docker-compose.yml](docker-compose.yml)): Nginx frontend ([Dockerfile](Dockerfile), [nginx.conf](nginx.conf)) + Node backend ([Dockerfile.api](Dockerfile.api)) |

---

## 4. Architecture Interaction

- **Browser SPA (`src/`)** communicates via [src/services/apiClient.ts](src/services/apiClient.ts) to `/api/*` routes (`/api/health`, `/api/state`, `/api/debriefs`, `/api/debrief-analyze`, `/api/ai-recommendations`, `/api/ai-test`, `/api/students`, `/api/study-progress`).
- **Server API (`api/` & `server/`)** reads `.env` exclusively on the server (`server/env.ts`), persists shared state to Supabase Postgres or `.data/shared-demo-db.json`, and calls OpenRouter over HTTPS without exposing `OPENROUTER_API_KEY` to browser code or `dist/` bundles.
- **Offline / No-Key Resilience**: If OpenRouter fails or `OPENROUTER_API_KEY` is omitted, the backend returns deterministic local rule-engine output. If `/api/*` itself is unreachable, the frontend falls back to browser `IndexedDB`.

See [docs/architecture.md](docs/architecture.md) and [docs/features.md](docs/features.md) for detailed diagrams and feature documentation.

---

## 5. Running with Docker Compose (Recommended)

A single command builds and starts both the **Node API backend** (`3001`, persisted volume `flight_debrief_data:/app/.data`) and **Nginx frontend** (`8080`, proxying `/api/` to `backend:3001` with health checks):

```bash
docker compose up --build
```

Then open **`http://localhost:8080`**.

- **No API key required to start**: The dashboard and full student/instructor workflows start immediately without `.env` or `OPENROUTER_API_KEY` using `.data/shared-demo-db.json` and the local rule-engine fallback.
- To enable live OpenRouter AI inside Docker, create a local `.env` from `.env.example` (or export `OPENROUTER_API_KEY` in your shell) before running `docker compose up --build`. Keys are passed at runtime via environment variables and are never baked into Docker images (`.dockerignore` excludes `.env` and `node_modules`).
- Stop containers with `docker compose down`.

> **Environment Note:** Docker was not installed in the verification workspace (`docker not found`), so `docker compose up --build` has not been executed locally here and should be verified on a Docker-enabled host.

---

## 6. Running Locally Without Docker

### Prerequisites
- Node.js 20+ and npm

### Install & Start

```bash
git clone https://github.com/techievarunai-dev/flight-debrief-ai.git
cd flight-debrief-ai
npm install
npm run dev
```

Open **`http://localhost:5173`** (Vite proxies `/api` to the local Node server at `http://127.0.0.1:3001`).

### Automated Tests & Production Build

```bash
npm run lint   # TypeScript verification for frontend & server
npm test       # Vitest unit, API, guardrail, fallback, and React E2E tests
npm run build  # Production bundle (dist/)
```

---

## 7. OpenRouter Environment Configuration

Copy `.env.example` to `.env` for local AI configuration (never commit `.env` or prefix keys with `VITE_`):

```bash
cp .env.example .env
```

Key server-side variables in [`.env.example`](.env.example):

```env
AI_PROVIDER=openrouter
OPENROUTER_API_KEY=
OPENROUTER_BASE_URL=https://openrouter.ai/api/v1
OPENROUTER_MODEL=openrouter/free
OPENROUTER_SITE_URL=http://localhost:5173
OPENROUTER_APP_NAME=Flight Debrief AI
```

- `OPENROUTER_API_KEY` is **optional** to launch and explore the entire application; without it, local rule-based debriefing and fallback recommendations remain active.
- If a configured `:free` slug (such as `inclusionai/ling-3.2-flash:free`) returns an upstream `404` unavailable error, `FlightDebriefAI` reports the actual provider error and activates the local rule fallback rather than silently switching models.

---

## 8. Demo Accounts (Fictional Sample Data)

Switch roles in the sticky header (`Student` | `Instructor` | `Flying School Admin`):

- **Sample Students** (*Skyward Sample Flying Academy (Demo)*):
  - `Aarav Sharma` (`STD-104`) — Cross-Country Navigation Phase
  - `Priya Nair` (`STD-108`) — Circuit Consolidation & Crosswind Phase
  - `Karthik Reddy` (`STD-112`) — Upper-Air Handling & Forced Landings
- **Sample Instructors**:
  - `Capt. Vikram Malhotra`, `Capt. Ananya Deshmukh`, `Capt. Rajesh Kulkarni`
- **Flying School Admin**: Sample academy coordinator view for roster and instructor-assignment management.

---

## 9. Screenshots

Screenshot placement and capture notes are maintained in [docs/screenshots/README.md](docs/screenshots/README.md). Genuine browser captures were not generated in this environment because Chrome DevTools remote debugging was unavailable.

---

## 10. Safety Disclaimer & Limitations

> **Educational-Use Disclaimer:** Flight Debrief AI is strictly an educational post-flight reflection and study-preparation tool. It does **not** provide real-time cockpit instructions, flight-safety decisions, aircraft defect diagnosis, maintenance/airworthiness assessments, or pilot competency certification, and it never replaces qualified flight instructors or approved aviation manuals.

### Current Limitations
- **Role Simulation Only**: Header role/profile switching is a demonstration selector rather than multi-tenant OAuth authentication.
- **Browser Voice Compatibility**: `SpeechRecognition` and `SpeechSynthesis` quality for Indian regional languages depends on browser/OS speech packs; editable text fallback is always available.
- **Client-Local Fallback Storage**: When running purely offline without `/api/*`, data persists only in the current browser's `IndexedDB`.
- **Docker & Screenshots Uncaptured Here**: `docker` and Chrome DevTools remote debugging were unavailable in the workspace environment.

---

## 11. License

Licensed under the [MIT License](LICENSE).
