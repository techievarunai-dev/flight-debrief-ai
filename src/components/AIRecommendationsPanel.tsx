import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Cpu,
  HelpCircle,
  RefreshCw,
  RotateCw,
  ShieldAlert,
  Sparkles,
  User,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { computeApprovedFingerprint } from '../engine/fallbackRecommendations';
import { Card, CategoryBadge, formatDisplayDateTime } from './ui';

interface AIRecommendationsPanelProps {
  compact?: boolean;
}

export const AIRecommendationsPanel: React.FC<AIRecommendationsPanelProps> = ({
  compact = false,
}) => {
  const {
    activeStudent,
    activeStudentDebriefs,
    activeStudentAiRecommendation,
    aiLoading,
    aiError,
    backendStatus,
    generateAiRecommendations,
    navigateTo,
  } = useApp();

  const [focusQuestion, setFocusQuestion] = useState('');
  const [flippedMap, setFlippedMap] = useState<Record<string, boolean>>({});

  const approvedDebriefs = useMemo(
    () => activeStudentDebriefs.filter((d) => d.status === 'APPROVED'),
    [activeStudentDebriefs]
  );

  const currentFingerprint = useMemo(
    () => computeApprovedFingerprint(approvedDebriefs),
    [approvedDebriefs]
  );

  const isStale =
    approvedDebriefs.length > 0 &&
    activeStudentAiRecommendation.fingerprint !== currentFingerprint;

  const isGemini = activeStudentAiRecommendation.source === 'gemini';

  const handleRegenerate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    await generateAiRecommendations({
      force: true,
      focusQuestion: focusQuestion.trim() || undefined,
    });
  };

  return (
    <Card className="p-5 sm:p-6 space-y-5 border-sky-200/80">
      {/* Header & Source Attribution */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                isGemini
                  ? 'bg-sky-50 text-sky-900 border-sky-300'
                  : 'bg-slate-100 text-slate-800 border-slate-300'
              }`}
            >
              {isGemini ? (
                <Sparkles className="w-3.5 h-3.5 text-sky-600" />
              ) : (
                <Cpu className="w-3.5 h-3.5 text-slate-600" />
              )}
              {isGemini
                ? `AI-Generated (${activeStudentAiRecommendation.model})`
                : 'Local Rule-Based Fallback'}
            </span>

            <span className="text-xs text-slate-500">
              Last generated:{' '}
              <strong className="text-slate-700">
                {formatDisplayDateTime(activeStudentAiRecommendation.generated_at)}
              </strong>
            </span>
          </div>

          <h2 className="text-base sm:text-lg font-bold text-slate-900">
            Educational Study Recommendations for {activeStudent?.name}
          </h2>
          <p className="text-xs text-slate-500">
            Grounded strictly in {approvedDebriefs.length} instructor-approved debrief
            {approvedDebriefs.length === 1 ? '' : 's'}. AI suggestions never represent instructor approval or operational flight clearance.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleRegenerate()}
          disabled={aiLoading}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-aviation-900 text-white hover:bg-aviation-800 disabled:opacity-60 cursor-pointer shrink-0 self-start"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${aiLoading ? 'animate-spin' : ''}`} />
          {aiLoading
            ? 'Analyzing Approved Debriefs...'
            : backendStatus.aiConfigured
              ? 'Regenerate AI Recommendations'
              : 'Regenerate Study Recommendations'}
        </button>
      </div>

      {/* Fallback / Guardrail / Error / Stale Notices */}
      {activeStudentAiRecommendation.guardrail_notice && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Educational Scope Guardrail: </strong>
            {activeStudentAiRecommendation.guardrail_notice}
          </p>
        </div>
      )}

      {!isGemini && activeStudentAiRecommendation.status_reason && (
        <div className="p-3 rounded-xl bg-slate-100 border border-slate-200 text-xs text-slate-700 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            <strong>Fallback Active:</strong> {activeStudentAiRecommendation.status_reason}
          </span>
        </div>
      )}

      {aiError && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
          AI Service Notice: {aiError}
        </div>
      )}

      {isStale && (
        <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900 flex flex-wrap items-center justify-between gap-2">
          <span>
            New instructor-approved debrief data is available since these recommendations were generated.
          </span>
          <button
            type="button"
            onClick={() => void handleRegenerate()}
            className="font-semibold underline cursor-pointer"
          >
            Regenerate Now
          </button>
        </div>
      )}

      {/* Optional Study Focus Question */}
      {!compact && (
        <form onSubmit={handleRegenerate} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            maxLength={300}
            value={focusQuestion}
            onChange={(e) => setFocusQuestion(e.target.value)}
            placeholder="Optional educational question (e.g., 'What VOR concepts should I revise first?')"
            aria-label="Optional educational study focus question"
            className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
          <button
            type="submit"
            disabled={aiLoading}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-sky-50 text-sky-900 border border-sky-300 hover:bg-sky-100 cursor-pointer shrink-0"
          >
            Ask Study Focus
          </button>
        </form>
      )}

      {/* Main Summary */}
      <div className="p-4 rounded-xl bg-aviation-900 text-white">
        <p className="text-[11px] font-bold uppercase tracking-wider text-sky-300 mb-1">
          Personalised Educational Summary
        </p>
        <p className="text-sm leading-relaxed text-slate-100">
          {activeStudentAiRecommendation.summary}
        </p>
        {activeStudentAiRecommendation.supporting_debrief_ids.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-slate-300">Supporting approved debriefs:</span>
            {activeStudentAiRecommendation.supporting_debrief_ids.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => navigateTo('history', { debriefId: id })}
                className="px-2 py-0.5 rounded bg-aviation-800 border border-sky-400/30 text-sky-200 hover:bg-aviation-700 font-mono cursor-pointer"
              >
                {id}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Strict Separation: Student Difficulties vs Instructor Observations */}
      {!compact && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-sky-50/50 border border-sky-200">
            <p className="text-xs font-bold text-sky-950 flex items-center gap-1.5 mb-2">
              <User className="w-3.5 h-3.5 text-sky-700" />
              Student-Reported Difficulties
            </p>
            {activeStudentAiRecommendation.student_reported_difficulties.length === 0 ? (
              <p className="text-xs text-slate-500 italic">
                No student-reported difficulties in approved debriefs.
              </p>
            ) : (
              <ul className="space-y-1.5 text-xs text-slate-800 list-disc pl-4">
                {activeStudentAiRecommendation.student_reported_difficulties.map(
                  (item, idx) => (
                    <li key={idx}>{item}</li>
                  )
                )}
              </ul>
            )}
          </div>

          <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200">
            <p className="text-xs font-bold text-emerald-950 flex items-center gap-1.5 mb-2">
              <UserCheck className="w-3.5 h-3.5 text-emerald-700" />
              Instructor-Confirmed Observations
            </p>
            {activeStudentAiRecommendation.instructor_confirmed_observations.length === 0 ? (
              <p className="text-xs text-slate-500 italic">
                No instructor observations recorded across approved debriefs yet.
              </p>
            ) : (
              <ul className="space-y-1.5 text-xs text-slate-800 list-disc pl-4">
                {activeStudentAiRecommendation.instructor_confirmed_observations.map(
                  (item, idx) => (
                    <li key={idx}>{item}</li>
                  )
                )}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Recommended Revision Topics + Mini Flashcards */}
      {activeStudentAiRecommendation.recommended_revision_topics.length > 0 && (
        <div className="space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Recommended Revision Topics &amp; Study Priorities
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {activeStudentAiRecommendation.recommended_revision_topics
              .slice(0, compact ? 2 : 4)
              .map((rec, idx) => {
                const fc = rec.flashcards[0];
                const cardKey = `${rec.topic_id}-${idx}`;
                const flipped = !!flippedMap[cardKey];
                return (
                  <div
                    key={cardKey}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <CategoryBadge category={rec.category} />
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded font-semibold ${
                            rec.study_priority === 'High'
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-sky-100 text-sky-900'
                          }`}
                        >
                          {rec.study_priority} Priority
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-900">{rec.title}</h3>
                      <p className="text-xs text-slate-700 leading-relaxed">
                        {rec.short_summary}
                      </p>
                      <p className="text-[11px] text-slate-600 bg-white border border-slate-200 rounded-lg p-2">
                        <strong>Evidence:</strong> {rec.reason}
                      </p>

                      {!compact && fc && (
                        <button
                          type="button"
                          onClick={() =>
                            setFlippedMap((prev) => ({
                              ...prev,
                              [cardKey]: !prev[cardKey],
                            }))
                          }
                          className={`w-full p-2.5 rounded-lg border text-left text-xs cursor-pointer ${
                            flipped
                              ? 'bg-emerald-50 border-emerald-300'
                              : 'bg-white border-slate-300 hover:border-sky-400'
                          }`}
                        >
                          <span className="flex items-center justify-between font-semibold text-sky-700 text-[11px] mb-0.5">
                            <span>{flipped ? 'Flashcard Answer' : 'Recall Flashcard'}</span>
                            <RotateCw className="w-3 h-3" />
                          </span>
                          <span className="text-slate-800">
                            {flipped ? fc.back : fc.front}
                          </span>
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        navigateTo('resources', { studyTopicId: rec.topic_id })
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 hover:text-sky-900 self-start cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      Open Study Module
                    </button>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Suggested Recall Questions + Evidence Notes */}
      {!compact &&
        activeStudentAiRecommendation.suggested_recall_questions.length > 0 && (
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <HelpCircle className="w-4 h-4 text-sky-600" />
              Suggested Pre-Briefing Recall Questions
            </p>
            <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-5">
              {activeStudentAiRecommendation.suggested_recall_questions.map((q, idx) => (
                <li key={idx}>{q}</li>
              ))}
            </ul>
          </div>
        )}

      <div className="flex items-start gap-2 text-[11px] text-slate-500 pt-1 border-t border-slate-100">
        <CheckCircle2 className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
        <span>{activeStudentAiRecommendation.confidence_or_evidence_notes}</span>
      </div>
    </Card>
  );
};
