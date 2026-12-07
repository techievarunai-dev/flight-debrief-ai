import React, { useState } from 'react';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Edit3,
  FileText,
  History,
  MessageSquare,
  Plane,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { LANGUAGE_OPTIONS } from '../data/seedData';
import { STUDY_TOPICS } from '../data/studyTopics';
import { useApp } from '../context/AppContext';
import {
  AttributedItem,
  DebriefReport,
  FlightDebrief,
  LEARNING_CATEGORIES,
  LearningCategory,
} from '../types';
import {
  Card,
  CategoryBadge,
  OriginBadge,
  StatusBadge,
  formatDisplayDate,
  formatDisplayDateTime,
} from './ui';

interface DebriefReportViewerProps {
  debrief: FlightDebrief;
  viewAs?: 'STUDENT' | 'INSTRUCTOR' | 'ADMIN';
  initialEditing?: boolean;
  onSaveDraft?: (updated: FlightDebrief) => Promise<void> | void;
  onSubmitToInstructor?: (updated: FlightDebrief) => Promise<void> | void;
  onOpenStudyTopic?: (topicId: string) => void;
  onRetryAiAnalysis?: () => Promise<void> | void;
  isRetryingAi?: boolean;
}

export const DebriefReportViewer: React.FC<DebriefReportViewerProps> = ({
  debrief,
  viewAs = 'STUDENT',
  initialEditing = false,
  onSaveDraft,
  onSubmitToInstructor,
  onOpenStudyTopic,
  onRetryAiAnalysis,
  isRetryingAi = false,
}) => {
  const { students, instructors, saveDebriefRecord, pushToast, navigateTo } = useApp();

  const [isEditing, setIsEditing] = useState(initialEditing);
  const [draft, setDraft] = useState<FlightDebrief>(debrief);
  const [showTranscript, setShowTranscript] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const [newStrengthText, setNewStrengthText] = useState('');
  const [newDifficultyText, setNewDifficultyText] = useState('');
  const [newDifficultyCategory, setNewDifficultyCategory] = useState<LearningCategory>(
    debrief.mainCategory
  );
  const [newExerciseText, setNewExerciseText] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [rawExpandedMap, setRawExpandedMap] = useState<Record<string, boolean>>({});
  const [answerExpandedMap, setAnswerExpandedMap] = useState<Record<string, boolean>>({});

  // Sync draft if incoming debrief prop changes (e.g., selecting a different record)
  React.useEffect(() => {
    setDraft(debrief);
    setIsEditing(initialEditing);
    setValidationError(null);
  }, [debrief, initialEditing]);

  const student = students.find((s) => s.id === draft.studentId);
  const instructor = instructors.find((i) => i.id === draft.instructorId);
  const languageLabel =
    LANGUAGE_OPTIONS.find((l) => l.code === draft.language)?.label ?? draft.language;

  const canStudentEdit =
    viewAs === 'STUDENT' &&
    (draft.status === 'DRAFT' || draft.status === 'RETURNED_FOR_CHANGES');

  const updateReportField = <K extends keyof DebriefReport>(
    key: K,
    value: DebriefReport[K]
  ) => {
    setDraft((prev) => ({
      ...prev,
      report: {
        ...prev.report,
        [key]: value,
      },
    }));
  };

  const handleAddExercise = () => {
    const val = newExerciseText.trim();
    if (!val) return;
    if (!draft.report.exercisesPractised.includes(val)) {
      updateReportField('exercisesPractised', [...draft.report.exercisesPractised, val]);
    }
    setNewExerciseText('');
  };

  const handleRemoveExercise = (idx: number) => {
    updateReportField(
      'exercisesPractised',
      draft.report.exercisesPractised.filter((_, i) => i !== idx)
    );
  };

  const handleAddStrength = () => {
    const val = newStrengthText.trim();
    if (!val) return;
    const item: AttributedItem = {
      id: `ww-manual-${Date.now()}`,
      text: val,
      source: 'STUDENT',
      category: draft.mainCategory,
    };
    updateReportField('whatWentWell', [...draft.report.whatWentWell, item]);
    setNewStrengthText('');
  };

  const handleRemoveStrength = (id: string) => {
    updateReportField(
      'whatWentWell',
      draft.report.whatWentWell.filter((w) => w.id !== id)
    );
  };

  const handleAddDifficulty = () => {
    const val = newDifficultyText.trim();
    if (!val) return;
    const item: AttributedItem = {
      id: `df-manual-${Date.now()}`,
      text: val,
      source: 'STUDENT',
      category: newDifficultyCategory,
    };
    updateReportField('difficultiesExperienced', [
      ...draft.report.difficultiesExperienced,
      item,
    ]);
    setNewDifficultyText('');
  };

  const handleRemoveDifficulty = (id: string) => {
    updateReportField(
      'difficultiesExperienced',
      draft.report.difficultiesExperienced.filter((d) => d.id !== id)
    );
  };

  const validateForSubmit = (target: FlightDebrief): string | null => {
    if (!target.exercise.trim()) return 'Primary exercise cannot be empty.';
    if (!target.flightDate) return 'Flight date is required.';
    if (
      !target.report.studentReflectionSummary.trim() &&
      target.report.difficultiesExperienced.length === 0 &&
      target.report.whatWentWell.length === 0
    ) {
      return 'Please add a student reflection summary or at least one observation before submitting to your instructor.';
    }
    return null;
  };

  const recomputeCategories = (target: FlightDebrief): {
    mainCategory: LearningCategory;
    categoriesMentioned: LearningCategory[];
  } => {
    const counts = new Map<LearningCategory, number>();
    counts.set(target.mainCategory, 1);
    for (const d of target.report.difficultiesExperienced) {
      if (d.category) counts.set(d.category, (counts.get(d.category) ?? 0) + 2);
    }
    for (const w of target.report.whatWentWell) {
      if (w.category) counts.set(w.category, (counts.get(w.category) ?? 0) + 1);
    }
    const ordered = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([c]) => c);
    return {
      mainCategory: ordered[0] ?? target.mainCategory,
      categoriesMentioned: ordered.length > 0 ? ordered : [target.mainCategory],
    };
  };

  const handleSaveDraftClick = async () => {
    const now = new Date().toISOString();
    const cats = recomputeCategories(draft);
    const updated: FlightDebrief = {
      ...draft,
      ...cats,
      updatedAt: now,
    };
    if (onSaveDraft) {
      await onSaveDraft(updated);
    } else {
      await saveDebriefRecord(updated);
      pushToast({
        type: 'success',
        title: 'Debrief changes saved',
        description: 'Updated report persisted locally.',
      });
    }
    setIsEditing(false);
  };

  const handleSubmitClick = async () => {
    const err = validateForSubmit(draft);
    if (err) {
      setValidationError(err);
      return;
    }
    setValidationError(null);
    const now = new Date().toISOString();
    const cats = recomputeCategories(draft);
    const isResubmission = draft.status === 'RETURNED_FOR_CHANGES';
    const updated: FlightDebrief = {
      ...draft,
      ...cats,
      status: 'PENDING_REVIEW',
      updatedAt: now,
      submittedAt: now,
      reviewHistory: [
        ...draft.reviewHistory,
        {
          id: `rh-${Date.now()}`,
          action: isResubmission ? 'RESUBMITTED' : 'SUBMITTED',
          actorRole: 'STUDENT',
          actorName: student?.name ?? 'Student Pilot',
          timestamp: now,
          note: isResubmission
            ? 'Student updated reflection and resubmitted for instructor review.'
            : 'Submitted structured debrief for instructor review.',
        },
      ],
    };

    if (onSubmitToInstructor) {
      await onSubmitToInstructor(updated);
    } else {
      await saveDebriefRecord(updated);
      pushToast({
        type: 'success',
        title: isResubmission
          ? 'Resubmitted to instructor'
          : 'Submitted for instructor review',
        description: `${instructor?.name ?? 'Your instructor'} can now review this debrief.`,
      });
    }
    setIsEditing(false);
  };

  const openTopic = (topicId: string) => {
    if (onOpenStudyTopic) {
      onOpenStudyTopic(topicId);
    } else {
      navigateTo('resources', { studyTopicId: topicId });
    }
  };

  return (
    <div className="space-y-5">
      {/* Returned for Changes Alert Banner */}
      {draft.status === 'RETURNED_FOR_CHANGES' && draft.instructorReview && (
        <div className="rounded-xl border border-rose-300 bg-rose-50/90 p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <RotateCcw className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-rose-950">
                  Returned for Student Changes by {draft.instructorReview.instructorName}
                </h3>
                <span className="text-xs text-rose-700">
                  {formatDisplayDateTime(draft.instructorReview.reviewedAt)}
                </span>
              </div>
              <p className="mt-1.5 text-sm text-rose-900 leading-relaxed">
                {draft.instructorReview.returnComment}
              </p>
              {viewAs === 'STUDENT' && !isEditing && (
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-rose-700 text-white hover:bg-rose-800 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit Reflection & Resubmit
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Official Instructor-Approved Banner */}
      {draft.status === 'APPROVED' && draft.instructorReview && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50/90 p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div className="flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-emerald-950">
                  Instructor-Approved Final Debrief Report
                </h3>
                <span className="text-xs font-medium text-emerald-800">
                  Approved on {formatDisplayDateTime(draft.instructorReview.approvedAt)}
                </span>
              </div>
              <p className="mt-1 text-xs text-emerald-800">
                Reviewed and finalized by {draft.instructorReview.instructorName}. Official instructor observations are preserved in Section 6 below.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Top Report Header & Actions */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <StatusBadge status={draft.status} />
              <CategoryBadge category={draft.mainCategory} />
              <span className="text-xs font-mono text-slate-500">
                ID: {draft.id}
              </span>
            </div>
            <h2 className="text-xl font-bold text-slate-900">{draft.exercise}</h2>
            <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                Flight Date: <strong className="text-slate-800">{formatDisplayDate(draft.flightDate)}</strong>
              </span>
              {draft.aircraftType && (
                <span className="inline-flex items-center gap-1.5">
                  <Plane className="w-3.5 h-3.5 text-slate-400" />
                  Aircraft: <strong className="text-slate-800">{draft.aircraftType}</strong>
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                Instructor: <strong className="text-slate-800">{instructor?.name ?? draft.instructorId}</strong>
              </span>
              <span>
                Language: <strong className="text-slate-800">{languageLabel}</strong>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>

            {canStudentEdit && !isEditing && (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-slate-100 border border-slate-300 rounded-lg hover:bg-slate-200 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit Debrief
              </button>
            )}

            {canStudentEdit && (
              <>
                <button
                  type="button"
                  onClick={handleSaveDraftClick}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-aviation-900 bg-sky-50 border border-sky-300 rounded-lg hover:bg-sky-100 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  {isEditing ? 'Save Changes' : 'Save Draft'}
                </button>
                <button
                  type="button"
                  onClick={handleSubmitClick}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-aviation-900 rounded-lg hover:bg-aviation-800 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  {draft.status === 'RETURNED_FOR_CHANGES'
                    ? 'Resubmit to Instructor'
                    : 'Submit to Instructor'}
                </button>
              </>
            )}
          </div>
        </div>

        {validationError && (
          <div className="mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium">
            {validationError}
          </div>
        )}
      </Card>

      {/* 1. Flight Information & 2. Exercises Practised */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
            1. Flight Information
          </h3>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-y-3 gap-x-4 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Student Pilot</dt>
              <dd className="font-medium text-slate-900">
                {student?.name ?? draft.studentId}{' '}
                <span className="text-xs text-slate-500">({student?.callsignId})</span>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Flight Date</dt>
              <dd className="font-medium text-slate-900">
                {isEditing ? (
                  <input
                    type="date"
                    value={draft.flightDate}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, flightDate: e.target.value }))
                    }
                    className="mt-1 w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-md"
                  />
                ) : (
                  formatDisplayDate(draft.flightDate)
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Aircraft Type</dt>
              <dd className="font-medium text-slate-900">
                {isEditing ? (
                  <input
                    type="text"
                    value={draft.aircraftType}
                    placeholder="Optional (e.g., Cessna 172S)"
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, aircraftType: e.target.value }))
                    }
                    className="mt-1 w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-md"
                  />
                ) : (
                  draft.aircraftType || 'Not specified'
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Aircraft Registration</dt>
              <dd className="font-medium text-slate-900">
                {isEditing ? (
                  <input
                    type="text"
                    value={draft.aircraftRegistration ?? ''}
                    placeholder="Optional (e.g., VT-FDA)"
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        aircraftRegistration: e.target.value.toUpperCase(),
                      }))
                    }
                    className="mt-1 w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-md"
                  />
                ) : (
                  draft.aircraftRegistration || 'Not specified'
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Reviewing Instructor</dt>
              <dd className="font-medium text-slate-900">
                {instructor?.name ?? draft.instructorId}
              </dd>
            </div>
          </dl>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              2. Exercises Practised
            </h3>
            <OriginBadge source="STUDENT" />
          </div>
          {isEditing && (
            <div className="mb-3">
              <label className="block text-xs text-slate-500 mb-1">
                Primary Sortie Exercise
              </label>
              <input
                type="text"
                value={draft.exercise}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, exercise: e.target.value }))
                }
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {draft.report.exercisesPractised.map((ex, idx) => (
              <span
                key={`${ex}-${idx}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 text-slate-800 text-xs font-medium border border-slate-200"
              >
                {ex}
                {isEditing && (
                  <button
                    type="button"
                    onClick={() => handleRemoveExercise(idx)}
                    aria-label={`Remove ${ex}`}
                    className="text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </span>
            ))}
          </div>
          {isEditing && (
            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={newExerciseText}
                onChange={(e) => setNewExerciseText(e.target.value)}
                placeholder="Add another manoeuvre practised..."
                className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
              />
              <button
                type="button"
                onClick={handleAddExercise}
                className="px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 cursor-pointer inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
          )}
        </Card>
      </div>

      {/* 3. Student Reflection Summary */}
      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            3. Student Reflection Summary
          </h3>
          <OriginBadge source="STUDENT" />
        </div>
        {isEditing ? (
          <textarea
            rows={4}
            value={draft.report.studentReflectionSummary}
            onChange={(e) =>
              updateReportField('studentReflectionSummary', e.target.value)
            }
            className="w-full px-3 py-2 text-sm text-slate-800 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
            placeholder="Summarize what happened during your flight in your own words..."
          />
        ) : (
          <p className="text-sm text-slate-800 leading-relaxed">
            {draft.report.studentReflectionSummary ||
              'No reflection summary recorded yet.'}
          </p>
        )}
      </Card>

      {/* 4. What Went Well & 5. Difficulties Experienced */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              4. What Went Well
            </h3>
            <OriginBadge source="STUDENT" />
          </div>
          {draft.report.whatWentWell.length === 0 ? (
            <p className="text-sm text-slate-500 italic">
              Not enough information yet. Add detail to fill this in.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {draft.report.whatWentWell.map((item) => {
                const hasRawDiff = Boolean(item.rawText && item.rawText.trim() !== item.text.trim());
                const showRaw = !!rawExpandedMap[item.id];
                return (
                  <li
                    key={item.id}
                    className="p-3 rounded-lg bg-emerald-50/50 border border-emerald-200/70 flex items-start justify-between gap-2"
                  >
                    <div>
                      <p className="text-sm text-slate-800">{item.text}</p>
                      {hasRawDiff && (
                        <div className="mt-1">
                          <button
                            type="button"
                            onClick={() =>
                              setRawExpandedMap((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                            }
                            className="text-[11px] font-medium text-sky-700 hover:underline cursor-pointer"
                          >
                            {showRaw ? 'hide raw' : 'view raw'}
                          </button>
                          {showRaw && (
                            <p className="mt-1 text-xs text-slate-500 italic bg-white/70 p-2 rounded border border-slate-200">
                              Raw: &ldquo;{item.rawText}&rdquo;
                            </p>
                          )}
                        </div>
                      )}
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        <OriginBadge
                          source={item.source}
                          turnNumber={item.sourceTurnNumber}
                        />
                        {item.category && <CategoryBadge category={item.category} />}
                      </div>
                    </div>
                    {isEditing && (
                      <button
                        type="button"
                        onClick={() => handleRemoveStrength(item.id)}
                        className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                        aria-label="Remove strength"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {isEditing && (
            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={newStrengthText}
                onChange={(e) => setNewStrengthText(e.target.value)}
                placeholder="Add what went well..."
                className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
              />
              <button
                type="button"
                onClick={handleAddStrength}
                className="px-3 py-1.5 text-xs font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 cursor-pointer"
              >
                Add
              </button>
            </div>
          )}
        </Card>

        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              5. Difficulties Experienced
            </h3>
            <OriginBadge source="STUDENT" />
          </div>
          {draft.report.difficultiesExperienced.length === 0 ? (
            <p className="text-sm text-slate-500 italic">
              No difficulties reported by student.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {draft.report.difficultiesExperienced.map((item) => (
                <li
                  key={item.id}
                  className="p-3 rounded-lg bg-amber-50/50 border border-amber-200/80 flex items-start justify-between gap-2"
                >
                  <div>
                    <p className="text-sm text-slate-800">{item.text}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <OriginBadge
                        source={item.source}
                        turnNumber={item.sourceTurnNumber}
                      />
                      {item.category && <CategoryBadge category={item.category} />}
                    </div>
                  </div>
                  {isEditing && (
                    <button
                      type="button"
                      onClick={() => handleRemoveDifficulty(item.id)}
                      className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                      aria-label="Remove difficulty"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {draft.report.suspectedFactors && draft.report.suspectedFactors.length > 0 && (
            <div className="mt-3 pt-3 border-t border-slate-100">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1">
                Suspected Contributing Factors (Student Hypothesis)
              </p>
              <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
                {draft.report.suspectedFactors.map((f, idx) => (
                  <li key={idx}>{f}</li>
                ))}
              </ul>
            </div>
          )}
          {draft.report.emotionalReflections && draft.report.emotionalReflections.length > 0 && (
            <div className="mt-2.5 pt-2.5 border-t border-slate-100">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1">
                Emotional Reflection (Not a Technical Gap)
              </p>
              <ul className="space-y-1 text-xs text-slate-600 italic list-disc pl-4">
                {draft.report.emotionalReflections.map((em, idx) => (
                  <li key={idx}>{em}</li>
                ))}
              </ul>
            </div>
          )}
          {isEditing && (
            <div className="mt-3 space-y-2">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={newDifficultyText}
                  onChange={(e) => setNewDifficultyText(e.target.value)}
                  placeholder="Add a challenge or difficulty..."
                  className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
                <select
                  value={newDifficultyCategory}
                  onChange={(e) =>
                    setNewDifficultyCategory(e.target.value as LearningCategory)
                  }
                  className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  {LEARNING_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAddDifficulty}
                  className="px-3 py-1.5 text-xs font-medium bg-amber-700 text-white rounded-lg hover:bg-amber-800 cursor-pointer"
                >
                  Add
                </button>
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* 6. Instructor Feedback (Strict Separation between 6A Unverified Student Recall & 6B Confirmed Instructor Review) */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            6. Instructor Feedback & Review
          </h3>
          {draft.status === 'APPROVED' ? (
            <OriginBadge source="INSTRUCTOR" />
          ) : (
            <span className="text-xs text-slate-500">
              Official review status: <strong className="text-slate-700">{draft.status.replace(/_/g, ' ')}</strong>
            </span>
          )}
        </div>

        {/* 6A. Student-recalled instructor notes (Unverified) */}
        <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <p className="text-xs font-semibold text-slate-700">
              6A. Instructor feedback recalled by the student — <span className="text-amber-700">Unverified</span>
            </p>
            <OriginBadge source="STUDENT" />
          </div>
          {isEditing ? (
            <textarea
              rows={2}
              value={draft.report.studentRecalledInstructorNotes}
              onChange={(e) =>
                updateReportField('studentRecalledInstructorNotes', e.target.value)
              }
              placeholder="Note any verbal feedback your instructor shared after the flight (optional)..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            />
          ) : draft.report.studentRecalledInstructorNotes ? (
            <p className="text-sm text-slate-700 leading-relaxed">
              {draft.report.studentRecalledInstructorNotes}
            </p>
          ) : (
            <p className="text-xs text-slate-500 italic">
              No verbal instructor feedback recalled by the student.
            </p>
          )}
        </div>

        {/* 6B. Official instructor review (Confirmed) */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-700">
              6B. Instructor feedback directly entered or confirmed by the instructor —{' '}
              <span className={draft.status === 'APPROVED' ? 'text-emerald-700' : 'text-slate-500'}>
                {draft.status === 'APPROVED' ? 'Confirmed' : 'Pending confirmation'}
              </span>
            </p>
            {draft.status === 'APPROVED' && <OriginBadge source="INSTRUCTOR" />}
          </div>
        {draft.status === 'APPROVED' && draft.instructorReview ? (
          <div className="space-y-4">
            <div className="p-4 sm:p-5 rounded-xl bg-emerald-50/60 border border-emerald-200 border-l-4 border-l-emerald-600">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-3 border-b border-emerald-200/80">
                <p className="text-xs font-bold text-emerald-950 uppercase tracking-wide">
                  Official Instructor Observations · {draft.instructorReview.instructorName}
                </p>
                <span className="text-[11px] font-medium text-emerald-800 tabular-nums">
                  Signed Off: {formatDisplayDateTime(draft.instructorReview.approvedAt)}
                </span>
              </div>
              <p className="text-sm text-slate-800 leading-relaxed">
                {draft.instructorReview.observations || 'Approved without additional observations.'}
              </p>
              {draft.instructorReview.misunderstandingsCorrected && (
                <div className="mt-3 pt-3 border-t border-emerald-200">
                  <p className="text-xs font-semibold text-emerald-900 uppercase tracking-wide mb-1">
                    Misunderstandings & Technical Clarifications
                  </p>
                  <p className="text-sm text-slate-800 leading-relaxed">
                    {draft.instructorReview.misunderstandingsCorrected}
                  </p>
                </div>
              )}
              {draft.instructorReview.additionalRevisionNotes && (
                <div className="mt-3 pt-3 border-t border-emerald-200">
                  <p className="text-xs font-semibold text-emerald-900 uppercase tracking-wide mb-1">
                    Instructor Revision Guidance
                  </p>
                  <p className="text-sm text-slate-800 leading-relaxed">
                    {draft.instructorReview.additionalRevisionNotes}
                  </p>
                </div>
              )}
              {draft.instructorReview.recommendedTopics.length > 0 && (
                <div className="mt-3 pt-3 border-t border-emerald-200">
                  <p className="text-xs font-semibold text-emerald-900 uppercase tracking-wide mb-2">
                    Instructor-Recommended Study Topics
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {draft.instructorReview.recommendedTopics.map((tid) => {
                      const topic = STUDY_TOPICS.find((t) => t.id === tid);
                      if (!topic) return null;
                      return (
                        <button
                          key={tid}
                          type="button"
                          onClick={() => openTopic(tid)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-xs font-medium text-emerald-900 hover:bg-emerald-50 cursor-pointer"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          {topic.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : draft.status === 'RETURNED_FOR_CHANGES' && draft.instructorReview ? (
          <div className="p-4 rounded-lg bg-rose-50/40 border border-rose-200 text-sm text-slate-800 space-y-2">
            <p className="text-xs font-semibold text-rose-900 uppercase tracking-wide">
              Instructor Requested Changes (Not Yet Approved)
            </p>
            <p>{draft.instructorReview.returnComment}</p>
            {draft.instructorReview.observations && (
              <p className="text-xs text-slate-600 pt-1">
                Preliminary instructor note: {draft.instructorReview.observations}
              </p>
            )}
          </div>
        ) : (
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-600 flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              {draft.status === 'PENDING_REVIEW'
                ? `Awaiting official review and approval from ${instructor?.name ?? 'assigned instructor'}. Final instructor-approved observations will appear here after sign-off.`
                : 'Not yet submitted to instructor. Submit your debrief when ready for review.'}
            </span>
          </div>
        )}
        </div>
      </Card>

      {/* 7. Potential Learning Gaps, 8. Concepts to Revise, 9. Next Lesson Preparation */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              7. Potential Learning Gaps
            </h3>
            <OriginBadge source="SYSTEM" />
          </div>
          {draft.report.potentialLearningGaps.length === 0 ? (
            <p className="text-sm text-slate-500">
              No specific learning gap identified from this response.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {draft.report.potentialLearningGaps.map((gap) => {
                const confLabel = gap.confidence
                  ? `${gap.confidence.charAt(0).toUpperCase()}${gap.confidence.slice(1)}`
                  : null;
                return (
                  <li
                    key={gap.id}
                    className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-700 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="font-semibold text-slate-900">
                        {gap.topicLabel ?? gap.category ?? 'Learning Gap'}
                      </span>
                      {confLabel && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            gap.confidence === 'high'
                              ? 'bg-emerald-100 text-emerald-800'
                              : gap.confidence === 'medium'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {confLabel} Confidence
                        </span>
                      )}
                    </div>
                    {gap.cleanedText ? (
                      <>
                        <p className="text-xs text-slate-600">
                          <strong>Student statement:</strong> "{gap.cleanedText}"
                          {gap.sourceTurnNumber ? ` (Turn #${gap.sourceTurnNumber})` : ''}
                        </p>
                        {gap.explanation && (
                          <p className="text-xs text-slate-600">{gap.explanation}</p>
                        )}
                      </>
                    ) : (
                      <p className="leading-relaxed">{gap.text}</p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              8. Concepts to Revise
            </h3>
            <OriginBadge source="SYSTEM" />
          </div>
          {draft.report.conceptsToRevise.length === 0 ? (
            <p className="text-sm text-slate-500">
              No additional study recommendation identified from this debrief.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {draft.report.conceptsToRevise.map((ref) => {
                const showAns = !!answerExpandedMap[ref.topicId];
                return (
                  <li
                    key={ref.topicId}
                    className="p-3 rounded-lg bg-sky-50/50 border border-sky-200/80 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900">{ref.title}</p>
                    </div>
                    <p className="text-xs text-slate-600">{ref.reason}</p>
                    {ref.studyAction && (
                      <p className="text-xs text-slate-700">
                        <strong>Study Action:</strong> {ref.studyAction}
                      </p>
                    )}
                    {ref.selfCheckQuestion && (
                      <div className="p-2 rounded bg-white border border-slate-200 text-xs space-y-1">
                        <p className="font-medium text-slate-800">
                          Self-Check: {ref.selfCheckQuestion}
                        </p>
                        {ref.selfCheckAnswer && (
                          <div>
                            <button
                              type="button"
                              onClick={() =>
                                setAnswerExpandedMap((prev) => ({
                                  ...prev,
                                  [ref.topicId]: !prev[ref.topicId],
                                }))
                              }
                              className="text-sky-700 font-semibold hover:underline cursor-pointer"
                            >
                              {showAns ? 'Hide Answer' : 'Show Answer'}
                            </button>
                            {showAns && (
                              <p className="mt-1 text-emerald-800 bg-emerald-50/60 p-1.5 rounded border border-emerald-200">
                                {ref.selfCheckAnswer}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => openTopic(ref.topicId)}
                      className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:text-sky-900 cursor-pointer no-print"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      Open Study Module
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              9. Suggested Next-Lesson Prep
            </h3>
            <OriginBadge source="SYSTEM" />
          </div>
          {draft.report.nextLessonSuggestions.length === 0 ? (
            <p className="text-sm text-slate-500">
              No specific next-lesson suggestions generated.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {draft.report.nextLessonSuggestions.map((item) => (
                <li
                  key={item.id}
                  className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-700 leading-relaxed"
                >
                  {item.text}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* 10. Student's Own Notes */}
      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            10. Student&apos;s Own Notes
          </h3>
          <OriginBadge source="STUDENT" />
        </div>
        {isEditing ? (
          <textarea
            rows={3}
            value={draft.report.studentOwnNotes}
            onChange={(e) => updateReportField('studentOwnNotes', e.target.value)}
            placeholder="Add personal reminders, aircraft numbers, or questions to ask your instructor at the next pre-flight brief..."
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        ) : (
          <p className="text-sm text-slate-700 leading-relaxed">
            {draft.report.studentOwnNotes || 'No additional personal notes recorded.'}
          </p>
        )}
      </Card>

      {/* AI-Generated Educational Debrief Insights (Distinct from Student & Instructor Records) */}
      {draft.report.aiAnalysis && (
        <Card className="p-5 sm:p-6 space-y-4 border-indigo-200/80 bg-indigo-50/20">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-indigo-600" />
                Educational Reflection Analysis
              </h3>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                  draft.report.aiAnalysis.source === 'openrouter'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                    : 'bg-slate-100 text-slate-700 border-slate-300'
                }`}
              >
                {draft.report.aiAnalysis.source === 'openrouter'
                  ? draft.report.aiAnalysis.statusLabel
                  : 'Rule-based analysis'}
              </span>
              <span className="text-[11px] font-mono text-slate-500">
                {draft.report.aiAnalysis.model}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <OriginBadge
                source={draft.report.aiAnalysis.source === 'openrouter' ? 'AI' : 'SYSTEM'}
              />
              {onRetryAiAnalysis && (
                <button
                  type="button"
                  disabled={isRetryingAi}
                  onClick={() => void onRetryAiAnalysis()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer no-print"
                >
                  <RefreshCw className={`w-3 h-3 ${isRetryingAi ? 'animate-spin' : ''}`} />
                  {isRetryingAi ? 'Analysing reflection...' : 'Retry AI Analysis'}
                </button>
              )}
            </div>
          </div>

          {draft.report.aiAnalysis.guardrailNotice && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-xs text-amber-950 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>{draft.report.aiAnalysis.guardrailNotice}</span>
            </div>
          )}

          {draft.report.aiAnalysis.structured && (
            <div className="space-y-4">
              {draft.report.aiAnalysis.structured.learning_gaps.length > 0 && (
                <div>
                  <p className="text-xs font-bold text-slate-700 mb-2">
                    Learning Gaps &amp; Confidence
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {draft.report.aiAnalysis.structured.learning_gaps.map((gap, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-lg bg-white border border-slate-200 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">{gap.topic}</span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-medium capitalize">
                            {gap.confidence} confidence
                          </span>
                        </div>
                        <p className="text-slate-700">{gap.difficulty}</p>
                        <p className="text-slate-500 italic">Evidence: {gap.evidence}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {draft.report.aiAnalysis.structured.recommendations.length > 0 && (
                <div>
                  <p className="text-xs font-bold text-slate-700 mb-2">
                    Educational Study Recommendations
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {draft.report.aiAnalysis.structured.recommendations.map((rec, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-lg bg-white border border-indigo-200/80 text-xs space-y-1"
                      >
                        <p className="font-bold text-indigo-950">{rec.topic}</p>
                        <p className="text-slate-800">{rec.revision_action}</p>
                        <p className="text-slate-600">
                          <strong>Why it matters:</strong> {rec.reason}
                        </p>
                        <p className="text-slate-600">
                          <strong>Study activity:</strong> {rec.study_activity}
                        </p>
                        <p className="text-sky-800 font-medium">
                          Self-check: {rec.self_assessment_question}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(draft.report.aiAnalysis.structured.next_flight_preparation.recall_questions.length > 0 ||
                draft.report.aiAnalysis.structured.next_flight_preparation.instructor_discussion_points.length > 0) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg bg-white border border-slate-200 text-xs">
                    <p className="font-bold text-slate-800 mb-1.5">Quick Recall Questions</p>
                    <ul className="list-disc pl-4 space-y-1 text-slate-700">
                      {draft.report.aiAnalysis.structured.next_flight_preparation.recall_questions.map(
                        (q, idx) => (
                          <li key={idx}>{q}</li>
                        )
                      )}
                    </ul>
                  </div>
                  <div className="p-3 rounded-lg bg-white border border-slate-200 text-xs">
                    <p className="font-bold text-slate-800 mb-1.5">
                      Suggested Instructor Discussion Points
                    </p>
                    <ul className="list-disc pl-4 space-y-1 text-slate-700">
                      {draft.report.aiAnalysis.structured.next_flight_preparation.instructor_discussion_points.map(
                        (pt, idx) => (
                          <li key={idx}>{pt}</li>
                        )
                      )}
                    </ul>
                  </div>
                </div>
              )}

              <p className="text-[11px] text-slate-500">
                {draft.report.aiAnalysis.structured.safety_notice}
              </p>
            </div>
          )}
        </Card>
      )}

      {/* Expandable Transcript & Review Audit Trail */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 no-print">
        <Card className="p-4">
          <button
            type="button"
            onClick={() => setShowTranscript((v) => !v)}
            className="w-full flex items-center justify-between text-left cursor-pointer"
          >
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-800">
              <MessageSquare className="w-4 h-4 text-sky-600" />
              Original Conversation Transcript ({draft.transcript.length} messages)
            </span>
            {showTranscript ? (
              <ChevronUp className="w-4 h-4 text-slate-500" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-500" />
            )}
          </button>
          {showTranscript && (
            <div className="mt-4 space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {draft.transcript.length === 0 ? (
                <p className="text-xs text-slate-500">No transcript recorded.</p>
              ) : (
                draft.transcript.map((turn, idx) => (
                  <div
                    key={turn.id}
                    className={`p-3 rounded-lg text-xs border ${
                      turn.speaker === 'AI'
                        ? 'bg-slate-50 border-slate-200 text-slate-700'
                        : 'bg-sky-50/70 border-sky-200 text-slate-900'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-semibold">
                        #{idx + 1} · {turn.speaker === 'AI' ? 'Debrief Companion' : 'Student Pilot'}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {turn.inputMode ? `via ${turn.inputMode}` : ''}
                      </span>
                    </div>
                    <p className="leading-relaxed">{turn.text}</p>
                  </div>
                ))
              )}
            </div>
          )}
        </Card>

        <Card className="p-4">
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="w-full flex items-center justify-between text-left cursor-pointer"
          >
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-800">
              <History className="w-4 h-4 text-slate-600" />
              Status & Review Audit Trail ({draft.reviewHistory.length} events)
            </span>
            {showHistory ? (
              <ChevronUp className="w-4 h-4 text-slate-500" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-500" />
            )}
          </button>
          {showHistory && (
            <div className="mt-4 space-y-2.5">
              {draft.reviewHistory.length === 0 ? (
                <p className="text-xs text-slate-500">No status transitions recorded.</p>
              ) : (
                draft.reviewHistory.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-start gap-2.5 text-xs border-l-2 border-slate-300 pl-3 py-0.5"
                  >
                    <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-slate-800">
                        {ev.action.replace(/_/g, ' ')} · {ev.actorName}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {formatDisplayDateTime(ev.timestamp)}
                      </p>
                      {ev.note && (
                        <p className="text-slate-600 mt-0.5">{ev.note}</p>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
