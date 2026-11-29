# Contributing to Flight Debrief AI

Thank you for your interest in contributing to **Flight Debrief AI**.

## Core Project Principles

1. **Zero Mandatory Paid Dependencies**: Flight Debrief AI is designed to launch and operate without paid API keys, external LLM subscriptions, or proprietary cloud backends. Any optional future integrations must never break offline/local-first functionality.
2. **Educational Safety & Attribution Integrity**: Never present system-generated suggestions as official instructor approvals, operational flight clearances, aircraft maintenance sign-offs, or regulatory certifications. Maintain clear separation between Student Observations, Instructor-Provided feedback, and System Suggestions.
3. **Honest Capabilities**: Do not fabricate speech recognition output, accuracy claims, or unsupported aviation thresholds. Keep study resources strictly marked as educational sample material.

## Development Workflow

### Prerequisites

- Node.js 20+ (tested on Node v22.17.0)
- npm 10+

### Setup & Verification

```bash
git clone https://github.com/techievarunai-dev/flight-debrief-ai.git
cd flight-debrief-ai
npm install
npm run dev
```

Before opening a pull request, verify all checks pass cleanly:

```bash
npm test       # Run Vitest unit & integration tests (JSDOM)
npm run lint   # Run TypeScript type check (tsc --noEmit)
npm run build  # Build production bundle (tsc -b && vite build)
```

## Pull Request Guidelines

- Keep UI components accessible, responsive across desktop and mobile viewports, and consistent with the aviation navy / slate / sky-blue design system.
- Include unit or component integration tests under `tests/` for any changes to [src/engine/debriefEngine.ts](src/engine/debriefEngine.ts), [src/engine/analyticsEngine.ts](src/engine/analyticsEngine.ts), [src/storage/db.ts](src/storage/db.ts), or workflow state transitions.
- Never commit `.env` files, personal flight logs, exported JSON user backups, or OS metadata.

## License

By contributing to this repository, you agree that your contributions will be licensed under the [MIT License](LICENSE).
