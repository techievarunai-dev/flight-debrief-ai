# Flight Debrief AI — Architecture Documentation

This document describes the implemented full-stack architecture of **Flight Debrief AI** as verified in the repository source code.

## System Overview

Flight Debrief AI uses a **React 18 + TypeScript SPA frontend** paired with **server-side `/api/*` endpoints** (compatible with Vercel Serverless Functions and the local Node HTTP dev server) so shared demo state persists across browsers and AI API credentials never touch client code. When `/api/*` is unreachable, the frontend falls back cleanly to browser **IndexedDB** (`flight_debrief_ai_db`) and deterministic rule-based recommendations.

```mermaid
flowchart TB
  subgraph Browser["User Browser (Client-Side SPA)"]
    UI["React Views & AIRecommendationsPanel\n(Dashboard, NewDebrief, History, Progress, Resources, Prep, Review, Admin, Settings)"]
    Ctx["AppContext & apiClient\n(src/context/AppContext.tsx, src/services/apiClient.ts)"]
    Speech["Web Speech Wrapper\n(src/services/speechService.ts)"]
    RuleEngine["Local Rule-Based Engines\n(debriefEngine.ts, analyticsEngine.ts, fallbackRecommendations.ts)"]
    IDB[("Offline IndexedDB Cache\n+ localStorage Fallback\n(src/storage/db.ts)")]
  end

  subgraph API["Serverless / Local Node API (/api/*)"]
    Routes["Vercel Handlers & devServer.ts\n(/api/health, /api/state, /api/debriefs,\n/api/debrief-analyze, /api/ai-test,\n/api/students, /api/study-progress, /api/ai-recommendations)"]
    Repo["Shared Repository & Idempotent Seeder\n(server/repository.ts)"]
    AIService["AI Services: FlightDebriefAI & RecommendationService\n(server/ai/flightDebriefAI.ts, recommendationService.ts)"]
    Guardrails["Safety Guardrails & Schema Sanitizer\n(server/ai/guardrails.ts)"]
    RateLimit["IP Window Rate Limiter\n(server/rateLimiter.ts)"]
    OpenRouterAdapter["OpenRouter & Gemini Provider Adapters\n(server/ai/openrouterProvider.ts, geminiProvider.ts)"]
  end

  subgraph CloudOrLocal["Server-Only External Services & Storage"]
    Supabase[("Supabase Postgres + RLS\n(supabase/schema.sql)")]
    LocalStore[("Local Shared JSON Store\n(.data/shared-demo-db.json)")]
    OpenRouterAPI["OpenRouter API v1 (/chat/completions)\n& Optional Google Gemini API"]
  end

  UI <--> Ctx
  UI --> Speech
  UI --> RuleEngine
  Ctx <--> IDB
  Ctx <-- "/api/* HTTP JSON" --> Routes
  Routes --> Repo
  Routes --> AIService
  Repo <-- "SUPABASE_SERVICE_ROLE_KEY" --> Supabase
  Repo <-- "Fallback when Supabase unset" --> LocalStore
  AIService --> Guardrails
  AIService --> RateLimit
  AIService --> OpenRouterAdapter
  AIService --> RuleEngine
  OpenRouterAdapter <-- "HTTPS REST (Server-Only Bearer Key)" --> OpenRouterAPI
```

---

## 1. Frontend Architecture

- **Entry & App Shell ([src/main.tsx](src/main.tsx), [src/App.tsx](src/App.tsx))**: Wraps the application in `AppProvider`, providing desktop sidebar navigation, mobile drawer navigation, sticky header Role Switcher (`STUDENT`, `INSTRUCTOR`, `ADMIN`), sample student selector, toast feedback, and live backend/AI mode footer badge.
- **API Client ([src/services/apiClient.ts](src/services/apiClient.ts))**: Calls `/api/*` endpoints with `AbortController` request timeouts (5s for health checks, 7s for state sync, 15s for AI generation) and surfaces clear error messages on non-2xx responses.
- **AI Recommendations Component ([src/components/AIRecommendationsPanel.tsx](src/components/AIRecommendationsPanel.tsx))**: Displays server-generated Gemini or local fallback recommendations in **Dashboard**, **Learning Progress**, and **Next-Flight Prep**. Explicitly badges the model source (`AI-Generated (gemini-3.6-flash)` vs `Local Rule-Based Fallback`), last generated timestamp, clickable supporting approved debrief IDs, stale-cache prompt when new approved debriefs exist, interactive study flashcards, recall questions, optional educational study focus input (`<= 300` chars), and guardrail notice alerts.
- **Diagnostics UI ([src/views/SettingsView.tsx](src/views/SettingsView.tsx))**: Displays live `/api/health` connection mode (`Supabase Postgres (Connected)`, `Local Shared Demo Store (Connected)`, or `Offline Browser IndexedDB Fallback`) and AI provider configuration status (`configured: boolean` — never secrets).

---

## 2. Backend & Serverless API Layer (`api/*.ts` & `server/`)

All API routes run either as Vercel Serverless Functions (`api/*.ts`) or through `server/devServer.ts` behind Vite's `/api` proxy during `npm run dev`:

- **`GET /api/health` ([api/health.ts](api/health.ts))**: Verifies DB connectivity and reports boolean `ai.configured` + provider/model info without exposing credentials.
- **`GET / POST /api/state` ([api/state.ts](api/state.ts))**: Loads synchronized `students`, `instructors`, `debriefs`, `studyProgress`, and cached `aiRecommendations`; handles `reset-demo`, `clear-debriefs`, and validated snapshot `import` actions.
- **`POST / PUT / DELETE /api/debriefs` ([api/debriefs.ts](api/debriefs.ts))**: Creates/updates submitted, returned, approved, or draft debriefs and permits deleting `DRAFT` debriefs.
- **`POST /api/students` ([api/students.ts](api/students.ts))**: Updates student-to-instructor assignments in Admin view.
- **`POST /api/study-progress` ([api/study-progress.ts](api/study-progress.ts))**: Syncs reviewed topics, saved bookmarks, and Next-Flight checklist items.
- **`GET / POST /api/ai-recommendations` ([api/ai-recommendations.ts](api/ai-recommendations.ts))**: Serves cached or freshly generated study recommendations for a given `studentId` with optional `force` regeneration and `focusQuestion`.

---

## 3. Shared Persistence & Offline Cache

1. **Primary Cloud Database (Supabase Postgres)**:
   - Schema defined in [supabase/schema.sql](supabase/schema.sql) across 6 tables: `schools`, `instructors`, `students`, `debriefs`, `study_progress`, `ai_recommendations`.
   - Row Level Security (`ENABLE ROW LEVEL SECURITY`) is enabled on all tables with zero permissive `anon` policies, so database operations run exclusively through backend `SUPABASE_SERVICE_ROLE_KEY`.
   - `ensureSupabaseSeeded()` in [server/repository.ts](server/repository.ts) checks if `students` is empty, coalesces concurrent startup calls, and seeds idempotently (`ignoreDuplicates: true`).
   - Database outages raise `DatabaseUnavailableError`, which `handleApiError()` converts cleanly into HTTP `503` (`code: 'DATABASE_UNAVAILABLE'`).
2. **Local Shared Store Fallback (`.data/shared-demo-db.json`)**:
   - Used automatically when `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` are blank so local full-stack development requires zero external services.
3. **Browser IndexedDB Cache ([src/storage/db.ts](src/storage/db.ts))**:
   - Mirrors synchronized state locally and keeps student/instructor workflows operational even when offline or static-hosted.

---

## 4. Server-Side AI Recommendation Service & Safety Guardrails

Located in `server/ai/`:

1. **Approved-Records-Only Filter ([server/ai/recommendationService.ts](server/ai/recommendationService.ts))**:
   - Filters strictly for `debrief.studentId === studentId && debrief.status === 'APPROVED'`. Draft, pending, and returned debriefs are never passed to the AI model or cited.
2. **Anonymization & Fingerprint Caching**:
   - Prompts pass callsign (`STD-104 (Demo)`) and training stage rather than student/instructor names.
   - A deterministic fingerprint (`computeApprovedDebriefsFingerprint`) keys `ai_recommendations`. Unchanged approved debriefs return cached results immediately without hitting external AI APIs.
3. **Modular Provider (`geminiProvider.ts`)**:
   - Calls Google Gemini `POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` using header `x-goog-api-key`, `responseMimeType: "application/json"`, a strict `responseJsonSchema`, temperature `0.2`, `maxOutputTokens: 1400`, and a 12-second `AbortController` timeout.
   - Classifies `429` quota exhaustion, auth/model errors, timeouts, and network failures into typed `AIProviderError` fallbacks.
4. **Educational Scope Guardrails (`server/ai/guardrails.ts`)**:
   - `isOperationalGuidanceRequest()` rejects flight-clearance, solo readiness, defect diagnosis, maintenance sign-off, or checkride pass prompts immediately before external API calls (`EDUCATIONAL_REFUSAL_MESSAGE`).
   - `validateAndSanitizeAIOutput()` verifies strict JSON schema shape, filters `supporting_debrief_ids` to the student's actual approved debrief IDs, attaches matched local `STUDY_TOPICS` metadata/flashcards, and blocks responses matching prohibited operational clearance/airworthiness phrases (`containsProhibitedOperationalOutput()`).
5. **Rate Limiting & Deterministic Fallback (`server/rateLimiter.ts`, `src/engine/fallbackRecommendations.ts`)**:
   - Sliding 1-minute (`AI_RATE_LIMIT_MAX_PER_MIN`) and 24-hour (`AI_RATE_LIMIT_MAX_PER_DAY`) limits prevent runaway API usage on public demo URLs.
   - Any missing key, rate-limit hit, HTTP `429`, timeout, invalid JSON, or guardrail violation transparently returns `buildFallbackRecommendations` (`source: 'fallback'`) with an explicit `status_reason`.

---

## 5. Voice Input & Local Debrief Intelligence

- **Debrief Extraction & Adaptive Q&A ([src/engine/debriefEngine.ts](src/engine/debriefEngine.ts))**: Unchanged deterministic clause/lexicon extraction across 5 categories (`Air Navigation`, `Meteorology`, `Air Regulations`, `Flight Procedures`, `Aircraft Handling`), building the 10-section report with `STUDENT`, `INSTRUCTOR`, and `SYSTEM` source tags.
- **Web Speech Wrapper ([src/services/speechService.ts](src/services/speechService.ts))**: Browser `SpeechRecognition` + `SpeechSynthesis` with editable transcript fields and permanent manual text fallback.

---

## 6. Current Limitations

- Role switching in the header is a prototype UI simulation, not OAuth/session-based tenant isolation.
- In-memory rate limiting in `server/rateLimiter.ts` operates per warm server process instance (serverless cold starts reset in-memory buckets; fingerprint DB caching prevents duplicate generation across instances).
- Speech recognition support and regional accuracy depend on the visitor's browser and OS speech packs.
