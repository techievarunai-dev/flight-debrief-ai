import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  buildRuleBasedRecommendations,
  computeApprovedFingerprint,
} from '../engine/fallbackRecommendations';
import { apiClient } from '../services/apiClient';
import {
  clearAllDebriefsInDB,
  importSnapshotToDB,
  initializeAndLoadDatabase,
  persistDebrief,
  persistSettings,
  persistStudent,
  persistStudyProgress,
  removeDebrief,
  resetDemoDataInDB,
  validateImportedSnapshot,
} from '../storage/db';
import {
  AIRecommendationResult,
  AppDatabaseSnapshot,
  AppSettings,
  FlightDebrief,
  InstructorProfile,
  LearningCategory,
  NavSection,
  PrepChecklistItem,
  StudentProfile,
  StudentStudyProgress,
  UserRole,
} from '../types';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}

export interface BackendConnectionStatus {
  checked: boolean;
  connected: boolean;
  mode: 'supabase' | 'local-file' | 'indexeddb-fallback';
  aiConfigured: boolean;
  aiProvider: string;
  aiModel: string;
  error?: string;
}

interface AppContextValue {
  loading: boolean;
  backendStatus: BackendConnectionStatus;
  students: StudentProfile[];
  instructors: InstructorProfile[];
  debriefs: FlightDebrief[];
  studyProgress: Record<string, StudentStudyProgress>;
  aiRecommendations: Record<string, AIRecommendationResult>;
  activeStudentAiRecommendation: AIRecommendationResult;
  aiLoading: boolean;
  aiError: string | null;
  settings: AppSettings;
  activeStudent: StudentProfile;
  activeInstructor: InstructorProfile;
  activeStudentDebriefs: FlightDebrief[];
  activeStudentProgress: StudentStudyProgress;
  pendingCountAll: number;
  pendingCountForActiveInstructor: number;
  activeSection: NavSection;
  selectedDebriefId: string | null;
  selectedStudyTopicId: string | null;
  toasts: ToastMessage[];
  navigateTo: (
    section: NavSection,
    options?: { debriefId?: string | null; studyTopicId?: string | null }
  ) => void;
  setSelectedDebriefId: (id: string | null) => void;
  setSelectedStudyTopicId: (id: string | null) => void;
  setRole: (role: UserRole) => void;
  setActiveStudentId: (studentId: string) => void;
  setActiveInstructorId: (instructorId: string) => void;
  updateSettings: (partial: Partial<AppSettings>) => Promise<void>;
  saveDebriefRecord: (debrief: FlightDebrief) => Promise<void>;
  deleteDebriefRecord: (id: string) => Promise<void>;
  assignInstructorToStudent: (studentId: string, instructorId: string) => Promise<void>;
  toggleReviewedTopic: (topicId: string) => Promise<void>;
  toggleSavedTopic: (topicId: string) => Promise<void>;
  toggleChecklistItem: (itemId: string) => Promise<void>;
  addChecklistItem: (text: string, category?: LearningCategory) => Promise<void>;
  removeChecklistItem: (itemId: string) => Promise<void>;
  generateAiRecommendations: (options?: {
    force?: boolean;
    focusQuestion?: string;
  }) => Promise<AIRecommendationResult | null>;
  refreshSharedState: () => Promise<void>;
  resetDemoData: () => Promise<void>;
  clearAllDebriefs: () => Promise<void>;
  exportJsonData: () => void;
  importJsonData: (rawJson: string) => Promise<{ ok: boolean; error?: string }>;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function sortDebriefsDesc(list: FlightDebrief[]): FlightDebrief[] {
  return [...list].sort((a, b) => {
    const d = b.flightDate.localeCompare(a.flightDate);
    if (d !== 0) return d;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const [backendStatus, setBackendStatus] = useState<BackendConnectionStatus>({
    checked: false,
    connected: false,
    mode: 'indexeddb-fallback',
    aiConfigured: false,
    aiProvider: 'local-rule-engine',
    aiModel: 'rule-engine-v1',
  });
  const [students, setStudents] = useState<StudentProfile[]>([]);
  const [instructors, setInstructors] = useState<InstructorProfile[]>([]);
  const [debriefs, setDebriefs] = useState<FlightDebrief[]>([]);
  const [studyProgress, setStudyProgress] = useState<Record<string, StudentStudyProgress>>({});
  const [aiRecommendations, setAiRecommendations] = useState<
    Record<string, AIRecommendationResult>
  >({});
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [settings, setSettings] = useState<AppSettings>({
    activeRole: 'STUDENT',
    activeStudentId: 'stu-1',
    activeInstructorId: 'inst-1',
    preferredLanguage: 'en-IN',
    autoSpeakAi: true,
    speechRate: 1.0,
  });

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [selectedDebriefId, setSelectedDebriefId] = useState<string | null>(null);
  const [selectedStudyTopicId, setSelectedStudyTopicId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const hydrateFromBackend = useCallback(
    async (localSettings: AppSettings) => {
      try {
        const [health, remoteState] = await Promise.all([
          apiClient.fetchHealth(),
          apiClient.fetchSharedState(),
        ]);

        if (!health.ok) {
          throw new Error(health.database.error || 'Shared database is currently unavailable.');
        }

        const sorted = sortDebriefsDesc(remoteState.debriefs);
        setStudents(remoteState.students);
        setInstructors(remoteState.instructors);
        setDebriefs(sorted);
        setStudyProgress(remoteState.studyProgress);
        setAiRecommendations(remoteState.aiRecommendations ?? {});
        setBackendStatus({
          checked: true,
          connected: true,
          mode: remoteState.mode,
          aiConfigured: health.ai.configured,
          aiProvider: health.ai.provider,
          aiModel: health.ai.model,
        });

        // Mirror shared snapshot into local IndexedDB cache for offline resilience
        await importSnapshotToDB({
          schemaVersion: 1,
          exportedAt: new Date().toISOString(),
          students: remoteState.students,
          instructors: remoteState.instructors,
          debriefs: sorted,
          studyProgress: remoteState.studyProgress,
          settings: localSettings,
        });
        return true;
      } catch (err) {
        setBackendStatus({
          checked: true,
          connected: false,
          mode: 'indexeddb-fallback',
          aiConfigured: false,
          aiProvider: 'local-rule-engine',
          aiModel: 'rule-engine-v1',
          error:
            err instanceof Error
              ? err.message
              : 'Shared backend API unreachable — using local IndexedDB fallback.',
        });
        return false;
      }
    },
    []
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const localSnap = await initializeAndLoadDatabase();
      if (cancelled) return;
      setStudents(localSnap.students);
      setInstructors(localSnap.instructors);
      setDebriefs(sortDebriefsDesc(localSnap.debriefs));
      setStudyProgress(localSnap.studyProgress);
      setSettings(localSnap.settings);
      settingsRef.current = localSnap.settings;

      await hydrateFromBackend(localSnap.settings);
      if (!cancelled) {
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hydrateFromBackend]);

  const navigateTo = useCallback(
    (
      section: NavSection,
      options?: { debriefId?: string | null; studyTopicId?: string | null }
    ) => {
      setActiveSection(section);
      if (options && 'debriefId' in options) {
        setSelectedDebriefId(options.debriefId ?? null);
      } else if (section !== 'history' && section !== 'instructor-review') {
        setSelectedDebriefId(null);
      }
      if (options && 'studyTopicId' in options) {
        setSelectedStudyTopicId(options.studyTopicId ?? null);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const settingsRef = React.useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const updateSettings = useCallback(async (partial: Partial<AppSettings>) => {
    const next = { ...settingsRef.current, ...partial };
    settingsRef.current = next;
    setSettings(next);
    await persistSettings(next);
  }, []);

  const setRole = useCallback(
    (role: UserRole) => {
      void updateSettings({ activeRole: role });
      if (role === 'INSTRUCTOR') {
        setActiveSection('instructor-review');
      } else {
        setActiveSection('dashboard');
      }
      setSelectedDebriefId(null);
      pushToast({
        type: 'info',
        title: `Switched to ${
          role === 'STUDENT'
            ? 'Student Pilot'
            : role === 'INSTRUCTOR'
              ? 'Flight Instructor'
              : 'Flying School Admin'
        } view`,
      });
    },
    [pushToast, updateSettings]
  );

  const setActiveStudentId = useCallback(
    (studentId: string) => {
      const student = students.find((s) => s.id === studentId);
      void updateSettings({
        activeStudentId: studentId,
        preferredLanguage: student?.preferredLanguage ?? settings.preferredLanguage,
      });
      setSelectedDebriefId(null);
      setAiError(null);
    },
    [settings.preferredLanguage, students, updateSettings]
  );

  const setActiveInstructorId = useCallback(
    (instructorId: string) => {
      void updateSettings({ activeInstructorId: instructorId });
      setSelectedDebriefId(null);
    },
    [updateSettings]
  );

  const refreshSharedState = useCallback(async () => {
    const ok = await hydrateFromBackend(settingsRef.current);
    if (!ok) {
      pushToast({
        type: 'info',
        title: 'Using local IndexedDB cache',
        description: 'Shared backend is unavailable; local records remain intact.',
      });
    }
  }, [hydrateFromBackend, pushToast]);

  const saveDebriefRecord = useCallback(
    async (debrief: FlightDebrief) => {
      await persistDebrief(debrief);
      setDebriefs((prev) => {
        const filtered = prev.filter((d) => d.id !== debrief.id);
        return sortDebriefsDesc([debrief, ...filtered]);
      });

      try {
        await apiClient.saveDebrief(debrief);
      } catch {
        if (backendStatus.connected) {
          pushToast({
            type: 'info',
            title: 'Saved locally (offline sync pending)',
            description: 'Shared database could not be reached; record was saved to browser storage.',
          });
        }
      }
    },
    [backendStatus.connected, pushToast]
  );

  const deleteDebriefRecord = useCallback(
    async (id: string) => {
      await removeDebrief(id);
      setDebriefs((prev) => prev.filter((d) => d.id !== id));
      setSelectedDebriefId((curr) => (curr === id ? null : curr));

      try {
        await apiClient.deleteDraftDebrief(id);
      } catch {
        if (backendStatus.connected) {
          pushToast({
            type: 'info',
            title: 'Removed locally',
            description: 'Shared database could not be reached to sync draft removal.',
          });
        }
      }
    },
    [backendStatus.connected, pushToast]
  );

  const assignInstructorToStudent = useCallback(
    async (studentId: string, instructorId: string) => {
      const target = students.find((s) => s.id === studentId);
      if (!target) return;
      const updated = { ...target, assignedInstructorId: instructorId };
      await persistStudent(updated);
      setStudents((prev) => prev.map((s) => (s.id === studentId ? updated : s)));

      try {
        await apiClient.reassignInstructor(studentId, instructorId);
      } catch {
        // Fallback already persisted locally
      }

      pushToast({
        type: 'success',
        title: 'Instructor assignment updated',
        description: `${target.name} is now assigned to ${
          instructors.find((i) => i.id === instructorId)?.name ?? 'selected instructor'
        }.`,
      });
    },
    [instructors, pushToast, students]
  );

  const activeStudent = useMemo(
    () => students.find((s) => s.id === settings.activeStudentId) ?? students[0],
    [settings.activeStudentId, students]
  );

  const activeInstructor = useMemo(
    () => instructors.find((i) => i.id === settings.activeInstructorId) ?? instructors[0],
    [instructors, settings.activeInstructorId]
  );

  const activeStudentDebriefs = useMemo(
    () => (activeStudent ? debriefs.filter((d) => d.studentId === activeStudent.id) : []),
    [activeStudent, debriefs]
  );

  const activeStudentProgress = useMemo<StudentStudyProgress>(() => {
    const sid = activeStudent?.id ?? 'stu-1';
    return (
      studyProgress[sid] ?? {
        studentId: sid,
        reviewedTopicIds: [],
        savedTopicIds: [],
        checklist: [],
      }
    );
  }, [activeStudent?.id, studyProgress]);

  const activeStudentAiRecommendation = useMemo<AIRecommendationResult>(() => {
    const sid = activeStudent?.id ?? 'stu-1';
    const cached = aiRecommendations[sid];
    if (cached) return cached;

    const approved = activeStudentDebriefs.filter((d) => d.status === 'APPROVED');
    return buildRuleBasedRecommendations({
      studentId: sid,
      approvedDebriefs: approved,
      reviewedTopicIds: activeStudentProgress.reviewedTopicIds,
      statusReason: backendStatus.connected
        ? 'Showing cached local rule preview — click "Generate AI Recommendations" to run the server AI analysis.'
        : 'Shared AI backend unavailable — showing local rule-based recommendations.',
    });
  }, [
    activeStudent?.id,
    activeStudentDebriefs,
    activeStudentProgress.reviewedTopicIds,
    aiRecommendations,
    backendStatus.connected,
  ]);

  const generateAiRecommendations = useCallback(
    async (options?: { force?: boolean; focusQuestion?: string }) => {
      const sid = activeStudent?.id;
      if (!sid) return null;

      setAiLoading(true);
      setAiError(null);

      try {
        const { recommendation } = await apiClient.generateRecommendation({
          studentId: sid,
          force: options?.force ?? true,
          focusQuestion: options?.focusQuestion,
        });
        setAiRecommendations((prev) => ({ ...prev, [sid]: recommendation }));
        const isLiveAi = recommendation.source !== 'fallback';
        pushToast({
          type: isLiveAi ? 'success' : 'info',
          title: isLiveAi
            ? 'AI recommendations generated'
            : 'Rule-based fallback generated',
          description: recommendation.guardrail_notice
            ? 'Educational safety guardrail triggered.'
            : isLiveAi
              ? `Analyzed ${recommendation.supporting_debrief_ids.length} approved debrief(s) with ${recommendation.provider} (${recommendation.model}).`
              : recommendation.status_reason,
        });
        return recommendation;
      } catch (err) {
        const approved = activeStudentDebriefs.filter((d) => d.status === 'APPROVED');
        const isTimeout = err instanceof Error && err.name === 'AbortError';
        const msg = isTimeout
          ? 'AI request timed out before the provider responded.'
          : err instanceof Error
            ? err.message
            : 'Unable to reach AI recommendation endpoint.';
        setAiError(msg);
        const fallback = buildRuleBasedRecommendations({
          studentId: sid,
          approvedDebriefs: approved,
          reviewedTopicIds: activeStudentProgress.reviewedTopicIds,
          fingerprint: computeApprovedFingerprint(approved),
          statusReason: `Backend AI request failed (${msg}); using local rule-based recommendations.`,
        });
        setAiRecommendations((prev) => ({ ...prev, [sid]: fallback }));
        return fallback;
      } finally {
        setAiLoading(false);
      }
    },
    [
      activeStudent?.id,
      activeStudentDebriefs,
      activeStudentProgress.reviewedTopicIds,
      pushToast,
    ]
  );

  const updateProgress = useCallback(
    async (updater: (curr: StudentStudyProgress) => StudentStudyProgress) => {
      const sid = activeStudent?.id;
      if (!sid) return;
      const current: StudentStudyProgress = studyProgress[sid] ?? {
        studentId: sid,
        reviewedTopicIds: [],
        savedTopicIds: [],
        checklist: [],
      };
      const updated = updater(current);
      await persistStudyProgress(updated);
      setStudyProgress((prev) => ({ ...prev, [sid]: updated }));
      try {
        await apiClient.saveStudyProgress(updated);
      } catch {
        // Offline local persistence preserved
      }
    },
    [activeStudent?.id, studyProgress]
  );

  const toggleReviewedTopic = useCallback(
    async (topicId: string) => {
      await updateProgress((curr) => {
        const exists = curr.reviewedTopicIds.includes(topicId);
        return {
          ...curr,
          reviewedTopicIds: exists
            ? curr.reviewedTopicIds.filter((id) => id !== topicId)
            : [...curr.reviewedTopicIds, topicId],
        };
      });
    },
    [updateProgress]
  );

  const toggleSavedTopic = useCallback(
    async (topicId: string) => {
      await updateProgress((curr) => {
        const exists = curr.savedTopicIds.includes(topicId);
        return {
          ...curr,
          savedTopicIds: exists
            ? curr.savedTopicIds.filter((id) => id !== topicId)
            : [...curr.savedTopicIds, topicId],
        };
      });
    },
    [updateProgress]
  );

  const toggleChecklistItem = useCallback(
    async (itemId: string) => {
      await updateProgress((curr) => ({
        ...curr,
        checklist: curr.checklist.map((item) =>
          item.id === itemId ? { ...item, completed: !item.completed } : item
        ),
      }));
    },
    [updateProgress]
  );

  const addChecklistItem = useCallback(
    async (text: string, category?: LearningCategory) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const newItem: PrepChecklistItem = {
        id: `chk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        text: trimmed,
        category,
        completed: false,
        source: 'STUDENT',
      };
      await updateProgress((curr) => ({
        ...curr,
        checklist: [newItem, ...curr.checklist],
      }));
    },
    [updateProgress]
  );

  const removeChecklistItem = useCallback(
    async (itemId: string) => {
      await updateProgress((curr) => ({
        ...curr,
        checklist: curr.checklist.filter((c) => c.id !== itemId),
      }));
    },
    [updateProgress]
  );

  const resetDemoData = useCallback(async () => {
    const snap = await resetDemoDataInDB();
    setStudents(snap.students);
    setInstructors(snap.instructors);
    setDebriefs(sortDebriefsDesc(snap.debriefs));
    setStudyProgress(snap.studyProgress);
    setAiRecommendations({});
    setSettings(snap.settings);
    settingsRef.current = snap.settings;
    setSelectedDebriefId(null);

    try {
      const remote = await apiClient.resetDemoData();
      setStudents(remote.students);
      setInstructors(remote.instructors);
      setDebriefs(sortDebriefsDesc(remote.debriefs));
      setStudyProgress(remote.studyProgress);
      setAiRecommendations(remote.aiRecommendations ?? {});
    } catch {
      // Local reset already applied
    }

    pushToast({
      type: 'success',
      title: 'Demo data restored',
      description: 'Sample students, instructors, debriefs, and study progress were reset.',
    });
  }, [pushToast]);

  const clearAllDebriefs = useCallback(async () => {
    await clearAllDebriefsInDB();
    setDebriefs([]);
    setAiRecommendations({});
    setSelectedDebriefId(null);
    try {
      await apiClient.clearAllDebriefs();
    } catch {
      // Local clear already applied
    }
    pushToast({
      type: 'info',
      title: 'All debriefs cleared',
      description: 'Empty states are now active. You can create a new debrief or reset demo data in Settings.',
    });
  }, [pushToast]);

  const exportJsonData = useCallback(() => {
    const snapshot: AppDatabaseSnapshot = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      students,
      instructors,
      debriefs,
      studyProgress,
      settings,
    };
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `flight-debrief-ai-export-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    pushToast({
      type: 'success',
      title: 'Application data exported',
      description: `Downloaded JSON backup with ${debriefs.length} debrief record(s).`,
    });
  }, [debriefs, instructors, pushToast, settings, students, studyProgress]);

  const importJsonData = useCallback(
    async (rawJson: string): Promise<{ ok: boolean; error?: string }> => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(rawJson);
      } catch {
        return { ok: false, error: 'Selected file is not valid JSON.' };
      }

      const validation = validateImportedSnapshot(parsed);
      if (!validation.ok) {
        return { ok: false, error: validation.error };
      }

      const imported = await importSnapshotToDB(validation.snapshot);
      const validStudentId = imported.students.some(
        (s) => s.id === imported.settings.activeStudentId
      )
        ? imported.settings.activeStudentId
        : imported.students[0].id;
      const validInstructorId = imported.instructors.some(
        (i) => i.id === imported.settings.activeInstructorId
      )
        ? imported.settings.activeInstructorId
        : imported.instructors[0].id;
      const sanitizedSettings = {
        ...imported.settings,
        activeStudentId: validStudentId,
        activeInstructorId: validInstructorId,
      };
      await persistSettings(sanitizedSettings);
      settingsRef.current = sanitizedSettings;
      setStudents(imported.students);
      setInstructors(imported.instructors);
      setDebriefs(sortDebriefsDesc(imported.debriefs));
      setStudyProgress(imported.studyProgress);
      setAiRecommendations({});
      setSettings(sanitizedSettings);
      setSelectedDebriefId(null);

      try {
        await apiClient.importSnapshot(validation.snapshot);
      } catch {
        // Local import already saved
      }

      pushToast({
        type: 'success',
        title: 'Backup imported successfully',
        description: `Loaded ${imported.debriefs.length} debrief record(s).`,
      });
      return { ok: true };
    },
    [pushToast]
  );

  const pendingCountAll = useMemo(
    () => debriefs.filter((d) => d.status === 'PENDING_REVIEW').length,
    [debriefs]
  );

  const pendingCountForActiveInstructor = useMemo(
    () =>
      debriefs.filter(
        (d) => d.status === 'PENDING_REVIEW' && d.instructorId === activeInstructor?.id
      ).length,
    [activeInstructor?.id, debriefs]
  );

  const value: AppContextValue = {
    loading,
    backendStatus,
    students,
    instructors,
    debriefs,
    studyProgress,
    aiRecommendations,
    activeStudentAiRecommendation,
    aiLoading,
    aiError,
    settings,
    activeStudent,
    activeInstructor,
    activeStudentDebriefs,
    activeStudentProgress,
    pendingCountAll,
    pendingCountForActiveInstructor,
    activeSection,
    selectedDebriefId,
    selectedStudyTopicId,
    toasts,
    navigateTo,
    setSelectedDebriefId,
    setSelectedStudyTopicId,
    setRole,
    setActiveStudentId,
    setActiveInstructorId,
    updateSettings,
    saveDebriefRecord,
    deleteDebriefRecord,
    assignInstructorToStudent,
    toggleReviewedTopic,
    toggleSavedTopic,
    toggleChecklistItem,
    addChecklistItem,
    removeChecklistItem,
    generateAiRecommendations,
    refreshSharedState,
    resetDemoData,
    clearAllDebriefs,
    exportJsonData,
    importJsonData,
    pushToast,
    dismissToast,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
