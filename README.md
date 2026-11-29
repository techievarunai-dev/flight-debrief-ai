# Flight Debrief AI

**Turn every flight into a better next flight.**

An inclusive, voice-first flight-training reflection companion prototype that helps student pilots structure post-flight debriefs, receive instructor-reviewed feedback, and organize targeted ground preparation before their next lesson.

---

## 1. Overview

**Flight Debrief AI** is an early-stage educational web prototype built for student pilots and flight instructors in Indian flying schools under the **Inclusive Education** hackathon theme. It runs **100% locally in the browser** with zero paid API subscriptions, zero external LLM runtime calls, and zero mandatory API keys, combining browser Web Speech capabilities, a transparent rule-based debrief intelligence engine, and local `IndexedDB` persistence.

---

## 2. Problem Statement

Student pilots frequently experience high cockpit workload during training sorties. Immediately after landing, valuable lessons about airwork, navigation drift, radio calls, or checklist pacing fade quickly before the student sits down to review notes or prepare for the next flight. Existing post-flight notes are often unstructured, hard to track over time across learning categories, and difficult for instructors to review asynchronously—especially for learners who express reflections more comfortably by speaking or across regional Indian languages.

---

## 3. Solution

Flight Debrief AI turns post-flight reflection into a structured, conversational workflow:

1. **Voice-First Reflection with Reliable Text Fallback**: Students reflect verbally via browser `SpeechRecognition` (or type seamlessly anytime) in English, Hindi, Tamil, or Telugu interface modes, with live editable transcripts and spoken `SpeechSynthesis` prompts.
2. **Transparent Local Rule-Based Intelligence**: A deterministic local engine detects aviation topics across five categories, extracts student-reported strengths and difficulties without inventing facts, asks non-repeating adaptive follow-ups, and builds an editable 10-section report.
3. **Structured Instructor Review Loop**: Instructors review the student's actual conversation transcript and generated report, add official observations and corrections, recommend study modules, and either approve (`APPROVED`) or return (`RETURNED_FOR_CHANGES`) with a mandatory explanation.
4. **Actionable Learning Indicators & Study Prep**: Recurring topics across submitted and approved debriefs feed category drill-downs, revision flashcards, and a personalized Next-Flight Preparation checklist.

---

## 4. Target Users

- **Student Pilots**: Reflect immediately after sorties, track returned vs. approved debriefs, visualize recurring study categories, and complete pre-flight revision checklists.
- **Flight Instructors**: Review assigned student submissions asynchronously, inspect original voice/text transcripts, record official observations and clarifications, and assign targeted revision topics.
- **Flying School Coordinators (Admin Simulation)**: View academy-wide student and instructor rosters, update student-to-instructor assignments, and monitor pending review counts.

---

## 5. Core Features

- **Student Pilot Dashboard**: Profile summary, status metrics (Completed, Pending Review, Returned, Approved), recent flight activity, recurring learning indicators, reflection timeline, and primary **Start Flight Debrief** CTA.
- **Voice-First Conversational Debrief**: Pre-debrief sortie setup, live microphone controls with honest permission/error handling, editable transcript, manual text fallback, `SpeechSynthesis` replay, per-turn editing, and live rule-based signal trace.
- **10-Section Editable Debrief Report**: Flight info, exercises practised, reflection summary, what went well, difficulties experienced, instructor review/recall (strictly separated), rule-based learning gaps, concepts to revise, next-lesson prep suggestions, and personal student notes.
- **Instructor Review Portal**: Queue filtering (`Pending Review`, `Returned for Changes`, `Approved`, `All`), transcript viewer, official observations/corrections, recommended study module selector, mandatory return comment validation, and approval timestamps.
- **Searchable Flight History**: Keyword search, status filter tabs, audit trail (`reviewHistory`), print-friendly layout, draft deletion, and edit-and-resubmit for returned debriefs.
- **Learning Progress Analytics**: Category frequency charts, chronological reflection pattern chart, click-through drill-down to contributing debriefs, and explicit educational learning-indicator disclaimers.
- **Study Resources & Next-Flight Preparation**: 15 original educational study modules across 5 categories with interactive flashcards, bookmarks (`Save for Later`), completion tracking (`Mark as Reviewed`), and a persistent pre-flight checklist.
- **Flying School Admin View & Data Portability**: Student-to-instructor reassignment, school-wide counts, JSON data export/import with validation, empty-state clear control, and one-click demo data reset.

---

## 6. Product Workflow

```text
Student Reflects (Voice or Text)
        │
        ▼
Local Rule Engine Generates Editable 10-Section Report
        │
        ├── Save Draft ─────────────────────────► DRAFT
        │
        └── Submit to Instructor ───────────────► PENDING_REVIEW
                                                        │
                     ┌──────────────────────────────────┴──────────────────────┐
                     ▼                                                         ▼
       Instructor Returns (Comment Required)                    Instructor Approves (Timestamped)
                     │                                                         │
                     ▼                                                         ▼
           RETURNED_FOR_CHANGES                                            APPROVED
                     │                                                         │
                     └── Student Edits & Resubmits ──► PENDING_REVIEW          ▼
                                                                   Student Views Approved Report
                                                                   & Updated Learning Progress
```

---

## 7. Technology Stack (Confirmed in Source)

| Layer | Confirmed Implementation |
| --- | --- |
| Frontend Framework | React 18 (`react`, `react-dom`) + TypeScript |
| Build & Dev Tooling | Vite 7 (`vite`, `@vitejs/plugin-react`) |
| Styling & Icons | Tailwind CSS v4 (`@tailwindcss/vite`) + Lucide Icons (`lucide-react`) |
| Browser Persistence | Browser `IndexedDB` (`flight_debrief_ai_db`) with `localStorage` fallback ([src/storage/db.ts](src/storage/db.ts)) |
| Voice & Audio | Native Browser Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) & `window.speechSynthesis` ([src/services/speechService.ts](src/services/speechService.ts)) |
| Debrief Intelligence | Local deterministic rule & keyword/clause engine ([src/engine/debriefEngine.ts](src/engine/debriefEngine.ts), [src/engine/analyticsEngine.ts](src/engine/analyticsEngine.ts)) |
| Testing | Vitest + JSDOM + React Testing Library (`vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`) |
| Container Serving | Multi-stage Docker build + Nginx (`nginx:1.27-alpine`) via [Dockerfile](Dockerfile), [docker-compose.yml](docker-compose.yml), and [nginx.conf](nginx.conf) |

---

## 8. Architecture Overview

Flight Debrief AI runs purely in the client browser without a separate backend API server or external database. All state flows through `AppContext` ([src/context/AppContext.tsx](src/context/AppContext.tsx)), persisting to IndexedDB and powering role-specific views across Student, Instructor, and Admin simulations.

See [docs/architecture.md](docs/architecture.md) for the full architecture guide, Mermaid diagram, state transitions, and module breakdown.

---

## 9. Screenshots

Screenshot placement and capture instructions are maintained in [docs/screenshots/README.md](docs/screenshots/README.md).

Expected real-browser captures in `docs/screenshots/`:
- `docs/screenshots/student-dashboard.png` — Student Dashboard
- `docs/screenshots/voice-debrief.png` — Voice Debrief Interface
- `docs/screenshots/instructor-review.png` — Instructor Review Portal
- `docs/screenshots/admin-dashboard.png` — Flying School Admin Dashboard
- `docs/screenshots/next-flight-prep.png` — Next-Flight Preparation

*(Genuine screenshot images are not yet committed to `docs/screenshots/` because live Chrome DevTools automation was unavailable in the build environment; no synthetic/fake screenshots are included.)*

---

## 10. Installation and Setup

### Prerequisites

- **Node.js 20+** (verified on `v22.17.0`) and **npm** (verified on `10.9.2`)
- Modern browser such as **Google Chrome** or **Microsoft Edge** (for Web Speech API testing; text fallback works in any modern browser)

### Clone & Install

```bash
git clone https://github.com/techievarunai-dev/flight-debrief-ai.git
cd flight-debrief-ai
npm install
```

---

## 11. How to Run Locally

### Development Server

```bash
npm run dev
```

Open `http://localhost:5173` in your browser.

### Production Build & Local Preview

```bash
npm run lint
npm run build
npm run preview
```

### Docker Compose (Included Configuration)

A multi-stage [Dockerfile](Dockerfile), [docker-compose.yml](docker-compose.yml), and [nginx.conf](nginx.conf) are included to serve the production Vite build on port `8080`:

```bash
docker compose up --build
```

Then open `http://localhost:8080`. Stop with `docker compose down`.

> **Note:** Docker was not installed in the build verification environment, so `docker compose up --build` has not been executed locally and should be verified on a Docker-enabled host.

---

## 12. Environment Configuration

No `.env` file or API keys are required. See [.env.example](.env.example):

- Zero paid speech-to-text, text-to-speech, database, or LLM subscriptions.
- The main application launches immediately from clean checkout with seeded demo data.

---

## 13. Demo Accounts (Prototype Simulation)

Switch roles via the top header **Role Switcher** (`Student` | `Instructor` | `Flying School Admin`) and switch active sample profiles via the header dropdown or **Settings**:

- **Sample Students** (*Skyward Sample Flying Academy (Demo)*):
  - `Aarav Sharma` (`STD-104`) — Cross-Country Navigation Phase (default, 6 sample debriefs spanning Approved, Pending Review, Returned for Changes, and Draft)
  - `Priya Nair` (`STD-108`) — Circuit Consolidation & Crosswind Phase
  - `Karthik Reddy` (`STD-112`) — Upper-Air Handling & Forced Landings
- **Sample Instructors**:
  - `Capt. Vikram Malhotra` — Senior Flight Instructor (Sample)
  - `Capt. Ananya Deshmukh` — Flight Instructor (Sample)
  - `Capt. Rajesh Kulkarni` — Flight Instructor (Sample)
- **Flying School Admin**: Prototype coordinator simulation for viewing academy rosters, reassigning instructors, and checking review queues.

> **Prototype Authentication Notice:** Role switching and sample profiles are a client-side UI simulation for hackathon demonstration, **not** production authentication or server-side security.

---

## 14. How to Test the Main Workflow

### Automated Verification

```bash
npm test       # Vitest + JSDOM unit & end-to-end UI workflow tests
npm run lint   # TypeScript type checking (tsc --noEmit)
npm run build  # Production build (tsc -b && vite build)
```

### Interactive End-to-End Walkthrough

1. Open `http://localhost:5173` as **Student (`Aarav Sharma`)** and click **Start Flight Debrief**.
2. Choose today's date, enter `VOR Radial Intercepts`, confirm `Capt. Vikram Malhotra` and `English (India)`, then click **Begin Flight Debrief**.
3. Speak into the microphone (or type in the editable text box): *"I had difficulty with VOR radial intercepts when setting the OBS inbound course."* Send the message and review the adaptive navigation follow-up.
4. Click **End Debrief & Generate Report**, verify the 10-section report (`VOR Radial Orientation & Intercepts` recommended), click **Edit Debrief** to add personal notes, and click **Submit to Instructor**.
5. Switch the header role switcher to **Instructor** (`Capt. Vikram Malhotra`), open **Instructor Review**, select the submitted debrief, inspect the transcript and report, add **Instructor Observations**, and test **Approve Debrief** (or test **Return for Changes** with a required comment).
6. Switch back to **Student**, verify updated counts on the **Dashboard**, open the approved debrief in **Flight History**, refresh the browser (`Cmd+R` / `F5`) to verify `IndexedDB` persistence, and inspect **Learning Progress** and **Next-Flight Prep**.
7. To test empty states or reset sample data, visit **Settings** → **Clear All Debriefs** / **Reset Demo Data**, or export/import JSON snapshots.

---

## 15. Known Limitations

- **Client-Side Prototype Only**: Data is stored locally per browser in `IndexedDB` (with `localStorage` fallback); there is no multi-device cloud sync or real login authentication.
- **Browser Speech Variability**: `SpeechRecognition` and `SpeechSynthesis` availability and accuracy for English, Hindi, Tamil, and Telugu vary by browser and OS speech packs; text fallback is always active.
- **Rule-Based Engine Scope**: Debrief analysis uses transparent deterministic keyword/clause rules rather than generative AI models.
- **Unverified Container Run Here**: `docker compose up --build` is configured but was not executed locally because Docker is not installed on the development machine.
- **Screenshots Pending**: Genuine browser screenshots have not been captured into `docs/screenshots/` yet.

---

## 16. Safety and Educational-Use Disclaimer

> Flight Debrief AI supports educational reflection and training documentation. It does not provide operational flight instructions, flight-safety decisions, aircraft defect diagnosis, maintenance approval, airworthiness determinations, or pilot competency certification. Always follow your qualified flight instructor and applicable aviation procedures.

- All study notes and flashcards in **Study Resources** are original sample revision material and are **not** official DGCA, CAR, or aircraft POH/AFM publications.
- Learning Progress indicators reflect topic frequency in student reflections and instructor feedback—never pilot proficiency or licensing assessments.

---

## 17. Future Roadmap

- Multi-device backend sync with real instructor/student authentication and flying-school tenant isolation.
- Offline local speech-to-text (e.g., WebAssembly/Whisper) for consistent multilingual transcription across browsers.
- Printable/PDF training logbook exports and syllabus-aligned custom school checklists.

---

## 18. Hackathon Context

Built for the **Inclusive Education** hackathon theme to make structured post-flight reflection accessible to student pilots across Indian flying schools without recurring API costs, supporting voice-first interaction, text fallback, and localized prompts across English, Hindi, Tamil, and Telugu.

---

## 19. License & Third-Party Attribution

Licensed under the [MIT License](LICENSE).

Open-source dependencies retained under their respective permissive licenses:
- React & React DOM (MIT), Vite & `@vitejs/plugin-react` (MIT), Tailwind CSS & `@tailwindcss/vite` (MIT), Vitest / JSDOM / Testing Library (MIT), TypeScript (Apache-2.0), Lucide React icons (ISC).
