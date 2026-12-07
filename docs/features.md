# Flight Debrief AI — Features Guide

This document summarizes the verified features implemented in the **Flight Debrief AI** repository.

## 1. Student Pilot Dashboard (`DashboardView.tsx`)
- Displays active sample student profile, sortie summary, status metrics (`Pending Review`, `Returned for Changes`, `Instructor Approved`), recent debrief cards, recurring category breakdown, and the **Educational Study Recommendations** preview card (`AIRecommendationsPanel`).

## 2. Voice-First New Debrief (`NewDebriefView.tsx`)
- **Stage 1 (Sortie Setup)**: Captures flight date, aircraft type, training exercise, reviewing instructor, and interface language (`en-IN`, `hi-IN`, `ta-IN`, `te-IN`).
- **Stage 2 (Voice/Text Conversation)**: Uses browser `SpeechRecognition` with editable transcript capture, spoken `SpeechSynthesis` companion prompts, adaptive non-repeating rule-based follow-ups, and live extracted signal trace.
- **Stage 3 (AI Analysis & Editable Report)**: Submits the reflection to `POST /api/debrief-analyze` (`FlightDebriefAI`), displays explicit `Analysing reflection...` → `AI analysis completed` or `Local fallback used` status, preserves student transcripts untouched, and lets the student edit or submit for instructor review.

## 3. Structured Report & Instructor Portal (`DebriefReportViewer.tsx`, `InstructorReviewView.tsx`)
- Separates `STUDENT` reflections, `SYSTEM` rule-engine outputs, `AI` educational suggestions (`AI-Generated Educational Suggestion`), and `INSTRUCTOR` observations/corrections.
- Instructors filter queues (`Pending Review`, `Returned for Changes`, `Approved`, `All`), review original transcripts, add observations/corrections, assign study modules, and either approve (`APPROVED`) or return (`RETURNED_FOR_CHANGES`) with a mandatory comment.

## 4. Flight History, Learning Progress & Next-Flight Prep
- **Flight History (`FlightHistoryView.tsx`)**: Filterable/searchable debrief logbook with draft deletion, returned-debrief editing/resubmission, and printable views.
- **Learning Progress (`LearningProgressView.tsx`)**: Visualizes recurring learning categories across submitted and instructor-approved debriefs with click-through drill-down.
- **Study Resources (`StudyResourcesView.tsx`)**: 15 educational study modules across 5 aviation categories with interactive flashcards, completion status, and bookmarks.
- **Next-Flight Prep (`NextFlightPrepView.tsx`)**: Combines deterministic sortie insights, server AI study synthesis (`AIRecommendationsPanel`), recall questions, and a persistent pre-flight ground-study checklist.

## 5. Admin Dashboard & Diagnostics (`AdminConsoleView.tsx`, `SettingsView.tsx`)
- Flying School Admin view for academy roster overview and student-to-instructor reassignment.
- **Settings**: Voice/TTS configuration, **Test AI Connection** (`POST /api/ai-test`) showing connection status, model, response time, and active/fallback mode, plus JSON export/import and demo data reset.
