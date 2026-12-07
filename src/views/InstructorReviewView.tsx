import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  RotateCcw,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { DebriefReportViewer } from '../components/DebriefReportViewer';
import {
  Card,
  CategoryBadge,
  EmptyState,
  StatusBadge,
  formatDisplayDate,
  formatDisplayDateTime,
} from '../components/ui';
import { useApp } from '../context/AppContext';
import { STUDY_TOPICS } from '../data/studyTopics';
import { DebriefStatus, FlightDebrief } from '../types';

type QueueFilter = 'PENDING_REVIEW' | 'RETURNED_FOR_CHANGES' | 'APPROVED' | 'ALL';

export const InstructorReviewView: React.FC = () => {
  const {
    settings,
    activeInstructor,
    activeStudentDebriefs,
    instructors,
    students,
    debriefs,
    selectedDebriefId,
    setSelectedDebriefId,
    saveDebriefRecord,
    setRole,
    navigateTo,
    pushToast,
  } = useApp();

  const [filter, setFilter] = useState<QueueFilter>('PENDING_REVIEW');
  const [onlyMyQueue, setOnlyMyQueue] = useState(true);

  // Instructor form fields
  const [observations, setObservations] = useState('');
  const [corrections, setCorrections] = useState('');
  const [selectedTopics, setSelectedTopics] = useState<string[]>([]);
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [returnComment, setReturnComment] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const reviewableDebriefs = useMemo(() => {
    return debriefs
      .filter((d) => {
        if (d.status === 'DRAFT') return false;
        if (
          settings.activeRole === 'INSTRUCTOR' &&
          onlyMyQueue &&
          d.instructorId !== activeInstructor?.id
        ) {
          return false;
        }
        if (filter !== 'ALL' && d.status !== filter) return false;
        return true;
      })
      .sort((a, b) => (b.safetyFlagged ? 1 : 0) - (a.safetyFlagged ? 1 : 0));
  }, [activeInstructor?.id, debriefs, filter, onlyMyQueue, settings.activeRole]);

  const selectedDebrief: FlightDebrief | undefined = useMemo(() => {
    if (selectedDebriefId) {
      const found = debriefs.find(
        (d) => d.id === selectedDebriefId && d.status !== 'DRAFT'
      );
      if (found) return found;
    }
    return reviewableDebriefs[0];
  }, [debriefs, reviewableDebriefs, selectedDebriefId]);

  useEffect(() => {
    if (!selectedDebrief) return;
    setObservations(selectedDebrief.instructorReview?.observations ?? '');
    setCorrections(selectedDebrief.instructorReview?.misunderstandingsCorrected ?? '');
    setSelectedTopics(
      selectedDebrief.instructorReview?.recommendedTopics ??
        selectedDebrief.report.conceptsToRevise.map((c) => c.topicId)
    );
    setAdditionalNotes(selectedDebrief.instructorReview?.additionalRevisionNotes ?? '');
    setReturnComment(selectedDebrief.instructorReview?.returnComment ?? '');
    setFormError(null);
  }, [selectedDebrief?.id]);

  // Student Role Gate: maintain clear student vs instructor boundary
  if (settings.activeRole === 'STUDENT') {
    const studentSubmitted = activeStudentDebriefs.filter((d) => d.status !== 'DRAFT');
    return (
      <div className="space-y-6 max-w-5xl mx-auto">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Instructor Review Portal
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Instructor observations and final approvals are restricted to Instructor &amp; Admin roles.
          </p>
        </div>

        <Card className="p-6 border-sky-200 bg-sky-50/40">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-aviation-900 text-sky-400 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  You are currently viewing as a Student Pilot
                </h2>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                  Students cannot self-approve debriefs or edit official instructor observations. Switch to the prototype <strong>Instructor</strong> role to review, return, or approve submitted debriefs.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setRole('INSTRUCTOR')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-aviation-900 text-white hover:bg-aviation-800 cursor-pointer shrink-0 self-start sm:self-auto"
            >
              <UserCheck className="w-4 h-4 text-sky-400" />
              Switch to Instructor Role
            </button>
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-3">
            Your Submitted Debrief Statuses
          </h3>
          {studentSubmitted.length === 0 ? (
            <EmptyState
              icon={<ClipboardCheck className="w-6 h-6" />}
              title="No submitted debriefs yet"
              description="Submit a completed debrief to see its review status here."
            />
          ) : (
            <div className="space-y-2.5">
              {studentSubmitted.map((d) => {
                const inst = instructors.find((i) => i.id === d.instructorId);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => navigateTo('history', { debriefId: d.id })}
                    className="w-full p-3.5 rounded-xl border border-slate-200 hover:border-sky-300 flex flex-wrap items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{d.exercise}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {formatDisplayDate(d.flightDate)} · Reviewer: {inst?.name}
                      </p>
                    </div>
                    <StatusBadge status={d.status} />
                  </button>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    );
  }

  const toggleTopicSelection = (topicId: string) => {
    setSelectedTopics((prev) =>
      prev.includes(topicId) ? prev.filter((id) => id !== topicId) : [...prev, topicId]
    );
  };

  const handleApprove = async () => {
    if (!selectedDebrief) return;
    setFormError(null);

    const now = new Date().toISOString();
    const reviewer =
      instructors.find((i) => i.id === selectedDebrief.instructorId) ?? activeInstructor;

    const updated: FlightDebrief = {
      ...selectedDebrief,
      status: 'APPROVED',
      updatedAt: now,
      instructorReview: {
        instructorId: activeInstructor?.id ?? reviewer.id,
        instructorName: activeInstructor?.name ?? reviewer.name,
        observations: observations.trim(),
        misunderstandingsCorrected: corrections.trim(),
        recommendedTopics: selectedTopics,
        additionalRevisionNotes: additionalNotes.trim(),
        reviewedAt: now,
        approvedAt: now,
      },
      reviewHistory: [
        ...selectedDebrief.reviewHistory,
        {
          id: `rh-${Date.now()}`,
          action: 'APPROVED',
          actorRole: settings.activeRole,
          actorName: activeInstructor?.name ?? reviewer.name,
          timestamp: now,
          note: observations.trim()
            ? 'Approved with instructor observations.'
            : 'Approved by instructor.',
        },
      ],
    };

    setSelectedDebriefId(updated.id);
    await saveDebriefRecord(updated);
    pushToast({
      type: 'success',
      title: 'Debrief Approved',
      description: `Approval timestamp and feedback saved for ${selectedDebrief.exercise}.`,
    });
  };

  const handleReturnForChanges = async () => {
    if (!selectedDebrief) return;
    if (!returnComment.trim()) {
      setFormError(
        'A return comment explaining what the student should update is required before returning a debrief.'
      );
      return;
    }
    setFormError(null);

    const now = new Date().toISOString();
    const reviewer =
      instructors.find((i) => i.id === selectedDebrief.instructorId) ?? activeInstructor;

    const updated: FlightDebrief = {
      ...selectedDebrief,
      status: 'RETURNED_FOR_CHANGES',
      updatedAt: now,
      instructorReview: {
        instructorId: activeInstructor?.id ?? reviewer.id,
        instructorName: activeInstructor?.name ?? reviewer.name,
        observations: observations.trim(),
        misunderstandingsCorrected: corrections.trim(),
        recommendedTopics: selectedTopics,
        additionalRevisionNotes: additionalNotes.trim(),
        returnComment: returnComment.trim(),
        reviewedAt: now,
      },
      reviewHistory: [
        ...selectedDebrief.reviewHistory,
        {
          id: `rh-${Date.now()}`,
          action: 'RETURNED_FOR_CHANGES',
          actorRole: settings.activeRole,
          actorName: activeInstructor?.name ?? reviewer.name,
          timestamp: now,
          note: returnComment.trim(),
        },
      ],
    };

    setSelectedDebriefId(updated.id);
    await saveDebriefRecord(updated);
    pushToast({
      type: 'info',
      title: 'Returned for Student Changes',
      description: 'The student can now edit their reflection and resubmit.',
    });
  };

  const countsByStatus = (status: DebriefStatus | 'ALL') =>
    debriefs.filter((d) => {
      if (d.status === 'DRAFT') return false;
      if (
        settings.activeRole === 'INSTRUCTOR' &&
        onlyMyQueue &&
        d.instructorId !== activeInstructor?.id
      ) {
        return false;
      }
      return status === 'ALL' ? true : d.status === status;
    }).length;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Instructor Review Portal
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Review student reflections, record official instructor observations, recommend study topics, and approve or return debriefs.
          </p>
        </div>

        {settings.activeRole === 'INSTRUCTOR' && (
          <div className="inline-flex rounded-lg border border-slate-300 bg-white p-1 text-xs font-medium self-start">
            <button
              type="button"
              onClick={() => setOnlyMyQueue(true)}
              className={`px-3 py-1.5 rounded-md cursor-pointer ${
                onlyMyQueue
                  ? 'bg-aviation-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Assigned to {activeInstructor?.name.split(' ').slice(-1)[0]}
            </button>
            <button
              type="button"
              onClick={() => setOnlyMyQueue(false)}
              className={`px-3 py-1.5 rounded-md cursor-pointer ${
                !onlyMyQueue
                  ? 'bg-aviation-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Instructors
            </button>
          </div>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: 'PENDING_REVIEW', label: 'Pending Review' },
            { key: 'RETURNED_FOR_CHANGES', label: 'Returned for Changes' },
            { key: 'APPROVED', label: 'Approved' },
            { key: 'ALL', label: 'All Submitted' },
          ] as { key: QueueFilter; label: string }[]
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => {
              setFilter(tab.key);
              setSelectedDebriefId(null);
            }}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
              filter === tab.key
                ? 'bg-aviation-900 text-white border-aviation-900'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <span>{tab.label}</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[11px] ${
                filter === tab.key
                  ? 'bg-sky-500 text-slate-950'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              {countsByStatus(tab.key)}
            </span>
          </button>
        ))}
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Queue List (4 cols) */}
        <Card className="xl:col-span-4 p-4 space-y-2.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1">
            Review Queue ({reviewableDebriefs.length})
          </h2>

          {reviewableDebriefs.length === 0 ? (
            <EmptyState
              icon={<Clock className="w-6 h-6" />}
              title="No matching debriefs"
              description="Switch tabs above or view All Instructors to inspect other records."
            />
          ) : (
            <div className="space-y-2 max-h-[680px] overflow-y-auto pr-1">
              {reviewableDebriefs.map((deb) => {
                const stu = students.find((s) => s.id === deb.studentId);
                const inst = instructors.find((i) => i.id === deb.instructorId);
                const isSelected = selectedDebrief?.id === deb.id;
                return (
                  <button
                    key={deb.id}
                    type="button"
                    onClick={() => setSelectedDebriefId(deb.id)}
                    className={`w-full p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'border-sky-500 bg-sky-50/70 ring-1 ring-sky-500'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900 line-clamp-1">
                        {deb.exercise}
                      </p>
                      <StatusBadge status={deb.status} />
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      <strong>{stu?.name ?? deb.studentId}</strong> ·{' '}
                      {formatDisplayDate(deb.flightDate)}
                    </p>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <CategoryBadge category={deb.mainCategory} />
                      <span className="text-[11px] text-slate-500 truncate">
                        {inst?.name}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </Card>

        {/* Active Review Panel (8 cols) */}
        <div className="xl:col-span-8 space-y-6">
          {!selectedDebrief ? (
            <EmptyState
              icon={<ClipboardCheck className="w-6 h-6" />}
              title="Select a debrief to review"
              description="Choose a student flight debrief from the queue to inspect the transcript, structured reflection, and add instructor feedback."
            />
          ) : (
            <>
              {/* Instructor Decision & Feedback Box (Instructor Role Only) */}
              {settings.activeRole === 'ADMIN' ? (
                <Card className="p-5 border-sky-200 bg-sky-50/50">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <ShieldCheck className="w-5 h-5 text-sky-700 shrink-0 mt-0.5" />
                      <div>
                        <h2 className="text-sm font-bold text-slate-900">
                          Admin Inspection Mode (Read-Only)
                        </h2>
                        <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                          Official debrief approvals and returns must be performed by a Flight Instructor. Switch to Instructor role to submit observations or sign off this record.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRole('INSTRUCTOR')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-aviation-900 text-white hover:bg-aviation-800 cursor-pointer shrink-0 self-start sm:self-auto"
                    >
                      <UserCheck className="w-3.5 h-3.5 text-sky-400" />
                      Switch to Instructor Role
                    </button>
                  </div>
                </Card>
              ) : (
                <Card className="p-5 sm:p-6 border-2 border-aviation-800/20">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-100">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                      <UserCheck className="w-4 h-4 text-sky-600" />
                      Official Instructor Review &amp; Sign-Off
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Instructor observations are strictly distinguished from student notes and system suggestions.
                    </p>
                  </div>
                  {selectedDebrief.instructorReview?.approvedAt && (
                    <span className="text-xs font-medium text-emerald-700">
                      Approved {formatDisplayDateTime(selectedDebrief.instructorReview.approvedAt)}
                    </span>
                  )}
                </div>

                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="inst-observations"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Instructor Observations
                    </label>
                    <textarea
                      id="inst-observations"
                      rows={3}
                      value={observations}
                      onChange={(e) => setObservations(e.target.value)}
                      placeholder="Record your instructional observations on cockpit workload, technique, decision-making, and flight progression..."
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="inst-corrections"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Misunderstandings Corrected / Clarifications
                      </label>
                      <textarea
                        id="inst-corrections"
                        rows={2}
                        value={corrections}
                        onChange={(e) => setCorrections(e.target.value)}
                        placeholder="Clarify any conceptual gaps or procedure misunderstandings..."
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="inst-revision-notes"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Additional Revision Recommendations
                      </label>
                      <textarea
                        id="inst-revision-notes"
                        rows={2}
                        value={additionalNotes}
                        onChange={(e) => setAdditionalNotes(e.target.value)}
                        placeholder="Guidance on what to study or chair-fly before the next sortie..."
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>
                  </div>

                  {/* Recommended Study Topics Multi-Select */}
                  <div>
                    <p className="block text-xs font-semibold text-slate-700 mb-2">
                      Recommended Revision Modules ({selectedTopics.length} selected)
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-40 overflow-y-auto p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                      {STUDY_TOPICS.map((topic) => {
                        const checked = selectedTopics.includes(topic.id);
                        return (
                          <label
                            key={topic.id}
                            className={`flex items-start gap-2 p-1.5 rounded cursor-pointer text-xs ${
                              checked ? 'bg-sky-100/70 text-slate-900 font-medium' : 'text-slate-700 hover:bg-white'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleTopicSelection(topic.id)}
                              className="mt-0.5 rounded border-slate-300"
                            />
                            <span>
                              {topic.title}{' '}
                              <span className="text-[11px] text-slate-500">
                                ({topic.category})
                              </span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  {/* Return Comment Box */}
                  <div className="pt-2 border-t border-slate-100">
                    <label
                      htmlFor="inst-return-comment"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Requested Student Changes Comment{' '}
                      <span className="text-rose-600 font-normal">
                        (Required if returning debrief for changes)
                      </span>
                    </label>
                    <textarea
                      id="inst-return-comment"
                      rows={2}
                      value={returnComment}
                      onChange={(e) => {
                        setReturnComment(e.target.value);
                        setFormError(null);
                      }}
                      placeholder="Specify which details the student should clarify or expand before approval..."
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500"
                    />
                  </div>

                  {formError && (
                    <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800">
                      {formError}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => navigateTo('dashboard')}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Back to Overview
                    </button>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={handleReturnForChanges}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-rose-50 text-rose-800 border border-rose-300 hover:bg-rose-100 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Return for Changes
                      </button>
                      <button
                        type="button"
                        onClick={handleApprove}
                        className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Approve Debrief
                      </button>
                    </div>
                  </div>
                </div>
              </Card>
              )}

              {/* Complete Structured Report & Transcript below for reference */}
              <DebriefReportViewer debrief={selectedDebrief} viewAs="INSTRUCTOR" />
            </>
          )}
        </div>
      </div>
    </div>
  );
};
