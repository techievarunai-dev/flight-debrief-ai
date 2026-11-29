# Flight Debrief AI — Architecture Documentation

This document describes the actual implemented architecture of **Flight Debrief AI** as verified in the repository source code.

## System Overview

Flight Debrief AI is a **100% client-side Single-Page Application (SPA)** built with React 18, TypeScript, Vite, and Tailwind CSS. There is no separate backend API server or external database; all conversation processing, learning analytics, and persistence run locally inside the user's browser. For production containerized delivery, a static Nginx server (`nginx:1.27-alpine`) serves the compiled Vite bundle (`dist/`).

```mermaid
flowchart TB
  subgraph Browser["User Browser (Client-Side Runtime)"]
    UI["React Views & Components\n(Dashboard, NewDebrief, History, Progress, Resources, Prep, Review, Admin, Settings)"]
    Ctx["AppContext State Provider\n(src/context/AppContext.tsx)"]
    Speech["Web Speech Wrapper\n(src/services/speechService.ts)"]
    Engine["Local Rule-Based Engines\n(debriefEngine.ts & analyticsEngine.ts)"]
    Data["Seed Profiles & Study Topics\n(seedData.ts & studyTopics.ts)"]
    IDB[("IndexedDB: flight_debrief_ai_db\n+ localStorage Fallback\n(src/storage/db.ts)")]
  end

  subgraph WebAPIs["Native Browser APIs"]
    SR["SpeechRecognition / webkitSpeechRecognition"]
    SS["window.speechSynthesis"]
  end

  subgraph Container["Optional Production Container"]
    Nginx["Nginx Static Server\n(Dockerfile & nginx.conf)"]
  end

  UI <--> Ctx
  UI --> Speech
  Speech <--> SR
  Speech --> SS
  UI --> Engine
  Engine --> Data
  Ctx <--> IDB
  Ctx --> Data
  Nginx -. "Serves static dist/ bundle" .-> Browser
```

---

## 1. Frontend Architecture

- **Entry & Shell ([src/main.tsx](src/main.tsx), [src/App.tsx](src/App.tsx))**: Renders `AppProvider` wrapping `AppShell`, providing a responsive layout with a desktop sidebar, mobile slide-over navigation drawer, sticky top role/profile switcher bar, toast notifications, and a persistent educational scope footer.
- **Reusable UI Layer ([src/components/ui.tsx](src/components/ui.tsx), [src/components/DebriefReportViewer.tsx](src/components/DebriefReportViewer.tsx))**: Provides consistent status pills (`StatusBadge`), attribution badges (`OriginBadge`), category badges (`CategoryBadge`), confirmation dialogs (`ConfirmModal`), safety banners (`SafetyBanner`), and the editable 10-section structured debrief report viewer.
- **View Modules (`src/views/`)**:
  - `DashboardView.tsx` — Role-adaptive home screen (Student Pilot Dashboard, Instructor Overview, or delegates to `AdminConsoleView.tsx`).
  - `NewDebriefView.tsx` — Multi-stage voice-first debrief flow (Flight Setup → Voice/Text Dialogue → Editable Report).
  - `FlightHistoryView.tsx` — Searchable and status-filterable debrief logbook with full record detail inspection and draft deletion.
  - `LearningProgressView.tsx` — Category-wise difficulty/recommendation charts, chronological reflection timeline, and contributing-debrief drill-down.
  - `StudyResourcesView.tsx` — Searchable library of 15 educational modules across 5 categories with interactive flashcards, bookmarks, and review status.
  - `NextFlightPrepView.tsx` — Personalized pre-sortie study plan combining gap-matched modules, recent instructor feedback, and a persistent checklist.
  - `InstructorReviewView.tsx` — Instructor review queue for inspecting transcripts/reports, recording observations/corrections, approving, or returning for changes.
  - `AdminConsoleView.tsx` — Sample student/instructor rosters, interactive student-to-instructor assignment, and academy-wide review counts.
  - `SettingsView.tsx` — Voice/TTS settings, live Web Speech diagnostics, JSON export/import, empty-state clear control, and demo data reset.

---

## 2. Data Flow & State Management

All persisted entities flow through **`AppContext`** ([src/context/AppContext.tsx](src/context/AppContext.tsx)):

1. On initial load, `initializeAndLoadDatabase()` checks IndexedDB for an `initialized` marker. If absent, it seeds sample profiles, debriefs, study progress, and settings from [src/data/seedData.ts](src/data/seedData.ts).
2. Views dispatch updates through `AppContext` actions (`saveDebriefRecord`, `deleteDebriefRecord`, `assignInstructorToStudent`, `toggleReviewedTopic`, `toggleSavedTopic`, `toggleChecklistItem`, `updateSettings`, `resetDemoData`, `importJsonData`).
3. Actions persist asynchronously to IndexedDB (and mirror to `localStorage`) before/alongside updating React state, keeping all derived counts (`pendingCountAll`, `pendingCountForActiveInstructor`, `activeStudentDebriefs`, and `computeStudentAnalytics`) consistent across views.

---

## 3. Debrief Generation ([src/engine/debriefEngine.ts](src/engine/debriefEngine.ts))

Debrief analysis and report generation use deterministic, transparent rules — **no external LLM is called**:

- **Category Detection (`detectCategoriesInText`)**: Matches student text against domain lexicons across 5 categories (`Air Navigation`, `Meteorology`, `Air Regulations`, `Flight Procedures`, `Aircraft Handling`), including English aviation terminology and selected Hindi/Tamil/Telugu keywords.
- **Clause & Signal Extraction (`analyzeStudentTurn`)**: Splits student responses into clauses and classifies strengths (`whatWentWell`), challenges (`difficultiesExperienced`), recalled verbal instructor mentions, and revision intents using positive, difficulty, and negation regex guards.
- **Adaptive Follow-Up Selection (`generateNextCompanionReply`)**: Tracks `askedQuestionIds` across the conversation transcript to prevent repeating questions, acknowledges only the student's actual detected topics, asks category-specific clarifying follow-ups, and covers missing reflection dimensions.
- **Structured Report Synthesis (`generateStructuredReport`)**: Builds a 10-section `DebriefReport` where student statements cite exact turn IDs/numbers (`source: 'STUDENT'`), while rule-derived learning gaps and matched `STUDY_TOPICS` are explicitly tagged `source: 'SYSTEM'`.

---

## 4. Voice Input, Speech Synthesis & Fallback ([src/services/speechService.ts](src/services/speechService.ts))

- **Capability Detection**: Checks `window.SpeechRecognition || window.webkitSpeechRecognition` and `window.speechSynthesis` at runtime.
- **Voice Capture**: When supported, `NewDebriefView` runs recognition with `interimResults = true` and `continuous = true` in the selected locale (`en-IN`, `hi-IN`, `ta-IN`, `te-IN`). Final recognized text populates an editable `<textarea>` (`voice` or `voice-edited` mode) rather than auto-submitting unverified recognition results.
- **Error & Fallback Handling**: Permission denials (`not-allowed`), missing microphones (`audio-capture`), silent endings, and unsupported browsers show explicit user guidance while keeping the manual text input box permanently available.
- **Spoken Prompts**: Uses `window.speechSynthesis` with configurable rate and replay controls per AI prompt; pauses TTS automatically before starting microphone capture.

---

## 5. Instructor Review & Status Lifecycle

`FlightDebrief.status` enforces explicit transitions:

```mermaid
stateDiagram-v2
  [*] --> DRAFT: Generate Report & Save Draft
  DRAFT --> PENDING_REVIEW: Student Submits
  [*] --> PENDING_REVIEW: Student Submits Directly
  PENDING_REVIEW --> APPROVED: Instructor Approves (with timestamp)
  PENDING_REVIEW --> RETURNED_FOR_CHANGES: Instructor Returns (comment required)
  RETURNED_FOR_CHANGES --> PENDING_REVIEW: Student Edits & Resubmits
```

- Every transition appends a `ReviewAuditEvent` (`CREATED_DRAFT`, `SUBMITTED`, `RETURNED_FOR_CHANGES`, `RESUBMITTED`, `APPROVED`) to `reviewHistory`.
- Official instructor observations (`InstructorReviewData`) remain separate from `studentRecalledInstructorNotes` and are presented as an approved final report only when `status === 'APPROVED'`.

---

## 6. Persistence Layer ([src/storage/db.ts](src/storage/db.ts))

- **Primary Store**: Browser IndexedDB database `flight_debrief_ai_db` (schema version `1`) with 5 object stores: `students`, `instructors`, `debriefs`, `studyProgress`, and `meta`.
- **Fallback Store**: Mirrors snapshots to `localStorage` (`flight_debrief_ai_fallback_v1`) and automatically falls back to `localStorage` if IndexedDB is blocked or unavailable (for example, in restricted browser modes or JSDOM test runs).
- **Backup & Restore**: Supports full JSON export (`AppDatabaseSnapshot`) and schema-validated JSON import (`validateImportedSnapshot`).

---

## 7. Prototype Role Simulation

Role switching (`STUDENT`, `INSTRUCTOR`, `ADMIN`) is managed in `AppSettings` and enforced at the UI layer:

- **`STUDENT`**: Accesses personal dashboard, voice debrief creation/resubmission, personal history, personal learning progress, study resources, and next-flight prep. Cannot access instructor approval actions; sidebar pending badge counts only the active student's own pending records.
- **`INSTRUCTOR`**: Accesses Instructor Overview and Instructor Review queue to approve or return submitted debriefs. Blocked from authoring student debriefs.
- **`ADMIN`**: Accesses Flying School Administration Overview (student/instructor rosters, persistent instructor reassignments, school-wide counts) and read-only debrief inspection without instructor sign-off privileges.

> Note: This is a client-side demonstration simulation, not production authentication or server-side authorization.

---

## 8. Current Limitations & Future Extension Possibilities

### Current Limitations
- No server-side database, multi-user sync, or cryptographic authentication.
- Speech recognition availability and regional language accuracy vary by browser and OS.
- Rule-based NLP uses keyword and clause patterns rather than semantic language understanding.
- Sample data and educational modules are fictional/illustrative only.

### Future Extension Possibilities
- Optional backend API (e.g., PostgreSQL + OAuth/OIDC) for multi-device academy sync and real role-based access control.
- Offline Whisper/WASM local speech transcription to eliminate browser vendor SpeechRecognition differences.
- Instructor-authored custom curriculum rubrics and flying-school-specific POH/SOP checklist templates.
- PDF logbook export and multi-sortie trend cohorts across flight training phases.
