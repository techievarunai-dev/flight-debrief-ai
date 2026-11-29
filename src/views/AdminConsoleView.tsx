import React from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  Eye,
  GraduationCap,
  RotateCcw,
  Users,
} from 'lucide-react';
import {
  Card,
  CategoryBadge,
  EmptyState,
  StatCard,
  StatusBadge,
  formatDisplayDate,
} from '../components/ui';
import { useApp } from '../context/AppContext';

export const AdminConsoleView: React.FC = () => {
  const {
    students,
    instructors,
    debriefs,
    assignInstructorToStudent,
    navigateTo,
    setActiveStudentId,
    setActiveInstructorId,
    setRole,
  } = useApp();

  const submittedDebriefs = debriefs.filter((d) => d.status !== 'DRAFT');
  const pendingCount = debriefs.filter((d) => d.status === 'PENDING_REVIEW').length;
  const returnedCount = debriefs.filter((d) => d.status === 'RETURNED_FOR_CHANGES').length;
  const approvedCount = debriefs.filter((d) => d.status === 'APPROVED').length;

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header Banner */}
      <div className="rounded-2xl bg-aviation-900 text-white p-6 aviation-grid-subtle border border-aviation-800">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-500/20 text-sky-300 border border-sky-400/30 mb-2">
              Prototype Admin Simulation · Sample Training Academy
            </span>
            <h1 className="text-2xl font-bold tracking-tight">
              Flying School Administration Overview
            </h1>
            <p className="text-sm text-slate-300 mt-1 max-w-2xl">
              Manage student-to-instructor assignments and monitor submitted debriefs and pending instructor reviews across the sample training roster.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigateTo('instructor-review')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-sky-500 text-slate-950 hover:bg-sky-400 cursor-pointer self-start md:self-auto"
          >
            <ClipboardList className="w-4 h-4" />
            View Review Queue ({pendingCount})
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Sample Students"
          value={students.length}
          subtitle="Active demo pilot profiles"
          icon={<GraduationCap className="w-5 h-5" />}
          accent="navy"
        />
        <StatCard
          label="Submitted Debriefs"
          value={submittedDebriefs.length}
          subtitle={`${debriefs.length} total incl. drafts`}
          icon={<ClipboardList className="w-5 h-5" />}
          accent="sky"
        />
        <StatCard
          label="Pending Review"
          value={pendingCount}
          subtitle={`${returnedCount} returned for changes`}
          icon={<Clock className="w-5 h-5" />}
          accent="amber"
          onClick={() => navigateTo('instructor-review')}
        />
        <StatCard
          label="Instructor Approved"
          value={approvedCount}
          subtitle="Finalized training reflections"
          icon={<CheckCircle2 className="w-5 h-5" />}
          accent="emerald"
        />
      </div>

      {/* Student Roster & Assignment */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-sky-600" />
              Sample Student Roster & Instructor Assignment
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Changing an assigned instructor updates the student&apos;s default reviewing instructor for new debriefs.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pr-4">Student Pilot</th>
                <th className="py-2.5 px-3">Training Phase</th>
                <th className="py-2.5 px-3">Assigned Instructor</th>
                <th className="py-2.5 px-3 text-center">Submitted</th>
                <th className="py-2.5 px-3 text-center">Pending</th>
                <th className="py-2.5 pl-3 text-right">Quick Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {students.map((stu) => {
                const stuDebriefs = debriefs.filter((d) => d.studentId === stu.id);
                const stuSubmitted = stuDebriefs.filter((d) => d.status !== 'DRAFT').length;
                const stuPending = stuDebriefs.filter(
                  (d) => d.status === 'PENDING_REVIEW'
                ).length;

                return (
                  <tr key={stu.id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-aviation-900 text-sky-300 text-xs font-bold flex items-center justify-center shrink-0">
                          {stu.avatarInitials}
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900">{stu.name}</div>
                          <div className="text-xs text-slate-500 font-mono">
                            {stu.callsignId} · {stu.totalLoggedSorties} sorties
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-700">
                      {stu.trainingStage}
                    </td>
                    <td className="py-3 px-3">
                      <select
                        aria-label={`Assign instructor for ${stu.name}`}
                        value={stu.assignedInstructorId}
                        onChange={(e) =>
                          void assignInstructorToStudent(stu.id, e.target.value)
                        }
                        className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      >
                        {instructors.map((inst) => (
                          <option key={inst.id} value={inst.id}>
                            {inst.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-3 text-center font-semibold text-slate-800">
                      {stuSubmitted}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-xs font-semibold ${
                          stuPending > 0
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {stuPending}
                      </span>
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveStudentId(stu.id);
                          setRole('STUDENT');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-sky-700 bg-sky-50 hover:bg-sky-100 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Open as Student
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Instructor Roster */}
      <Card className="p-5 sm:p-6">
        <h2 className="text-base font-bold text-slate-900 mb-4">
          Sample Instructor Workload & Pending Queue
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {instructors.map((inst) => {
            const assignedCount = students.filter(
              (s) => s.assignedInstructorId === inst.id
            ).length;
            const instPending = debriefs.filter(
              (d) => d.instructorId === inst.id && d.status === 'PENDING_REVIEW'
            ).length;
            const instApproved = debriefs.filter(
              (d) => d.instructorId === inst.id && d.status === 'APPROVED'
            ).length;
            const instReturned = debriefs.filter(
              (d) => d.instructorId === inst.id && d.status === 'RETURNED_FOR_CHANGES'
            ).length;

            return (
              <div
                key={inst.id}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full bg-slate-800 text-white text-xs font-bold flex items-center justify-center">
                      {inst.avatarInitials}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900">{inst.name}</p>
                      <p className="text-xs text-slate-500">{inst.designation}</p>
                    </div>
                  </div>
                  <p className="mt-2.5 text-xs text-slate-600">{inst.specialty}</p>
                </div>

                <div className="pt-3 border-t border-slate-200 space-y-2">
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="p-1.5 rounded bg-white border border-slate-200">
                      <div className="font-bold text-slate-900">{assignedCount}</div>
                      <div className="text-[11px] text-slate-500">Students</div>
                    </div>
                    <div className="p-1.5 rounded bg-amber-50 border border-amber-200">
                      <div className="font-bold text-amber-900">{instPending}</div>
                      <div className="text-[11px] text-amber-700">Pending</div>
                    </div>
                    <div className="p-1.5 rounded bg-emerald-50 border border-emerald-200">
                      <div className="font-bold text-emerald-900">{instApproved}</div>
                      <div className="text-[11px] text-emerald-700">Approved</div>
                    </div>
                  </div>

                  {instReturned > 0 && (
                    <p className="text-[11px] text-rose-700 flex items-center gap-1">
                      <RotateCcw className="w-3 h-3" /> {instReturned} returned awaiting student edit
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setActiveInstructorId(inst.id);
                      setRole('INSTRUCTOR');
                    }}
                    className="w-full py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-800 hover:bg-slate-100 cursor-pointer"
                  >
                    Open Queue as {inst.name.split(' ')[1] ?? inst.name}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* School-wide Submitted Debrief Overview */}
      <Card className="p-5 sm:p-6">
        <h2 className="text-base font-bold text-slate-900 mb-4">
          Recent Submitted Debriefs Across Sample Academy
        </h2>
        {submittedDebriefs.length === 0 ? (
          <EmptyState
            icon={<ClipboardList className="w-6 h-6" />}
            title="No submitted debriefs yet"
            description="Once students submit debrief reflections, school-wide status and pending review counts appear here."
          />
        ) : (
          <div className="space-y-2.5">
            {submittedDebriefs.slice(0, 8).map((deb) => {
              const stu = students.find((s) => s.id === deb.studentId);
              const inst = instructors.find((i) => i.id === deb.instructorId);
              return (
                <button
                  key={deb.id}
                  type="button"
                  onClick={() => navigateTo('instructor-review', { debriefId: deb.id })}
                  className="w-full p-3.5 rounded-xl border border-slate-200 hover:border-sky-300 hover:bg-sky-50/30 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 truncate">
                        {deb.exercise}
                      </span>
                      <StatusBadge status={deb.status} />
                      <CategoryBadge category={deb.mainCategory} />
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      Student: <strong>{stu?.name}</strong> · Instructor:{' '}
                      <strong>{inst?.name}</strong> · Flight Date:{' '}
                      {formatDisplayDate(deb.flightDate)}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-sky-700 shrink-0">
                    Inspect →
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
};
