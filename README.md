# Flight Debrief AI

**Turn every flight into a better next flight.**

An inclusive, voice-first flight-training reflection companion prototype that helps student pilots structure post-flight debriefs, receive instructor-reviewed feedback, and organize targeted ground preparation with AI-assisted educational study recommendations.

---

## 1. Overview

**Flight Debrief AI** is an educational web application built for student pilots and flight instructors in Indian flying schools under the **Inclusive Education** theme. It combines:

- **Voice-First Reflection & Multilingual Interface**: Browser Web Speech API (`SpeechRecognition` + `SpeechSynthesis`) with permanent text fallback across English (`en-IN`), Hindi (`hi-IN`), Tamil (`ta-IN`), and Telugu (`te-IN`) modes.
- **Deterministic Post-Flight Structuring**: Transparent local rule-based extraction (`src/engine/debriefEngine.ts`) builds an editable 10-section debrief report with turn-level attribution (`STUDENT`, `INSTRUCTOR`, `SYSTEM`).
- **Shared Persistence Architecture**: Synchronizes demo records across roles via server `/api/*` endpoints backed by **Supabase Postgres** (`SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`), a local shared JSON store (`.data/shared-demo-db.json`) when Supabase env vars are omitted, and an offline browser **IndexedDB** (`flight_debrief_ai_db`) fallback.
- **Real Server-Side AI Study Recommendations**: An optional modular AI service (`server/ai/recommendationService.ts`) using **Google Gemini (`gemini-3.6-flash`)** over HTTPS strictly on instructor-approved debriefs, protected by educational scope guardrails, fingerprint caching, server-side rate limiting, and automatic rule-based fallback (`src/engine/fallbackRecommendations.ts`) if keys are missing or quota is exhausted.

---

## 2. Problem Statement

Student pilots frequently experience high cockpit workload during training sorties. Immediately after landing, valuable lessons about airwork, navigation drift, radio calls, or checklist pacing fade quickly before the student sits down to review notes or prepare for the next flight. Existing post-flight notes are often unstructured, hard to track across learning categories, and difficult for instructors to review asynchronously—especially for learners who express reflections more comfortably by speaking or across regional Indian languages.

---

## 3. Solution & Workflow

```text
Student Reflects (Voice or Text)
        │
        ▼
Local Rule Engine Generates Editable 10-Section Report
        │
        ├── Save Draft ─────────────────────────► DRAFT
        │
        └── Submit to Instructor ───────────────► PENDING_REVIEW  (Shared DB / API)
                                                        │
                     ┌──────────────────────────────────┴──────────────────────┐
                     ▼                                                         ▼
       Instructor Returns (Comment Required)                    Instructor Approves (Timestamped)
                     │                                                         │
                     ▼                                                         ▼
           RETURNED_FOR_CHANGES                                            APPROVED
                     │                                                         │
                     └── Student Edits & Resubmits ──► PENDING_REVIEW          ▼
                                                               Server AI Analyzes Approved Records
                                                               (Gemini 3.6 Flash + Safety Guardrails
                                                                + Rule-Based Fallback)
                                                                               │
                                                                               ▼
                                                               Personalised Educational Study Plan
```

1. **Voice-First Reflection with Reliable Text Fallback**: Students dictate or type post-flight reflections, review live transcripts, and answer non-repeating adaptive follow-ups.
2. **Structured Instructor Review Loop**: Instructors review submitted transcripts and 10-section reports in the shared workspace, record official observations and misunderstandings corrected, assign study modules, and either approve (`APPROVED`) or return (`RETURNED_FOR_CHANGES`) with a mandatory explanation.
3. **Educational Study Recommendations (Approved Debriefs Only)**: The server AI service reads only `APPROVED` debriefs, separates student self-reported difficulties from confirmed instructor observations, links every topic directly to supporting approved debrief IDs, and falls back deterministically when offline or unconfigured.
4. **Safety Guardrails**: Rejects operational flight guidance, cockpit decisions, defect diagnosis, maintenance/airworthiness determinations, or readiness/certification sign-offs in both user prompts and AI outputs.

---

## 4. Target Users

- **Student Pilots**: Reflect immediately after sorties, track returned vs. approved debriefs, review AI-generated or fallback study modules linked to approved debriefs, and complete pre-flight revision checklists.
- **Flight Instructors**: Review assigned student submissions across sessions, inspect original voice/text transcripts, record official observations and clarifications, and assign targeted revision topics.
- **Flying School Coordinators (Admin Simulation)**: View academy-wide student and instructor rosters, update student-to-instructor assignments, inspect shared backend/AI diagnostics, and monitor pending review counts.

---

## 5. Technology Stack (Confirmed in Source)

| Layer | Confirmed Implementation |
| --- | --- |
| Frontend Framework | React 18 (`react`, `react-dom`) + TypeScript |
| Build & Dev Tooling | Vite 7 (`vite`, `@vitejs/plugin-react`), local API proxy (`/api` → `127.0.0.1:3001`) |
| Styling & Icons | Tailwind CSS v4 (`@tailwindcss/vite`) + Lucide Icons (`lucide-react`) |
| Backend / Serverless API | Vercel Serverless Functions (`api/*.ts`) + local Node HTTP dev server (`server/devServer.ts`) |
| Shared Persistence | **Supabase Postgres** (`@supabase/supabase-js`, [supabase/schema.sql](supabase/schema.sql)) with automatic idempotent seeding, or local file store (`.data/shared-demo-db.json`), plus offline browser **IndexedDB** (`flight_debrief_ai_db`) |
| AI Integration | Server-side modular provider (`server/ai/geminiProvider.ts`, default `gemini-3.6-flash` via REST `v1beta` structured JSON schema) + educational guardrails (`server/ai/guardrails.ts`) + rate limiter (`server/rateLimiter.ts`) + rule-based fallback (`src/engine/fallbackRecommendations.ts`) |
| Voice & Audio | Native Browser Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) & `window.speechSynthesis` ([src/services/speechService.ts](src/services/speechService.ts)) |
| Testing | Vitest + JSDOM + React Testing Library (`vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`) |
| Hosting / Container | Vercel configuration ([vercel.json](vercel.json)); optional static Nginx container ([Dockerfile](Dockerfile), [docker-compose.yml](docker-compose.yml)) |

---

## 6. Architecture Overview

Frontend views communicate through `AppContext` ([src/context/AppContext.tsx](src/context/AppContext.tsx)) and [src/services/apiClient.ts](src/services/apiClient.ts) to `/api/*` endpoints (`/api/health`, `/api/state`, `/api/debriefs`, `/api/students`, `/api/study-progress`, `/api/ai-recommendations`). All secrets (`GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) remain strictly server-side and are never bundled into `dist/`.

See [docs/architecture.md](docs/architecture.md) for the full system diagram, database schema, AI contract, guardrail checks, and module breakdown.

---

## 7. Installation and Local Setup

### Prerequisites

- **Node.js 20+** and **npm**
- Modern browser such as **Google Chrome** or **Microsoft Edge** (for Web Speech API testing; manual text fallback works in any modern browser)

### Clone & Install

```bash
git clone https://github.com/techievarunai-dev/flight-debrief-ai.git
cd flight-debrief-ai
npm install
```

### Environment Variables (`.env`)

Copy [.env.example](.env.example) to `.env` if you want to enable real Gemini recommendations or connect Supabase Postgres locally. **No keys are required to launch the demo** — without `.env`, the local API automatically uses `.data/shared-demo-db.json` and the local rule-based fallback.

```bash
cp .env.example .env
```

Server-side variables (never prefix these with `VITE_`):

| Variable | Default / Required | Purpose |
| --- | --- | --- |
| `AI_PROVIDER` | `gemini` | Active server AI provider adapter |
| `AI_MODEL` | `gemini-3.6-flash` | Gemini model ID verified against Google Gemini API docs |
| `GEMINI_API_KEY` | Optional locally; required for live Gemini | Server-only API key from Google AI Studio |
| `SUPABASE_URL` | Optional locally; recommended on Vercel | Your Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Optional locally; required with Supabase | Server-only service role key (bypasses RLS strictly on backend) |
| `AI_RATE_LIMIT_MAX_PER_MIN` | `6` | Per-client-IP 1-minute AI burst limit |
| `AI_RATE_LIMIT_MAX_PER_DAY` | `60` | Per-client-IP 24-hour AI request quota cap |
| `LOCAL_API_PORT` | `3001` | Local Node API server port proxied by Vite (`/api`) |

---

## 8. Running Locally & Testing

### Full-Stack Local Development Server

Runs both the local `/api/*` server (`127.0.0.1:3001`) and Vite frontend (`localhost:5173`):

```bash
npm run dev
```

Open `http://localhost:5173` in your browser.

### Separate Client / API Commands

```bash
npm run dev:api      # Local Node HTTP API only (127.0.0.1:3001)
npm run dev:client   # Vite dev frontend only (localhost:5173)
```

### Automated Verification

```bash
npm run lint   # TypeScript check for frontend (tsconfig.json) & server/api (tsconfig.server.json)
npm test       # Vitest suites: debrief engine, backend API/guardrails/Gemini mocks, and React workflows
npm run build  # Production frontend bundle (tsc -b && vite build -> dist/)
```

### Static Docker Preview (Offline Mode)

A static multi-stage [Dockerfile](Dockerfile) + [docker-compose.yml](docker-compose.yml) builds `dist/` and serves it via Nginx on port `8080` (useful for frontend offline mode using IndexedDB + rule fallback, without Node `/api/*` serverless routes):

```bash
docker compose up --build
```

> **Note:** Docker was not installed in the verification workspace, so `docker compose up --build` has not been executed locally here.

---

## 9. Public Deployment (Vercel + Supabase + Gemini)

This repository includes ready-to-deploy [vercel.json](vercel.json), `api/*.ts` serverless endpoints, [supabase/schema.sql](supabase/schema.sql), and [supabase/seed.sql](supabase/seed.sql).

### Step 1: Set Up Supabase Postgres

1. Create a free Supabase project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** and execute [supabase/schema.sql](supabase/schema.sql) to create tables (`schools`, `instructors`, `students`, `debriefs`, `study_progress`, `ai_recommendations`) with Row Level Security (`ENABLE ROW LEVEL SECURITY`) enabled so direct public `anon` table access is blocked.
3. Optionally execute [supabase/seed.sql](supabase/seed.sql) (backend startup also runs an idempotent seed automatically on first request if tables are empty).
4. In **Project Settings → API**, copy your **Project URL** (`SUPABASE_URL`) and **service_role secret key** (`SUPABASE_SERVICE_ROLE_KEY`).

### Step 2: Obtain a Google Gemini API Key

1. Generate a free-tier API key in Google AI Studio.
2. Confirm model `gemini-3.6-flash` (or another active model) is available for your key.

### Step 3: Deploy to Vercel

1. Import `techievarunai-dev/flight-debrief-ai` in Vercel (`Framework Preset: Vite`, matching [vercel.json](vercel.json)).
2. Under **Project Settings → Environment Variables**, add:
   - `AI_PROVIDER` = `gemini`
   - `AI_MODEL` = `gemini-3.6-flash`
   - `GEMINI_API_KEY` = *(your Google AI Studio key)*
   - `SUPABASE_URL` = *(your Supabase project URL)*
   - `SUPABASE_SERVICE_ROLE_KEY` = *(your Supabase service_role key)*
   - `AI_RATE_LIMIT_MAX_PER_MIN` = `6`
   - `AI_RATE_LIMIT_MAX_PER_DAY` = `60`
3. Deploy and verify `https://<your-vercel-app>/api/health` shows `"mode": "supabase"`, `"connected": true`, and `"configured": true` (boolean only; keys are never returned).

---

## 10. Demo Accounts (Prototype Simulation)

Switch roles via the top header **Role Switcher** (`Student` | `Instructor` | `Flying School Admin`) and switch active sample profiles via **Settings** or the header dropdown:

- **Sample Students** (*Skyward Sample Flying Academy (Demo)*):
  - `Aarav Sharma` (`STD-104`) — Cross-Country Navigation Phase (default, 6 sample debriefs spanning Approved, Pending Review, Returned for Changes, and Draft)
  - `Priya Nair` (`STD-108`) — Circuit Consolidation & Crosswind Phase
  - `Karthik Reddy` (`STD-112`) — Upper-Air Handling & Forced Landings
- **Sample Instructors**:
  - `Capt. Vikram Malhotra` — Senior Flight Instructor (Sample)
  - `Capt. Ananya Deshmukh` — Flight Instructor (Sample)
  - `Capt. Rajesh Kulkarni` — Flight Instructor (Sample)
- **Flying School Admin**: Prototype coordinator simulation for viewing academy rosters, reassigning instructors, and checking shared backend/AI diagnostics.

> **Prototype Authentication Notice:** Role switching and sample profiles are UI demo selectors so judges can test multi-role review flows without signup friction—they do **not** provide multi-tenant login authentication.

---

## 11. Known Limitations

- **Deployment Accounts**: `vercel` and `supabase` CLIs / account tokens were not configured in the local build environment, so cloud provisioning requires connecting your own Vercel, Supabase, and Google AI Studio accounts as documented above.
- **Browser Speech Variability**: Web Speech `SpeechRecognition` and `SpeechSynthesis` quality for English, Hindi, Tamil, and Telugu vary by OS/browser; manual text input works everywhere.
- **Educational Demo Scope**: All student/instructor identities, aircraft registrations (`VT-FDA`, etc.), and study flashcards are fictional sample data.
- **Screenshots Pending**: Genuine browser screenshots have not been committed to `docs/screenshots/` yet ([docs/screenshots/README.md](docs/screenshots/README.md)).

---

## 12. Safety and Educational-Use Disclaimer

> Flight Debrief AI is strictly for educational post-flight reflection and study preparation. It does not provide operational flight instructions, flight-safety decisions, aircraft defect diagnosis, maintenance approval, airworthiness determinations, or pilot readiness/certification sign-offs. Always follow your qualified flight instructor and approved aircraft/training manuals.

---

## 13. License

Licensed under the [MIT License](LICENSE).
