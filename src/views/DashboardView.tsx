import React, { useMemo } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Compass,
  FileText,
  Mic,
  Plane,
  RotateCcw,
  TrendingUp,
} from 'lucide-react';
import { AIRecommendationsPanel } from '../components/AIRecommendationsPanel';
import {
  Card,
  CategoryBadge,
  EmptyState,
  SafetyBanner,
  StatCard,
  StatusBadge,
  formatDisplayDate,
} from '../components/ui';
import { useApp } from '../context/AppContext';
import { computeStudentAnalytics } from '../engine/analyticsEngine';
import { AdminConsoleView } from './AdminConsoleView';

export const DashboardView: React.FC = () => {
  const {
    settings,
    activeStudent,
    activeInstructor,
    activeStudentDebriefs,
    activeStudentProgress,
    instructors,
    students,
    debriefs,
    navigateTo,
  } = useApp();

  const analytics = useMemo(
    () => computeStudentAnalytics(activeStudentDebriefs),
    [activeStudentDebriefs]
  );

  // Role-adapted dashboard experience
  if (settings.activeRole === 'ADMIN') {
    return <AdminConsoleView />;
  }

  if (settings.activeRole === 'INSTRUCTOR') {
    const instDebriefs = debriefs.filter(
      (d) => d.instructorId === activeInstructor?.id && d.status !== 'DRAFT'
    );
    const pendingList = instDebriefs.filter((d) => d.status === 'PENDING_REVIEW');
    const returnedList = instDebriefs.filter((d) => d.status === 'RETURNED_FOR_CHANGES');
    const approvedList = instDebriefs.filter((d) => d.status === 'APPROVED');

    return (
      <div className="space-y-6 max-w-6xl mx-auto">
        <div className="rounded-2xl bg-aviation-900 text-white p-6 aviation-grid-subtle border border-aviation-800">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-500/20 text-sky-300 border border-sky-400/30 mb-2">
                Instructor Overview · {activeInstructor?.baseAerodrome}
              </span>
              <h1 className="text-2xl font-bold tracking-tight">
                Welcome, {activeInstructor?.name}
              </h1>
              <p className="text-sm text-slate-300 mt-1">
                {activeInstructor?.designation} · {activeInstructor?.specialty}
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigateTo('instructor-review')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold bg-sky-500 text-slate-950 hover:bg-sky-400 cursor-pointer self-start md:self-auto"
            >
              <ClipboardCheck className="w-4 h-4" />
              Review Pending Debriefs ({pendingList.length})
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard
            label="Pending Your Review"
            value={pendingList.length}
            subtitle="Awaiting instructor observations & sign-off"
            icon={<Clock className="w-5 h-5" />}
            accent="amber"
            onClick={() => navigateTo('instructor-review')}
          />
          <StatCard
            label="Returned for Changes"
            value={returnedList.length}
            subtitle="Awaiting student updates"
            icon={<RotateCcw className="w-5 h-5" />}
            accent="rose"
            onClick={() => navigateTo('instructor-review')}
          />
          <StatCard
            label="Approved Debriefs"
            value={approvedList.length}
            subtitle="Finalized with instructor feedback"
            icon={<CheckCircle2 className="w-5 h-5" />}
            accent="emerald"
            onClick={() => navigateTo('instructor-review')}
          />
        </div>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900">
              Pending Debriefs Assigned to You
            </h2>
            <button
              type="button"
              onClick={() => navigateTo('instructor-review')}
              className="text-xs font-semibold text-sky-700 hover:text-sky-900 cursor-pointer"
            >
              Open Full Review Portal →
            </button>
          </div>
          {pendingList.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 className="w-6 h-6 text-emerald-600" />}
              title="All assigned debriefs reviewed"
              description="There are no pending student debriefs waiting in your queue right now."
            />
          ) : (
            <div className="space-y-2.5">
              {pendingList.map((deb) => {
                const stu = students.find((s) => s.id === deb.studentId);
                return (
                  <button
                    key={deb.id}
                    type="button"
                    onClick={() => navigateTo('instructor-review', { debriefId: deb.id })}
                    className="w-full p-4 rounded-xl border border-slate-200 hover:border-sky-300 hover:bg-sky-50/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900 text-sm">
                          {deb.exercise}
                        </span>
                        <StatusBadge status={deb.status} />
                        <CategoryBadge category={deb.mainCategory} />
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        Student: <strong>{stu?.name}</strong> ({stu?.callsignId}) · Flight Date:{' '}
                        {formatDisplayDate(deb.flightDate)}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-sky-700">
                      Open Review →
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    );
  }

  // ================= STUDENT PILOT DASHBOARD =================
  const assignedInstructor = instructors.find(
    (i) => i.id === activeStudent?.assignedInstructorId
  );

  const pendingChecklistCount = activeStudentProgress.checklist.filter(
    (c) => !c.completed
  ).length;

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Hero / Welcome, Problem-Value Framing & Student Profile */}
      <div className="rounded-2xl bg-aviation-900 text-white p-6 sm:p-7 aviation-grid-subtle border border-aviation-800 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-aviation-800 border border-sky-400/25 text-xs font-medium text-sky-300">
              <Plane className="w-3.5 h-3.5" />
              {activeStudent?.schoolName} · {activeStudent?.callsignId}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Welcome back, {activeStudent?.name}
            </h1>
            <p className="text-sm text-sky-100/95 font-medium max-w-2xl leading-relaxed">
              Turn every flight into a better next flight. Post-flight lessons fade fast between the runway and the briefing room—capture reflections by voice, get structured instructor sign-off, and focus your ground study.
            </p>
            <p className="text-xs text-slate-300">
              {activeStudent?.trainingStage} · Assigned Instructor:{' '}
              <span className="text-white font-medium">
                {assignedInstructor?.name ?? 'Assigned Instructor'}
              </span>{' '}
              · <span className="tabular-nums">{activeStudent?.totalLoggedSorties}</span> sample academy sorties ·{' '}
              <span className="tabular-nums">{analytics.completedDebriefs}</span> submitted debrief{analytics.completedDebriefs === 1 ? '' : 's'} here
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigateTo('new-debrief')}
              className="inline-flex items-center justify-center gap-2.5 px-5 py-3.5 rounded-xl text-sm font-bold bg-sky-500 text-slate-950 hover:bg-sky-400 transition-colors cursor-pointer shadow-sm"
            >
              <Mic className="w-4 h-4" />
              Start Flight Debrief
            </button>
            <button
              type="button"
              onClick={() => navigateTo('next-flight-prep')}
              className="inline-flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl text-sm font-semibold bg-aviation-800 text-white border border-aviation-600 hover:bg-aviation-700 transition-colors cursor-pointer"
            >
              <Compass className="w-4 h-4 text-sky-300" />
              Next-Flight Prep
            </button>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-aviation-800/90 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs text-slate-300">
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-aviation-800 border border-sky-400/30 text-sky-300 font-bold flex items-center justify-center shrink-0">
              1
            </span>
            <span>Reflect verbally or in text right after landing</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-aviation-800 border border-sky-400/30 text-sky-300 font-bold flex items-center justify-center shrink-0">
              2
            </span>
            <span>Submit structured report for instructor review</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-aviation-800 border border-sky-400/30 text-sky-300 font-bold flex items-center justify-center shrink-0">
              3
            </span>
            <span>Revise recurring learning gaps before next flight</span>
          </div>
        </div>
      </div>

      {/* Returned Debrief Action Alert (if any) */}
      {analytics.returnedCount > 0 && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-rose-950">
                {analytics.returnedCount} debrief{analytics.returnedCount > 1 ? 's' : ''}{' '}
                returned for your updates
              </p>
              <p className="text-xs text-rose-800 mt-0.5">
                Your instructor requested additional reflection details before approval.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const firstReturned = activeStudentDebriefs.find(
                (d) => d.status === 'RETURNED_FOR_CHANGES'
              );
              navigateTo('history', { debriefId: firstReturned?.id ?? null });
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-rose-700 text-white hover:bg-rose-800 cursor-pointer shrink-0 self-start sm:self-auto"
          >
            Review &amp; Resubmit
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Key Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Completed Debriefs"
          value={analytics.completedDebriefs}
          subtitle={`${analytics.draftCount} saved draft${analytics.draftCount === 1 ? '' : 's'}`}
          icon={<FileText className="w-5 h-5" />}
          accent="navy"
          onClick={() => navigateTo('history')}
        />
        <StatCard
          label="Pending Instructor Review"
          value={analytics.pendingCount}
          subtitle={
            analytics.returnedCount > 0
              ? `${analytics.returnedCount} returned for edits`
              : 'Submitted and awaiting sign-off'
          }
          icon={<Clock className="w-5 h-5" />}
          accent="amber"
          onClick={() => navigateTo('history')}
        />
        <StatCard
          label="Instructor Approved"
          value={analytics.approvedCount}
          subtitle="Finalized with instructor feedback"
          icon={<CheckCircle2 className="w-5 h-5" />}
          accent="emerald"
          onClick={() => navigateTo('history')}
        />
        <StatCard
          label="Prep Items Remaining"
          value={pendingChecklistCount}
          subtitle={`${activeStudentProgress.reviewedTopicIds.length} study topics reviewed`}
          icon={<BookOpen className="w-5 h-5" />}
          accent="sky"
          onClick={() => navigateTo('next-flight-prep')}
        />
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Flight Activity (2 cols) */}
        <Card className="lg:col-span-2 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Recent Flight Activity
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Click any flight record to inspect transcript, report, or instructor review.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigateTo('history')}
              className="text-xs font-semibold text-sky-700 hover:text-sky-900 cursor-pointer"
            >
              View All History →
            </button>
          </div>

          {activeStudentDebriefs.length === 0 ? (
            <EmptyState
              icon={<Plane className="w-6 h-6" />}
              title="No flight debriefs recorded yet"
              description="Start your first voice-first flight debrief to build your personal learning history and next-flight preparation plan."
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
            <div className="space-y-2.5">
              {activeStudentDebriefs.slice(0, 5).map((deb) => {
                const inst = instructors.find((i) => i.id === deb.instructorId);
                return (
                  <button
                    key={deb.id}
                    type="button"
                    onClick={() => navigateTo('history', { debriefId: deb.id })}
                    className="w-full p-3.5 rounded-xl border border-slate-200 hover:border-sky-300 hover:bg-sky-50/25 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900 truncate">
                          {deb.exercise}
                        </span>
                        <StatusBadge status={deb.status} />
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                        <span>{formatDisplayDate(deb.flightDate)}</span>
                        {deb.aircraftType && <span>{deb.aircraftType}</span>}
                        <span>Instructor: {inst?.name ?? deb.instructorId}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <CategoryBadge category={deb.mainCategory} />
                      <ArrowRight className="w-4 h-4 text-slate-400" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </Card>

        {/* Next-Flight Preparation Card */}
        <Card className="p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Compass className="w-4 h-4 text-sky-600" />
                Next-Flight Preparation
              </h2>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed p-3 rounded-lg bg-sky-50/70 border border-sky-200/80">
              {analytics.narrativeInsight}
            </p>

            <div className="mt-4">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Recommended Revision Topics
              </p>
              {analytics.recommendedTopics.length === 0 ? (
                <p className="text-xs text-slate-500 italic">
                  Complete a debrief to receive tailored topic recommendations.
                </p>
              ) : (
                <ul className="space-y-2">
                  {analytics.recommendedTopics.slice(0, 3).map((rec) => {
                    const isReviewed = activeStudentProgress.reviewedTopicIds.includes(
                      rec.topic.id
                    );
                    return (
                      <li key={rec.topic.id}>
                        <button
                          type="button"
                          onClick={() =>
                            navigateTo('resources', { studyTopicId: rec.topic.id })
                          }
                          className="w-full p-2.5 rounded-lg border border-slate-200 hover:border-sky-300 text-left flex items-start justify-between gap-2 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900 truncate">
                              {rec.topic.title}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                              {rec.topic.category}
                            </p>
                          </div>
                          {isReviewed ? (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold shrink-0">
                              Reviewed
                            </span>
                          ) : (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 font-semibold shrink-0">
                              Revise
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigateTo('next-flight-prep')}
            className="mt-5 w-full py-2.5 rounded-xl text-xs font-semibold bg-aviation-900 text-white hover:bg-aviation-800 cursor-pointer flex items-center justify-center gap-1.5"
          >
            Open Personalized Prep Plan
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </Card>
      </div>

      {/* Recurring Learning Gaps & Chronological Learning Pattern */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Frequently Recurring Learning Gaps
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Learning indicators derived from student reflections and instructor notes (not proficiency ratings).
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigateTo('progress')}
              className="text-xs font-semibold text-sky-700 hover:text-sky-900 cursor-pointer shrink-0"
            >
              Full Analytics →
            </button>
          </div>

          {activeStudentDebriefs.length === 0 ? (
            <p className="text-xs text-slate-500 italic py-4">
              No debrief data available yet.
            </p>
          ) : (
            <div className="space-y-3 mt-3">
              {analytics.categorySummaries.map((item) => {
                const maxVal = Math.max(
                  1,
                  ...analytics.categorySummaries.map((c) => c.totalOccurrences)
                );
                const pct = Math.round((item.totalOccurrences / maxVal) * 100);
                return (
                  <button
                    key={item.category}
                    type="button"
                    onClick={() => navigateTo('progress')}
                    className="w-full text-left group cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-semibold text-slate-800 group-hover:text-sky-700">
                        {item.category}
                      </span>
                      <span className="text-slate-500">
                        {item.totalOccurrences} debrief{item.totalOccurrences === 1 ? '' : 's'}
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-sky-600 transition-all"
                        style={{ width: `${Math.max(item.totalOccurrences > 0 ? 8 : 0, pct)}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-sky-600" />
                Learning Reflection Pattern Over Time
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Strengths vs. challenges logged per flight (educational reflection indicator only).
              </p>
            </div>
          </div>

          {analytics.timeline.length === 0 ? (
            <p className="text-xs text-slate-500 italic py-4">
              Your reflection timeline will appear once you complete your first debrief.
            </p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {analytics.timeline.slice(-5).map((pt) => (
                <button
                  key={pt.debriefId}
                  type="button"
                  onClick={() => navigateTo('history', { debriefId: pt.debriefId })}
                  className="w-full p-2.5 rounded-lg bg-slate-50 hover:bg-sky-50/40 border border-slate-200 flex items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">
                      {pt.exercise}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {formatDisplayDate(pt.flightDate)} · {pt.mainCategory}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 text-[11px] font-medium">
                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                      +{pt.strengthsCount} well
                    </span>
                    <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                      {pt.difficultyCount} focus
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </Card>
      </div>

      <AIRecommendationsPanel compact />

      <SafetyBanner />
    </div>
  );
};
