import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  CheckSquare,
  Compass,
  Mic,
  Plus,
  RotateCw,
  Square,
  Trash2,
  UserCheck,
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

export const NextFlightPrepView: React.FC = () => {
  const {
    activeStudent,
    activeStudentDebriefs,
    activeStudentProgress,
    toggleReviewedTopic,
    toggleChecklistItem,
    addChecklistItem,
    removeChecklistItem,
    navigateTo,
  } = useApp();

  const [newTaskText, setNewTaskText] = useState('');
  const [flippedCards, setFlippedCards] = useState<Record<string, boolean>>({});

  const analytics = useMemo(
    () => computeStudentAnalytics(activeStudentDebriefs),
    [activeStudentDebriefs]
  );

  const handleAddChecklist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskText.trim()) return;
    await addChecklistItem(newTaskText);
    setNewTaskText('');
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Next-Flight Preparation Plan
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Personalized ground revision plan for {activeStudent?.name} generated from recent debriefs and instructor observations.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigateTo('resources')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-300 text-slate-800 hover:bg-slate-50 cursor-pointer self-start"
        >
          <BookOpen className="w-4 h-4 text-sky-600" />
          Browse Full Study Library
        </button>
      </div>

      {/* Personalized Summary Banner */}
      <Card className="p-5 sm:p-6 bg-aviation-900 text-white border-aviation-800">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-aviation-800 text-sky-400 flex items-center justify-center shrink-0">
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-sky-300">
              System-Generated Pre-Sortie Study Focus
            </p>
            <p className="mt-1 text-sm sm:text-base text-slate-100 leading-relaxed">
              {analytics.narrativeInsight}
            </p>
          </div>
        </div>
      </Card>

      <AIRecommendationsPanel />

      {activeStudentDebriefs.length === 0 ? (
        <EmptyState
          icon={<Compass className="w-6 h-6" />}
          title="No debrief history to personalize from yet"
          description="Record a flight debrief first, or add your own custom ground-study items to the checklist below."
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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Recommended Topics + Inline Flashcards (7 cols) */}
          <div className="lg:col-span-7 space-y-5">
            <Card className="p-5 sm:p-6">
              <h2 className="text-base font-bold text-slate-900 mb-1">
                Recommended Topics &amp; Short Revision Notes
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                Educational revision material matched to your recent flight challenges and instructor guidance.
              </p>

              {analytics.recommendedTopics.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No specific revision topics matched yet. Explore Study Resources to mark topics for review.
                </p>
              ) : (
                <div className="space-y-4">
                  {analytics.recommendedTopics.slice(0, 4).map((rec) => {
                    const isReviewed = activeStudentProgress.reviewedTopicIds.includes(
                      rec.topic.id
                    );
                    const fc = rec.topic.flashcards[0];
                    const isFlipped = !!flippedCards[rec.topic.id];

                    return (
                      <div
                        key={rec.topic.id}
                        className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <CategoryBadge category={rec.topic.category} />
                            <h3 className="text-sm font-bold text-slate-900 mt-1.5">
                              {rec.topic.title}
                            </h3>
                          </div>
                          <button
                            type="button"
                            onClick={() => void toggleReviewedTopic(rec.topic.id)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                              isReviewed
                                ? 'bg-emerald-700 text-white border-emerald-700'
                                : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {isReviewed ? 'Reviewed' : 'Mark Reviewed'}
                          </button>
                        </div>

                        <p className="text-xs text-slate-700 leading-relaxed">
                          {rec.topic.summary}
                        </p>

                        <ul className="text-xs text-slate-600 space-y-1 list-disc pl-4">
                          {rec.topic.keyPoints.slice(0, 2).map((kp, i) => (
                            <li key={i}>{kp}</li>
                          ))}
                        </ul>

                        {fc && (
                          <button
                            type="button"
                            onClick={() =>
                              setFlippedCards((prev) => ({
                                ...prev,
                                [rec.topic.id]: !prev[rec.topic.id],
                              }))
                            }
                            className={`w-full p-3 rounded-lg border text-left text-xs cursor-pointer transition-colors ${
                              isFlipped
                                ? 'bg-emerald-50 border-emerald-300 text-slate-900'
                                : 'bg-white border-slate-300 text-slate-800 hover:border-sky-400'
                            }`}
                          >
                            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider mb-1 text-sky-700">
                              <span>
                                {isFlipped ? 'Flashcard Answer' : 'Quick Recall Check'}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <RotateCw className="w-3 h-3" /> Flip
                              </span>
                            </div>
                            <p className="leading-relaxed">
                              {isFlipped ? fc.back : fc.front}
                            </p>
                          </button>
                        )}

                        <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500">
                          <span>{rec.reasons[0]}</span>
                          <button
                            type="button"
                            onClick={() =>
                              navigateTo('resources', { studyTopicId: rec.topic.id })
                            }
                            className="font-semibold text-sky-700 hover:text-sky-900 cursor-pointer shrink-0 ml-2"
                          >
                            Full Module →
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>

          {/* Right: Previous Instructor Comments + Student Prep Checklist (5 cols) */}
          <div className="lg:col-span-5 space-y-5">
            <Card className="p-5">
              <h2 className="text-base font-bold text-slate-900 mb-3 flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-emerald-700" />
                Previous Instructor Comments
              </h2>
              {analytics.recentInstructorFeedback.length === 0 ? (
                <p className="text-xs text-slate-500 italic">
                  No instructor-reviewed debrief observations recorded yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {analytics.recentInstructorFeedback.slice(0, 3).map((fb) => (
                    <button
                      key={fb.debriefId}
                      type="button"
                      onClick={() =>
                        navigateTo('history', { debriefId: fb.debriefId })
                      }
                      className="w-full p-3.5 rounded-xl border border-slate-200 hover:border-sky-300 bg-slate-50/70 text-left cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-bold text-slate-900">
                          {fb.instructorName}
                        </span>
                        <StatusBadge status={fb.status} />
                      </div>
                      <p className="text-[11px] text-slate-500 mb-1.5">
                        {fb.exercise} · {formatDisplayDate(fb.flightDate)}
                      </p>
                      <p className="text-xs text-slate-700 leading-relaxed">
                        {fb.observations}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </Card>

            {/* Student Preparation Checklist */}
            <Card className="p-5">
              <h2 className="text-base font-bold text-slate-900 mb-1">
                Student Preparation Checklist
              </h2>
              <p className="text-xs text-slate-500 mb-3">
                Track what you have reviewed before heading to the briefing room.
              </p>

              <form onSubmit={handleAddChecklist} className="flex gap-2 mb-4">
                <input
                  type="text"
                  value={newTaskText}
                  onChange={(e) => setNewTaskText(e.target.value)}
                  placeholder="Add personal prep task..."
                  aria-label="Add preparation checklist item"
                  className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold bg-aviation-900 text-white rounded-lg hover:bg-aviation-800 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </form>

              {activeStudentProgress.checklist.length === 0 ? (
                <p className="text-xs text-slate-500 italic">
                  Your preparation checklist is empty. Add tasks above.
                </p>
              ) : (
                <ul className="space-y-2">
                  {activeStudentProgress.checklist.map((item) => (
                    <li
                      key={item.id}
                      className={`p-3 rounded-lg border flex items-start justify-between gap-2 ${
                        item.completed
                          ? 'bg-emerald-50/40 border-emerald-200'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => void toggleChecklistItem(item.id)}
                        className="flex items-start gap-2.5 text-left flex-1 cursor-pointer"
                      >
                        {item.completed ? (
                          <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                        )}
                        <span
                          className={`text-xs leading-relaxed ${
                            item.completed
                              ? 'line-through text-slate-500'
                              : 'text-slate-800'
                          }`}
                        >
                          {item.text}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeChecklistItem(item.id)}
                        aria-label="Remove checklist item"
                        className="text-slate-400 hover:text-rose-600 p-0.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
};
