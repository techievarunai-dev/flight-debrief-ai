import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Info,
  Layers,
  Mic,
  TrendingUp,
  X,
} from 'lucide-react';
import { AIRecommendationsPanel } from '../components/AIRecommendationsPanel';
import {
  Card,
  CategoryBadge,
  EmptyState,
  StatusBadge,
  formatDisplayDate,
} from '../components/ui';
import { useApp } from '../context/AppContext';
import { computeStudentAnalytics } from '../engine/analyticsEngine';
import { LearningCategory } from '../types';

export const LearningProgressView: React.FC = () => {
  const {
    activeStudent,
    activeStudentDebriefs,
    activeStudentProgress,
    navigateTo,
  } = useApp();

  const [selectedCategory, setSelectedCategory] = useState<LearningCategory | null>(null);

  const analytics = useMemo(
    () => computeStudentAnalytics(activeStudentDebriefs),
    [activeStudentDebriefs]
  );

  const selectedCategorySummary = useMemo(
    () =>
      selectedCategory
        ? analytics.categorySummaries.find((c) => c.category === selectedCategory) ?? null
        : null,
    [analytics.categorySummaries, selectedCategory]
  );

  const contributingDebriefs = useMemo(() => {
    if (!selectedCategorySummary) return [];
    return activeStudentDebriefs.filter(
      (d) =>
        d.status !== 'DRAFT' &&
        selectedCategorySummary.contributingDebriefIds.includes(d.id)
    );
  }, [activeStudentDebriefs, selectedCategorySummary]);

  const maxCategoryCount = Math.max(
    1,
    ...analytics.categorySummaries.map((c) => c.totalOccurrences)
  );

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Learning Progress &amp; Pattern Intelligence
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Track recurring learning themes across {activeStudent?.name}&apos;s debrief reflections and instructor feedback.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigateTo('next-flight-prep')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-aviation-900 text-white hover:bg-aviation-800 cursor-pointer self-start"
        >
          Open Next-Flight Prep Plan
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Explicit Learning-Indicator Disclaimer */}
      <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-4 flex items-start gap-3">
        <Info className="w-5 h-5 text-sky-700 shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm text-slate-700 leading-relaxed">
          <strong className="text-slate-900">Learning Indicators — Not Proficiency Assessments: </strong>
          Counts below reflect how frequently each aviation category appeared in student-reported difficulties and instructor revision guidance. A decrease in reported difficulties does not constitute proof of flight competency or licensing readiness.
        </div>
      </div>

      {activeStudentDebriefs.length === 0 ? (
        <EmptyState
          icon={<TrendingUp className="w-6 h-6" />}
          title="No learning patterns recorded yet"
          description="Complete and save flight debriefs to visualize category frequencies, recurring study topics, and chronological reflection patterns."
          action={
            <button
              type="button"
              onClick={() => navigateTo('new-debrief')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-aviation-900 text-white hover:bg-aviation-800 cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5 text-sky-400" />
              Start Flight Debrief
            </button>
          }
        />
      ) : (
        <>
          {/* Key Narrative Pattern Callout */}
          <Card className="p-5 bg-aviation-900 text-white border-aviation-800">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <p className="text-xs font-bold uppercase tracking-wider text-sky-300">
                Learning Indicator Summary
              </p>
              <span className="text-xs text-slate-300 tabular-nums">
                Based on {analytics.completedDebriefs} submitted debrief
                {analytics.completedDebriefs === 1 ? '' : 's'} ({analytics.approvedCount} instructor-approved)
              </span>
            </div>
            <p className="text-sm sm:text-base text-slate-100 leading-relaxed">
              {analytics.narrativeInsight}
            </p>
          </Card>

          <AIRecommendationsPanel />

          {/* Category Breakdown Chart & Clickable Drill-Down */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="p-5 sm:p-6">
              <div className="mb-4">
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Layers className="w-4 h-4 text-sky-600" />
                  Category-Wise Learning Indicators
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Click any category to inspect the exact debrief records that contributed to it.
                </p>
              </div>

              <div className="space-y-3.5">
                {analytics.categorySummaries.map((cat) => {
                  const pct = Math.round((cat.totalOccurrences / maxCategoryCount) * 100);
                  const isActive = selectedCategory === cat.category;
                  return (
                    <button
                      key={cat.category}
                      type="button"
                      onClick={() =>
                        setSelectedCategory(isActive ? null : cat.category)
                      }
                      className={`w-full p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        isActive
                          ? 'border-sky-500 bg-sky-50/70'
                          : 'border-slate-200 hover:border-sky-300 bg-white'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                        <span className="text-sm font-semibold text-slate-900">
                          {cat.category}
                        </span>
                        <span className="text-xs text-slate-600">
                          <strong>{cat.totalOccurrences}</strong> debrief
                          {cat.totalOccurrences === 1 ? '' : 's'} ·{' '}
                          {cat.difficultyMentions} student note
                          {cat.difficultyMentions === 1 ? '' : 's'} ·{' '}
                          {cat.instructorMentions} instructor rec
                          {cat.instructorMentions === 1 ? '' : 's'}
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-sky-600"
                          style={{
                            width: `${cat.totalOccurrences > 0 ? Math.max(8, pct) : 0}%`,
                          }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </Card>

            {/* Historical Learning Pattern Chart (SVG) */}
            <Card className="p-5 sm:p-6">
              <div className="mb-4">
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-sky-600" />
                  Historical Reflection Pattern
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Logged strengths vs. focus items across chronological debriefs (reflection volume indicator).
                </p>
              </div>

              <div className="space-y-4">
                {/* Clean SVG Bar Chart */}
                <div className="overflow-x-auto pb-2">
                  <div className="min-w-[320px] flex items-end gap-3 h-48 px-3 pt-6 pb-2.5 rounded-xl bg-slate-50 border border-slate-200">
                    {analytics.timeline.map((pt) => {
                      const maxBar = Math.max(
                        2,
                        ...analytics.timeline.map((t) =>
                          Math.max(t.strengthsCount, t.difficultyCount)
                        )
                      );
                      const sHeight = Math.round((pt.strengthsCount / maxBar) * 100);
                      const dHeight = Math.round((pt.difficultyCount / maxBar) * 100);
                      return (
                        <button
                          key={pt.debriefId}
                          type="button"
                          onClick={() =>
                            navigateTo('history', { debriefId: pt.debriefId })
                          }
                          title={`${pt.flightDate}: ${pt.exercise} (+${pt.strengthsCount} strengths, ${pt.difficultyCount} challenges)`}
                          className="flex-1 flex flex-col items-center gap-1.5 group cursor-pointer"
                        >
                          <div className="w-full flex items-end justify-center gap-1.5 h-32 border-b border-slate-200 pb-0.5">
                            <div className="flex flex-col items-center justify-end h-full">
                              <span className="text-[10px] font-mono text-emerald-700 mb-0.5 tabular-nums">
                                {pt.strengthsCount}
                              </span>
                              <div
                                className="w-3.5 rounded-t bg-emerald-500 group-hover:bg-emerald-600 transition-all"
                                style={{
                                  height: `${pt.strengthsCount > 0 ? Math.max(10, sHeight) : 0}%`,
                                }}
                                title={`Strengths noted: ${pt.strengthsCount}`}
                              />
                            </div>
                            <div className="flex flex-col items-center justify-end h-full">
                              <span className="text-[10px] font-mono text-amber-700 mb-0.5 tabular-nums">
                                {pt.difficultyCount}
                              </span>
                              <div
                                className="w-3.5 rounded-t bg-amber-500 group-hover:bg-amber-600 transition-all"
                                style={{
                                  height: `${pt.difficultyCount > 0 ? Math.max(10, dHeight) : 0}%`,
                                }}
                                title={`Challenges noted: ${pt.difficultyCount}`}
                              />
                            </div>
                          </div>
                          <span className="text-[10px] font-mono text-slate-500 whitespace-nowrap tabular-nums">
                            {pt.flightDate.slice(5)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-4 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-xs bg-emerald-500" />
                    Strengths Reflected
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-xs bg-amber-500" />
                    Difficulties / Focus Items
                  </span>
                </div>

                {/* Recent Improvement / Strengths */}
                <div className="pt-2 border-t border-slate-100">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Recent Reported Strengths
                  </p>
                  {analytics.recentStrengths.length === 0 ? (
                    <p className="text-xs text-slate-500 italic">
                      No strengths logged yet.
                    </p>
                  ) : (
                    <ul className="space-y-1.5">
                      {analytics.recentStrengths.slice(0, 3).map((st, idx) => (
                        <li
                          key={`${st.debriefId}-${idx}`}
                          className="text-xs text-slate-700 flex items-start gap-2"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>
                            {st.text}{' '}
                            <span className="text-slate-400">
                              ({formatDisplayDate(st.flightDate)})
                            </span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </Card>
          </div>

          {/* Drill-Down Drawer for Selected Category */}
          {selectedCategorySummary && (
            <Card className="p-5 sm:p-6 border-2 border-sky-400">
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <CategoryBadge category={selectedCategorySummary.category} />
                    <span className="text-xs text-slate-500">
                      Contributing Debrief Records ({contributingDebriefs.length})
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 mt-1.5">
                    Why {selectedCategorySummary.category} appeared in your learning indicators
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCategory(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                  aria-label="Close category details"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {contributingDebriefs.length === 0 ? (
                <p className="text-sm text-slate-600">
                  No difficulties or instructor recommendations were logged under {selectedCategorySummary.category} yet.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {contributingDebriefs.map((deb) => {
                    const catDiffs = deb.report.difficultiesExperienced.filter(
                      (df) => (df.category ?? deb.mainCategory) === selectedCategorySummary.category
                    );
                    return (
                      <div
                        key={deb.id}
                        className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-slate-900">
                              {deb.exercise}
                            </span>
                            <StatusBadge status={deb.status} />
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {formatDisplayDate(deb.flightDate)}
                          </p>
                          {catDiffs.length > 0 && (
                            <ul className="mt-2 space-y-1 text-xs text-slate-700 list-disc pl-4">
                              {catDiffs.map((d) => (
                                <li key={d.id}>{d.text}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            navigateTo('history', { debriefId: deb.id })
                          }
                          className="text-xs font-semibold text-sky-700 hover:text-sky-900 self-start cursor-pointer"
                        >
                          Open Complete Debrief →
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          )}

          {/* Topics Requiring Revision */}
          <Card className="p-5 sm:p-6">
            <h2 className="text-base font-bold text-slate-900 mb-3">
              Recommended Study Modules Linked to Your Debriefs
            </h2>
            {analytics.recommendedTopics.length === 0 ? (
              <p className="text-sm text-slate-500">
                No specific topics flagged yet. Explore Study Resources for revision modules across all 5 categories.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {analytics.recommendedTopics.map((rec) => {
                  const isReviewed = activeStudentProgress.reviewedTopicIds.includes(
                    rec.topic.id
                  );
                  return (
                    <div
                      key={rec.topic.id}
                      className="p-4 rounded-xl border border-slate-200 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <CategoryBadge category={rec.topic.category} />
                          {isReviewed && (
                            <span className="text-[11px] font-semibold text-emerald-700">
                              Reviewed ✓
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm font-bold text-slate-900">
                          {rec.topic.title}
                        </h3>
                        <ul className="mt-2 space-y-1 text-xs text-slate-600">
                          {rec.reasons.slice(0, 2).map((r, i) => (
                            <li key={i}>• {r}</li>
                          ))}
                        </ul>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          navigateTo('resources', { studyTopicId: rec.topic.id })
                        }
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 hover:text-sky-900 cursor-pointer"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        Open Revision Notes &amp; Flashcards
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
};
