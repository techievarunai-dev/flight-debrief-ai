import React, { useState } from 'react';
import {
  BookOpen,
  ClipboardCheck,
  Compass,
  History,
  LayoutDashboard,
  Menu,
  Mic,
  Plane,
  Settings,
  TrendingUp,
  User,
  X,
} from 'lucide-react';
import { ToastContainer } from './components/ui';
import { AppProvider, useApp } from './context/AppContext';
import { SAFETY_DISCLAIMER } from './data/seedData';
import { NavSection, UserRole } from './types';
import { DashboardView } from './views/DashboardView';
import { FlightHistoryView } from './views/FlightHistoryView';
import { InstructorReviewView } from './views/InstructorReviewView';
import { LearningProgressView } from './views/LearningProgressView';
import { NewDebriefView } from './views/NewDebriefView';
import { NextFlightPrepView } from './views/NextFlightPrepView';
import { SettingsView } from './views/SettingsView';
import { StudyResourcesView } from './views/StudyResourcesView';

const MAIN_NAV_ITEMS: {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'new-debrief', label: 'New Debrief', icon: Mic },
  { id: 'history', label: 'Flight History', icon: History },
  { id: 'progress', label: 'Learning Progress', icon: TrendingUp },
  { id: 'resources', label: 'Study Resources', icon: BookOpen },
  { id: 'instructor-review', label: 'Instructor Review', icon: ClipboardCheck },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const AppShell: React.FC = () => {
  const {
    loading,
    backendStatus,
    settings,
    students,
    instructors,
    activeStudent,
    activeInstructor,
    activeStudentDebriefs,
    pendingCountAll,
    pendingCountForActiveInstructor,
    activeSection,
    navigateTo,
    setRole,
    setActiveStudentId,
    setActiveInstructorId,
    toasts,
    dismissToast,
  } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNav = (id: NavSection) => {
    navigateTo(id);
    setMobileMenuOpen(false);
  };

  const pendingBadge =
    settings.activeRole === 'INSTRUCTOR'
      ? pendingCountForActiveInstructor
      : settings.activeRole === 'ADMIN'
        ? pendingCountAll
        : activeStudentDebriefs.filter((d) => d.status === 'PENDING_REVIEW').length;

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-aviation-900 text-sky-400 flex items-center justify-center mx-auto animate-pulse">
            <Plane className="w-6 h-6" />
          </div>
          <p className="text-sm font-semibold text-slate-800">
            Loading Flight Debrief AI...
          </p>
          <p className="text-xs text-slate-500">
            Initializing local IndexedDB training records
          </p>
        </div>
      </div>
    );
  }

  const renderSection = () => {
    switch (activeSection) {
      case 'dashboard':
        return <DashboardView />;
      case 'new-debrief':
        return <NewDebriefView />;
      case 'history':
        return <FlightHistoryView />;
      case 'progress':
        return <LearningProgressView />;
      case 'resources':
        return <StudyResourcesView />;
      case 'next-flight-prep':
        return <NextFlightPrepView />;
      case 'instructor-review':
        return <InstructorReviewView />;
      case 'settings':
        return <SettingsView />;
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-aviation-900 text-slate-100">
      {/* Brand */}
      <div className="px-5 py-5 border-b border-aviation-800 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => handleNav('dashboard')}
          className="flex items-center gap-3 text-left cursor-pointer"
        >
          <div className="w-9 h-9 rounded-xl bg-sky-500 text-slate-950 flex items-center justify-center shrink-0">
            <Plane className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-white">
              Flight Debrief AI
            </div>
            <div className="text-[11px] text-sky-300/90 leading-tight">
              Better next flights
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-aviation-800 cursor-pointer"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Main 7 Navigation Items */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main navigation">
        <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Navigation
        </div>
        {MAIN_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                isActive
                  ? 'bg-sky-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:bg-aviation-800 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </span>
              {item.id === 'instructor-review' && pendingBadge > 0 && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                    isActive
                      ? 'bg-aviation-900 text-sky-300'
                      : 'bg-amber-400 text-slate-950'
                  }`}
                >
                  {pendingBadge}
                </span>
              )}
            </button>
          );
        })}

        {/* Dedicated Next-Flight Prep Quick Link */}
        <div className="pt-4 mt-4 border-t border-aviation-800">
          <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Pre-Flight Study
          </div>
          <button
            type="button"
            onClick={() => handleNav('next-flight-prep')}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
              activeSection === 'next-flight-prep'
                ? 'bg-sky-500 text-slate-950 font-semibold'
                : 'text-slate-300 hover:bg-aviation-800 hover:text-white'
            }`}
          >
            <Compass className="w-4 h-4 shrink-0" />
            <span>Next-Flight Prep</span>
          </button>
        </div>
      </nav>

      {/* Active Profile Card at Bottom */}
      <div className="p-4 border-t border-aviation-800 bg-aviation-950/50">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-aviation-700 text-sky-300 text-xs font-bold flex items-center justify-center shrink-0">
            {settings.activeRole === 'INSTRUCTOR'
              ? activeInstructor?.avatarInitials
              : settings.activeRole === 'ADMIN'
                ? 'AD'
                : activeStudent?.avatarInitials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-white truncate">
              {settings.activeRole === 'INSTRUCTOR'
                ? activeInstructor?.name
                : settings.activeRole === 'ADMIN'
                  ? 'Academy Coordinator (Demo)'
                  : activeStudent?.name}
            </p>
            <p className="text-[11px] text-slate-400 truncate">
              {settings.activeRole === 'INSTRUCTOR'
                ? 'Flight Instructor Role'
                : settings.activeRole === 'ADMIN'
                  ? 'Flying School Admin Role'
                  : `${activeStudent?.callsignId} · Student Pilot`}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10 shadow-2xl">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header Bar with Prototype Role Switcher */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 py-3 no-print">
          <div className="flex flex-wrap items-center justify-between gap-3 max-w-7xl mx-auto">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Open navigation menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-2 lg:hidden">
                <span className="w-7 h-7 rounded-lg bg-aviation-900 text-sky-400 flex items-center justify-center">
                  <Plane className="w-4 h-4" />
                </span>
                <span className="text-sm font-bold text-slate-900">
                  Flight Debrief AI
                </span>
              </div>
              <div className="hidden lg:block">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Inclusive Education Prototype · Local Rule Engine
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 ml-auto">
              {/* Active Profile Switcher */}
              {settings.activeRole === 'STUDENT' && (
                <div className="flex items-center gap-1.5 bg-slate-100 border border-slate-200 rounded-lg px-2.5 py-1.5">
                  <User className="w-3.5 h-3.5 text-slate-500" />
                  <select
                    aria-label="Select sample student profile"
                    value={settings.activeStudentId}
                    onChange={(e) => setActiveStudentId(e.target.value)}
                    className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer"
                  >
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.callsignId})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {settings.activeRole === 'INSTRUCTOR' && (
                <div className="flex items-center gap-1.5 bg-slate-100 border border-slate-200 rounded-lg px-2.5 py-1.5">
                  <User className="w-3.5 h-3.5 text-slate-500" />
                  <select
                    aria-label="Select sample instructor profile"
                    value={settings.activeInstructorId}
                    onChange={(e) => setActiveInstructorId(e.target.value)}
                    className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer"
                  >
                    {instructors.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Role Switcher */}
              <div
                className="inline-flex items-center rounded-lg bg-slate-100 p-0.5 border border-slate-200"
                role="group"
                aria-label="Prototype Role Switcher"
              >
                {(
                  [
                    { role: 'STUDENT', label: 'Student' },
                    { role: 'INSTRUCTOR', label: 'Instructor' },
                    { role: 'ADMIN', label: 'Flying School Admin' },
                  ] as { role: UserRole; label: string }[]
                ).map((item) => (
                  <button
                    key={item.role}
                    type="button"
                    onClick={() => setRole(item.role)}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      settings.activeRole === item.role
                        ? 'bg-aviation-900 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </header>

        {/* Active View Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8">{renderSection()}</main>

        {/* Persistent Educational Scope Footer */}
        <footer className="border-t border-slate-200 bg-white px-4 sm:px-6 py-4 text-xs text-slate-500 no-print">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <p className="leading-relaxed max-w-4xl">
              <strong className="text-slate-700">Flight Debrief AI</strong> — Turn every flight into a better next flight. {SAFETY_DISCLAIMER}
            </p>
            <span className="text-[11px] text-slate-400 shrink-0">
              {backendStatus.connected
                ? backendStatus.mode === 'supabase'
                  ? 'Shared Supabase DB'
                  : 'Local Shared API'
                : 'Browser IndexedDB Fallback'}{' '}
              · {backendStatus.aiConfigured ? `AI: ${backendStatus.aiModel}` : 'Rule Fallback'} · Prototype Role Simulation
            </span>
          </div>
        </footer>
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};

export function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}

export default App;
