import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Info,
  RotateCw,
  Search,
  Sparkles,
} from 'lucide-react';
import { Card, CategoryBadge, EmptyState } from '../components/ui';
import { useApp } from '../context/AppContext';
import { STUDY_TOPICS } from '../data/studyTopics';
import { computeStudentAnalytics } from '../engine/analyticsEngine';
import { LEARNING_CATEGORIES, LearningCategory, StudyTopic } from '../types';

type StudyTab = 'ALL' | 'RECOMMENDED' | 'SAVED' | 'REVIEWED';

export const StudyResourcesView: React.FC = () => {
  const {
    activeStudentDebriefs,
    activeStudentProgress,
    selectedStudyTopicId,
    setSelectedStudyTopicId,
    toggleReviewedTopic,
    toggleSavedTopic,
  } = useApp();

  const [tab, setTab] = useState<StudyTab>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<LearningCategory | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [flashcardIndex, setFlashcardIndex] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);

  const analytics = useMemo(
    () => computeStudentAnalytics(activeStudentDebriefs),
    [activeStudentDebriefs]
  );

  const recommendedMap = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const r of analytics.recommendedTopics) {
      m.set(r.topic.id, r.reasons);
    }
    return m;
  }, [analytics.recommendedTopics]);

  const filteredTopics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return STUDY_TOPICS.filter((topic) => {
      if (categoryFilter !== 'ALL' && topic.category !== categoryFilter) return false;
      if (tab === 'RECOMMENDED' && !recommendedMap.has(topic.id)) return false;
      if (tab === 'SAVED' && !activeStudentProgress.savedTopicIds.includes(topic.id))
        return false;
      if (tab === 'REVIEWED' && !activeStudentProgress.reviewedTopicIds.includes(topic.id))
        return false;

      if (!q) return true;
      const hay = `${topic.title} ${topic.category} ${topic.summary} ${topic.keywords.join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [
    activeStudentProgress.reviewedTopicIds,
    activeStudentProgress.savedTopicIds,
    categoryFilter,
    recommendedMap,
    searchQuery,
    tab,
  ]);

  const activeTopic: StudyTopic | null = useMemo(() => {
    if (selectedStudyTopicId) {
      const found = STUDY_TOPICS.find((t) => t.id === selectedStudyTopicId);
      if (found) return found;
    }
    return filteredTopics[0] ?? null;
  }, [filteredTopics, selectedStudyTopicId]);

  useEffect(() => {
    setFlashcardIndex(0);
    setCardFlipped(false);
  }, [activeTopic?.id]);

  const currentFlashcard =
    activeTopic && activeTopic.flashcards.length > 0
      ? activeTopic.flashcards[flashcardIndex % activeTopic.flashcards.length]
      : null;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Study Resources &amp; Revision Cards
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Concise educational notes and interactive flashcards across all five aviation learning categories.
          </p>
        </div>
        <div className="text-xs text-slate-600 flex items-center gap-3">
          <span>
            Reviewed:{' '}
            <strong className="text-emerald-700">
              {activeStudentProgress.reviewedTopicIds.length} / {STUDY_TOPICS.length}
            </strong>
          </span>
          <span>
            Saved:{' '}
            <strong className="text-sky-700">
              {activeStudentProgress.savedTopicIds.length}
            </strong>
          </span>
        </div>
      </div>

      {/* Explicit Educational Notice */}
      <div className="rounded-xl border border-slate-200 bg-slate-100/80 px-4 py-3 flex items-start gap-2.5 text-xs text-slate-700">
        <Info className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />
        <p>
          <strong>Educational Revision Material Only:</strong> Notes and flashcards below are original study aids for student pilot reflection. They are not official DGCA, CAR, or aircraft manufacturer (POH/AFM) publications.
        </p>
      </div>

      {/* Contextual Recommendations from Debriefs */}
      {analytics.recommendedTopics.length > 0 && (
        <Card className="p-4 sm:p-5 bg-sky-50/50 border-sky-200">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-900 mb-2.5">
            <Sparkles className="w-4 h-4 text-sky-600" />
            Recommended Based on Your Recent Debriefs
          </div>
          <div className="flex flex-wrap gap-2">
            {analytics.recommendedTopics.slice(0, 4).map((rec) => (
              <button
                key={rec.topic.id}
                type="button"
                onClick={() => setSelectedStudyTopicId(rec.topic.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                  activeTopic?.id === rec.topic.id
                    ? 'bg-aviation-900 text-white border-aviation-900'
                    : 'bg-white text-slate-800 border-sky-300 hover:bg-sky-50'
                }`}
              >
                {rec.topic.title}
              </button>
            ))}
          </div>
        </Card>
      )}

      {/* Filters */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { key: 'ALL', label: 'All Topics' },
                { key: 'RECOMMENDED', label: `Recommended (${recommendedMap.size})` },
                {
                  key: 'SAVED',
                  label: `Saved (${activeStudentProgress.savedTopicIds.length})`,
                },
                {
                  key: 'REVIEWED',
                  label: `Reviewed (${activeStudentProgress.reviewedTopicIds.length})`,
                },
              ] as { key: StudyTab; label: string }[]
            ).map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setTab(t.key);
                  setSelectedStudyTopicId(null);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  tab === t.key
                    ? 'bg-aviation-900 text-white border-aviation-900'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by learning category"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value as LearningCategory | 'ALL');
                setSelectedStudyTopicId(null);
              }}
              className="px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white"
            >
              <option value="ALL">All 5 Categories</option>
              {LEARNING_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <div className="relative w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSelectedStudyTopicId(null);
                }}
                placeholder="Search study topics..."
                aria-label="Search study topics"
                className="w-full pl-8 pr-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
          </div>
        </div>
      </Card>

      {/* Topic Master-Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Topic List */}
        <div className="lg:col-span-5 space-y-2.5">
          {filteredTopics.length === 0 ? (
            <EmptyState
              icon={<BookOpen className="w-6 h-6" />}
              title="No matching study modules"
              description="Adjust your category filter, tab, or search term to explore revision notes."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setTab('ALL');
                    setCategoryFilter('ALL');
                    setSearchQuery('');
                  }}
                  className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer"
                >
                  Show All Topics
                </button>
              }
            />
          ) : (
            filteredTopics.map((topic) => {
              const isSelected = activeTopic?.id === topic.id;
              const isReviewed = activeStudentProgress.reviewedTopicIds.includes(topic.id);
              const isSaved = activeStudentProgress.savedTopicIds.includes(topic.id);
              const recReasons = recommendedMap.get(topic.id);

              return (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => setSelectedStudyTopicId(topic.id)}
                  className={`w-full p-4 rounded-xl border text-left transition-all cursor-pointer ${
                    isSelected
                      ? 'border-sky-500 bg-sky-50/70 ring-1 ring-sky-500'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <CategoryBadge category={topic.category} />
                    <div className="flex items-center gap-1.5">
                      {recReasons && (
                        <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-[10px] font-semibold text-amber-800">
                          Gap Match
                        </span>
                      )}
                      {isReviewed && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      )}
                      {isSaved && (
                        <Bookmark className="w-4 h-4 text-sky-600 fill-current" />
                      )}
                    </div>
                  </div>
                  <h3 className="mt-2 text-sm font-bold text-slate-900">
                    {topic.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600 line-clamp-2">
                    {topic.summary}
                  </p>
                </button>
              );
            })
          )}
        </div>

        {/* Active Topic Detail & Flashcards */}
        <div className="lg:col-span-7">
          {!activeTopic ? (
            <EmptyState
              icon={<BookOpen className="w-6 h-6" />}
              title="Select a study topic"
              description="Choose any module on the left to read revision notes and practise flashcards."
            />
          ) : (
            <Card className="p-5 sm:p-6 space-y-6">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <CategoryBadge category={activeTopic.category} />
                    <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                      {activeTopic.difficultyLevel}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <Clock className="w-3.5 h-3.5" />
                      ~{activeTopic.estimatedMinutes} min read
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void toggleSavedTopic(activeTopic.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                        activeStudentProgress.savedTopicIds.includes(activeTopic.id)
                          ? 'bg-sky-50 text-sky-800 border-sky-300'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <Bookmark
                        className={`w-3.5 h-3.5 ${
                          activeStudentProgress.savedTopicIds.includes(activeTopic.id)
                            ? 'fill-current'
                            : ''
                        }`}
                      />
                      {activeStudentProgress.savedTopicIds.includes(activeTopic.id)
                        ? 'Saved'
                        : 'Save for Later'}
                    </button>

                    <button
                      type="button"
                      onClick={() => void toggleReviewedTopic(activeTopic.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                        activeStudentProgress.reviewedTopicIds.includes(activeTopic.id)
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-aviation-900 text-white border-aviation-900 hover:bg-aviation-800'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {activeStudentProgress.reviewedTopicIds.includes(activeTopic.id)
                        ? 'Marked as Reviewed'
                        : 'Mark as Reviewed'}
                    </button>
                  </div>
                </div>

                <h2 className="mt-3 text-xl font-bold text-slate-900">
                  {activeTopic.title}
                </h2>
                {recommendedMap.has(activeTopic.id) && (
                  <p className="mt-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                    <strong>Why recommended:</strong>{' '}
                    {recommendedMap.get(activeTopic.id)?.join(' · ')}
                  </p>
                )}
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Simple Explanation
                </h3>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {activeTopic.explanation}
                </p>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Key Revision Points
                </h3>
                <ul className="space-y-2">
                  {activeTopic.keyPoints.map((pt, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2.5 text-sm text-slate-800 bg-slate-50 border border-slate-200/80 rounded-lg p-3"
                    >
                      <span className="w-5 h-5 rounded-full bg-aviation-900 text-sky-300 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                        {i + 1}
                      </span>
                      <span className="leading-relaxed">{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Interactive Revision Flashcards */}
              {currentFlashcard && (
                <div className="pt-2 border-t border-slate-200">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Revision Flashcards ({flashcardIndex + 1} /{' '}
                      {activeTopic.flashcards.length})
                    </h3>
                    <span className="text-xs text-slate-500">
                      Click card to reveal answer
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setCardFlipped((f) => !f)}
                    className={`w-full min-h-[150px] p-5 rounded-xl border-2 text-left flex flex-col justify-between transition-colors cursor-pointer ${
                      cardFlipped
                        ? 'bg-emerald-50/60 border-emerald-400'
                        : 'bg-aviation-900 text-white border-aviation-800'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider">
                      <span className={cardFlipped ? 'text-emerald-800' : 'text-sky-300'}>
                        {cardFlipped ? 'Revision Answer' : 'Question Prompt'}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 ${
                          cardFlipped ? 'text-emerald-700' : 'text-slate-300'
                        }`}
                      >
                        <RotateCw className="w-3 h-3" /> Flip
                      </span>
                    </div>
                    <p
                      className={`mt-3 text-sm sm:text-base font-medium leading-relaxed ${
                        cardFlipped ? 'text-slate-900' : 'text-white'
                      }`}
                    >
                      {cardFlipped ? currentFlashcard.back : currentFlashcard.front}
                    </p>
                    <span className="mt-3 text-[11px] opacity-70">
                      {cardFlipped
                        ? 'Click to flip back to prompt'
                        : 'Tap card to check your recall'}
                    </span>
                  </button>

                  {activeTopic.flashcards.length > 1 && (
                    <div className="mt-3 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => {
                          setFlashcardIndex(
                            (prev) =>
                              (prev - 1 + activeTopic.flashcards.length) %
                              activeTopic.flashcards.length
                          );
                          setCardFlipped(false);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" /> Previous
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFlashcardIndex(
                            (prev) => (prev + 1) % activeTopic.flashcards.length
                          );
                          setCardFlipped(false);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                      >
                        Next Card <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};
