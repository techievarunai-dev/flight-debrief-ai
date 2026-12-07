import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  RefreshCw,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { Card, ConfirmModal, SafetyBanner } from '../components/ui';
import { useApp } from '../context/AppContext';
import { LANGUAGE_OPTIONS } from '../data/seedData';
import { apiClient } from '../services/apiClient';
import {
  findVoicesForLanguage,
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  speakText,
} from '../services/speechService';
import {
  AITestConnectionResult,
  SupportedLanguage,
  UserRole,
} from '../types';

export const SettingsView: React.FC = () => {
  const {
    students,
    instructors,
    debriefs,
    backendStatus,
    refreshSharedState,
    settings,
    setRole,
    setActiveStudentId,
    setActiveInstructorId,
    updateSettings,
    exportJsonData,
    importJsonData,
    resetDemoData,
    clearAllDebriefs,
    pushToast,
  } = useApp();

  const [confirmAction, setConfirmAction] = useState<'RESET' | 'CLEAR' | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [testingAi, setTestingAi] = useState(false);
  const [aiTestResult, setAiTestResult] = useState<AITestConnectionResult | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleTestAiConnection = async () => {
    setTestingAi(true);
    try {
      const res = await apiClient.testAiConnection();
      setAiTestResult(res);
    } catch (err) {
      setAiTestResult({
        ok: false,
        provider: backendStatus.aiProvider,
        model: backendStatus.aiModel,
        configured: backendStatus.aiConfigured,
        mode: 'fallback',
        responseTimeMs: 0,
        message: 'Backend AI test endpoint unreachable; local rule fallback active.',
        error: err instanceof Error ? err.message : 'Unable to reach /api/ai-test.',
      });
    } finally {
      setTestingAi(false);
    }
  };

  const recognitionSupported = useMemo(() => isSpeechRecognitionSupported(), []);
  const synthesisSupported = useMemo(() => isSpeechSynthesisSupported(), []);
  const [, setVoicesVersion] = useState(0);

  useEffect(() => {
    if (!synthesisSupported) return;
    const bump = () => setVoicesVersion((v) => v + 1);
    window.speechSynthesis.onvoiceschanged = bump;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [synthesisSupported]);

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const result = await importJsonData(text);
      if (!result.ok) {
        setImportError(result.error ?? 'Unable to import JSON file.');
      }
    } catch {
      setImportError('Failed to read the selected file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleTestVoice = () => {
    const ok = speakText({
      text: 'Flight Debrief AI audio check. Turn every flight into a better next flight.',
      language: settings.preferredLanguage,
      rate: settings.speechRate,
      onError: (msg) =>
        pushToast({ type: 'error', title: 'Speech Playback Unavailable', description: msg }),
    });
    if (ok) {
      pushToast({
        type: 'info',
        title: 'Playing test audio',
        description: `Language: ${settings.preferredLanguage}, Rate: ${settings.speechRate.toFixed(1)}x`,
      });
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Settings &amp; Local Data Management
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Configure voice preferences, switch prototype roles, and export, import, or reset your IndexedDB training data.
        </p>
      </div>

      {/* Prototype Role & Profile Switcher */}
      <Card className="p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Prototype Role &amp; Active Sample Profile
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Simulated role switching for hackathon demonstration (not production authentication).
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {(
            [
              { role: 'STUDENT', title: 'Student Pilot', desc: 'Debrief, history, progress & study prep' },
              { role: 'INSTRUCTOR', title: 'Flight Instructor', desc: 'Review queue, feedback & approvals' },
              { role: 'ADMIN', title: 'Flying School Admin', desc: 'Rosters, instructor assignment & counts' },
            ] as { role: UserRole; title: string; desc: string }[]
          ).map((item) => (
            <button
              key={item.role}
              type="button"
              onClick={() => setRole(item.role)}
              className={`p-3.5 rounded-xl border text-left cursor-pointer transition-colors ${
                settings.activeRole === item.role
                  ? 'bg-aviation-900 text-white border-aviation-900'
                  : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <div className="text-sm font-bold">{item.title}</div>
              <div
                className={`text-xs mt-1 ${
                  settings.activeRole === item.role ? 'text-sky-200' : 'text-slate-500'
                }`}
              >
                {item.desc}
              </div>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div>
            <label
              htmlFor="settings-student"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Active Sample Student Profile
            </label>
            <select
              id="settings-student"
              value={settings.activeStudentId}
              onChange={(e) => setActiveStudentId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.callsignId}) — {s.trainingStage}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="settings-instructor"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Active Sample Instructor Profile
            </label>
            <select
              id="settings-instructor"
              value={settings.activeInstructorId}
              onChange={(e) => setActiveInstructorId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {instructors.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} — {i.specialty}
                </option>
              ))}
            </select>
          </div>
        </div>
      </Card>

      {/* Voice & Speech Settings */}
      <Card className="p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Voice &amp; Browser Speech Capabilities
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Uses native Web Speech API and SpeechSynthesis with zero external API charges.
            </p>
          </div>
          <button
            type="button"
            onClick={handleTestVoice}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-sky-50 text-sky-900 border border-sky-200 hover:bg-sky-100 cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5" />
            Test Spoken Voice
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="settings-lang"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Default Debrief Language
            </label>
            <select
              id="settings-lang"
              value={settings.preferredLanguage}
              onChange={(e) =>
                void updateSettings({
                  preferredLanguage: e.target.value as SupportedLanguage,
                })
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {LANGUAGE_OPTIONS.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label} ({l.nativeLabel})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="settings-rate"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              AI Speech Synthesis Rate: {settings.speechRate.toFixed(1)}x
            </label>
            <input
              id="settings-rate"
              type="range"
              min="0.7"
              max="1.4"
              step="0.1"
              value={settings.speechRate}
              onChange={(e) =>
                void updateSettings({ speechRate: parseFloat(e.target.value) })
              }
              className="w-full accent-sky-600 mt-2"
            />
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-sm text-slate-800 cursor-pointer">
          <input
            type="checkbox"
            checked={settings.autoSpeakAi}
            onChange={(e) => void updateSettings({ autoSpeakAi: e.target.checked })}
            className="rounded border-slate-300"
          />
          <span>Automatically read AI debrief prompts aloud during voice sessions</span>
        </label>

        {/* Honest Browser Capability Diagnostics */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
          <p className="font-bold text-slate-800 uppercase tracking-wider">
            Detected Browser Support
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="flex items-center gap-2">
              {recognitionSupported ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-600" />
              )}
              <span>
                SpeechRecognition:{' '}
                <strong>{recognitionSupported ? 'Supported' : 'Unsupported (Text fallback active)'}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              {synthesisSupported ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-600" />
              )}
              <span>
                SpeechSynthesis:{' '}
                <strong>{synthesisSupported ? 'Supported' : 'Unsupported'}</strong>
              </span>
            </div>
          </div>
          <div className="pt-1 text-slate-600">
            Detected local synthesis voices per interface language:{' '}
            {LANGUAGE_OPTIONS.map(
              (l) => `${l.nativeLabel}: ${findVoicesForLanguage(l.code).length}`
            ).join(' · ')}
          </div>
        </div>
      </Card>

      {/* Shared Backend & AI Provider Diagnostics */}
      <Card className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Shared Backend &amp; Server AI Status
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Server credentials stay strictly on the server and are never sent to the browser.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleTestAiConnection()}
              disabled={testingAi}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-aviation-900 text-white hover:bg-aviation-800 disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${testingAi ? 'animate-spin' : ''}`} />
              {testingAi ? 'Testing AI Connection...' : 'Test AI Connection'}
            </button>
            <button
              type="button"
              onClick={() => void refreshSharedState()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-800 hover:bg-slate-200 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Sync Shared State
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <p className="font-semibold text-slate-700">Database Storage Mode</p>
            <p className="font-bold text-slate-900">
              {backendStatus.connected
                ? backendStatus.mode === 'supabase'
                  ? 'Supabase Postgres (Connected)'
                  : 'Local Shared Demo Store (Connected)'
                : 'Offline Browser IndexedDB Fallback'}
            </p>
            {backendStatus.error && (
              <p className="text-amber-700">{backendStatus.error}</p>
            )}
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <p className="font-semibold text-slate-700">AI Recommendation Engine</p>
            <p className="font-bold text-slate-900">
              {backendStatus.aiConfigured
                ? `${backendStatus.aiProvider} (${backendStatus.aiModel}) — Key Configured`
                : 'Local Rule-Based Fallback (No server API key configured)'}
            </p>
            <p className="text-slate-500">
              Uses server-side environment variables only; falls back cleanly on missing keys or quota limits.
            </p>
          </div>
        </div>

        {aiTestResult && (
          <div
            role="status"
            className={`p-3.5 rounded-xl border text-xs space-y-1 ${
              aiTestResult.ok
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                : 'bg-amber-50 border-amber-300 text-amber-950'
            }`}
          >
            <p className="font-bold">
              {aiTestResult.ok
                ? 'Connection Status: Connected (AI Active)'
                : 'Connection Status: Unavailable (Local Fallback Active)'}
            </p>
            <p>
              Model: <code>{aiTestResult.model}</code> · Active Mode:{' '}
              <strong>
                {aiTestResult.mode === 'openrouter' ? 'OpenRouter AI' : 'Local Fallback'}
              </strong>{' '}
              · Response Time: <strong>{aiTestResult.responseTimeMs} ms</strong>
            </p>
            <p>{aiTestResult.message}</p>
            {aiTestResult.error && (
              <p className="text-rose-800 font-medium">Error: {aiTestResult.error}</p>
            )}
          </div>
        )}
      </Card>

      {/* Local Storage Export / Import / Reset */}
      <Card className="p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-sky-600" />
          <h2 className="text-base font-bold text-slate-900">
            IndexedDB Data Backup, Import &amp; Demo Reset
          </h2>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          All profiles, debrief transcripts, instructor reviews, and study progress are stored locally in your browser&apos;s IndexedDB ({debriefs.length} debrief record{debriefs.length === 1 ? '' : 's'} currently stored).
        </p>

        <div className="flex flex-wrap gap-3 pt-1">
          <button
            type="button"
            onClick={exportJsonData}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-aviation-900 text-white hover:bg-aviation-800 cursor-pointer"
          >
            <Download className="w-4 h-4 text-sky-400" />
            Export Data (JSON)
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-white border border-slate-300 text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            <Upload className="w-4 h-4 text-sky-600" />
            Import Data (JSON)
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => setConfirmAction('RESET')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-sky-50 border border-sky-300 text-sky-900 hover:bg-sky-100 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Reset Demo Data
          </button>

          <button
            type="button"
            onClick={() => setConfirmAction('CLEAR')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-rose-50 border border-rose-300 text-rose-800 hover:bg-rose-100 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            Clear All Debriefs
          </button>
        </div>

        {importError && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800">
            Import Error: {importError}
          </div>
        )}
      </Card>

      <SafetyBanner />

      <ConfirmModal
        open={confirmAction === 'RESET'}
        title="Reset All Demo Data?"
        description="This restores the original sample students, instructors, sample flight debriefs, and study progress in IndexedDB."
        confirmLabel="Restore Demo Data"
        onConfirm={async () => {
          await resetDemoData();
          setConfirmAction(null);
        }}
        onCancel={() => setConfirmAction(null)}
      />

      <ConfirmModal
        open={confirmAction === 'CLEAR'}
        title="Clear All Debrief Records?"
        description="This deletes all flight debriefs from local storage so you can test empty states or start fresh. You can restore sample records anytime with Reset Demo Data."
        confirmLabel="Clear Debriefs"
        tone="danger"
        onConfirm={async () => {
          await clearAllDebriefs();
          setConfirmAction(null);
        }}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
};
