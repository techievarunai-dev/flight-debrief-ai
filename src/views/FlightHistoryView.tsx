import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  FileText,
  Mic,
  Search,
  Trash2,
} from 'lucide-react';
import { DebriefReportViewer } from '../components/DebriefReportViewer';
import {
  Card,
  CategoryBadge,
  ConfirmModal,
  EmptyState,
  StatusBadge,
  formatDisplayDate,
} from '../components/ui';
import { useApp } from '../context/AppContext';
import { DebriefStatus } from '../types';

type HistoryFilter = 'ALL' | 'PENDING_REVIEW' | 'APPROVED' | 'RETURNED_FOR_CHANGES' | 'DRAFT';

export const FlightHistoryView: React.FC = () => {
  const {
    settings,
    activeStudentDebriefs,
    debriefs,
    instructors,
    students,
    selectedDebriefId,
    setSelectedDebriefId,
    deleteDebriefRecord,
    navigateTo,
    pushToast,
  } = useApp();

  const [filter, setFilter] = useState<HistoryFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const visibleBaseDebriefs = useMemo(() => {
    // Student sees their own debriefs; Instructor/Admin sees all academy debriefs
    return settings.activeRole === 'STUDENT' ? activeStudentDebriefs : debriefs;
  }, [activeStudentDebriefs, debriefs, settings.activeRole]);

  const filteredDebriefs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleBaseDebriefs.filter((d) => {
      if (filter !== 'ALL' && d.status !== filter) return false;
      if (!q) return true;
      const instName =
        instructors.find((i) => i.id === d.instructorId)?.name.toLowerCase() ?? '';
      const stuName =
        students.find((s) => s.id === d.studentId)?.name.toLowerCase() ?? '';
      const haystack = [
        d.exercise,
        d.aircraftType,
        d.aircraftRegistration ?? '',
        d.mainCategory,
        d.flightDate,
        d.report.studentReflectionSummary,
        instName,
        stuName,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [filter, instructors, searchQuery, students, visibleBaseDebriefs]);

  const selectedDebrief = useMemo(
    () =>
      selectedDebriefId
        ? visibleBaseDebriefs.find((d) => d.id === selectedDebriefId) ?? null
        : null,
    [selectedDebriefId, visibleBaseDebriefs]
  );

  const countFor = (status: HistoryFilter) =>
    status === 'ALL'
      ? visibleBaseDebriefs.length
      : visibleBaseDebriefs.filter((d) => d.status === status).length;

  const handleConfirmDelete = async () => {
    if (!deleteTargetId) return;
    await deleteDebriefRecord(deleteTargetId);
    setDeleteTargetId(null);
    pushToast({
      type: 'info',
      title: 'Debrief deleted',
      description: 'Record removed from local storage.',
    });
  };

  if (selectedDebrief) {
    return (
      <div className="space-y-4 max-w-6xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 no-print">
          <button
            type="button"
            onClick={() => setSelectedDebriefId(null)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Flight History
          </button>

          {selectedDebrief.status === 'DRAFT' && (
            <button
              type="button"
              onClick={() => setDeleteTargetId(selectedDebrief.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete Draft
            </button>
          )}
        </div>

        <DebriefReportViewer
          debrief={selectedDebrief}
          viewAs={settings.activeRole}
        />

        <ConfirmModal
          open={deleteTargetId !== null}
          title="Delete Draft Debrief?"
          description="This permanently removes the draft flight debrief from your local IndexedDB storage."
          confirmLabel="Delete Draft"
          tone="danger"
          onConfirm={handleConfirmDelete}
          onCancel={() => setDeleteTargetId(null)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Flight Debrief History
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Search, filter, and revisit complete flight debrief records, transcripts, and instructor reviews.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigateTo('new-debrief')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-aviation-900 text-white hover:bg-aviation-800 cursor-pointer self-start"
        >
          <Mic className="w-4 h-4 text-sky-400" />
          New Flight Debrief
        </button>
      </div>

      {/* Search & Filter Bar */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { key: 'ALL', label: 'All' },
                { key: 'PENDING_REVIEW', label: 'Pending' },
                { key: 'APPROVED', label: 'Approved' },
                { key: 'RETURNED_FOR_CHANGES', label: 'Returned' },
                { key: 'DRAFT', label: 'Drafts' },
              ] as { key: HistoryFilter; label: string }[]
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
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
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {countFor(tab.key)}
                </span>
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search exercise, instructor, topic..."
              aria-label="Search flight debrief history"
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
        </div>
      </Card>

      {/* Records List */}
      {visibleBaseDebriefs.length === 0 ? (
        <EmptyState
          icon={<FileText className="w-6 h-6" />}
          title="No flight debriefs saved yet"
          description="Record your first post-flight reflection via voice or text to start building your training logbook."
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
      ) : filteredDebriefs.length === 0 ? (
        <EmptyState
          icon={<Search className="w-6 h-6" />}
          title="No matching debriefs found"
          description="Try clearing your search term or switching status filter tabs."
          action={
            <button
              type="button"
              onClick={() => {
                setFilter('ALL');
                setSearchQuery('');
              }}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Reset Filters
            </button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Flight Date</th>
                  <th className="py-3 px-4">Exercise</th>
                  {settings.activeRole !== 'STUDENT' && (
                    <th className="py-3 px-4">Student</th>
                  )}
                  <th className="py-3 px-4">Instructor</th>
                  <th className="py-3 px-4">Main Category</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Review Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDebriefs.map((deb) => {
                  const inst = instructors.find((i) => i.id === deb.instructorId);
                  const stu = students.find((s) => s.id === deb.studentId);
                  const reviewDate =
                    deb.instructorReview?.approvedAt ??
                    deb.instructorReview?.reviewedAt;

                  return (
                    <tr
                      key={deb.id}
                      onClick={() => setSelectedDebriefId(deb.id)}
                      className="hover:bg-sky-50/40 cursor-pointer transition-colors"
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap font-medium text-slate-900">
                        {formatDisplayDate(deb.flightDate)}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">
                          {deb.exercise}
                        </div>
                        {(deb.aircraftType || deb.aircraftRegistration) && (
                          <div className="text-xs text-slate-500">
                            {[deb.aircraftType, deb.aircraftRegistration]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                        )}
                      </td>
                      {settings.activeRole !== 'STUDENT' && (
                        <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                          {stu?.name ?? deb.studentId}
                        </td>
                      )}
                      <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {inst?.name ?? deb.instructorId}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <CategoryBadge category={deb.mainCategory} />
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <StatusBadge status={deb.status as DebriefStatus} />
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {reviewDate
                          ? formatDisplayDate(reviewDate)
                          : deb.status === 'PENDING_REVIEW'
                            ? 'Pending'
                            : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
};
