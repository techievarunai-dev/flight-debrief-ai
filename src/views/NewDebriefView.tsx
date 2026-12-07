import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Cpu,
  Edit2,
  Info,
  Mic,
  MicOff,
  Plane,
  RefreshCw,
  Send,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DebriefReportViewer } from '../components/DebriefReportViewer';
import { Card, CategoryBadge, SafetyBanner } from '../components/ui';
import { useApp } from '../context/AppContext';
import { LANGUAGE_OPTIONS } from '../data/seedData';
import {
  analyzeStudentTurn,
  generateNextCompanionReply,
  generateStructuredReport,
  getOpeningPrompt,
} from '../engine/debriefEngine';
import {
  BrowserSpeechRecognition,
  findVoicesForLanguage,
  formatRecognitionError,
  getSpeechRecognitionConstructor,
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  speakText,
  stopSpeaking,
} from '../services/speechService';
import { apiClient } from '../services/apiClient';
import {
  ConversationTurn,
  DebriefAIAnalysisMeta,
  FlightDebrief,
  SupportedLanguage,
} from '../types';

type DebriefStage = 'SETUP' | 'CONVERSATION' | 'REPORT';

const PRESET_EXERCISES = [
  'Circuits & Crosswind Landings',
  'Cross-Country Navigation',
  'Steep Turns & Stalls',
  'Simulated Forced Landing',
  'VOR Radial Intercepts & Diversion',
  'HASELL & FREDA Procedural Consolidation',
];

const PRESET_AIRCRAFT = ['Cessna 172S', 'Piper PA-28', 'Diamond DA40 NG', 'Cessna 152'];

export const NewDebriefView: React.FC = () => {
  const {
    activeStudent,
    instructors,
    settings,
    setRole,
    saveDebriefRecord,
    pushToast,
    navigateTo,
  } = useApp();

  const recognitionSupported = useMemo(() => isSpeechRecognitionSupported(), []);
  const synthesisSupported = useMemo(() => isSpeechSynthesisSupported(), []);

  // Stage A setup state
  const [stage, setStage] = useState<DebriefStage>('SETUP');
  const [flightDate, setFlightDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [aircraftType, setAircraftType] = useState('');
  const [aircraftRegistration, setAircraftRegistration] = useState('');
  const [exercise, setExercise] = useState('');
  const [instructorId, setInstructorId] = useState(
    activeStudent?.assignedInstructorId || instructors[0]?.id || 'inst-1'
  );
  const [language, setLanguage] = useState<SupportedLanguage>(
    settings.preferredLanguage || activeStudent?.preferredLanguage || 'en-IN'
  );
  const [setupError, setSetupError] = useState<string | null>(null);

  // Reset session when active student profile changes so records never cross-contaminate
  useEffect(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
    }
    stopSpeaking();
    setIsListening(false);
    setIsSpeaking(false);
    setStage('SETUP');
    setTranscript([]);
    setGeneratedDebrief(null);
    setDraftInput('');
    setInterimText('');
    setSpeechError(null);
    setInputError(null);
    if (activeStudent) {
      setInstructorId(activeStudent.assignedInstructorId);
      setLanguage(activeStudent.preferredLanguage);
    }
  }, [activeStudent?.id]);

  // Sync default instructor when activeStudent changes while on setup
  useEffect(() => {
    if (stage === 'SETUP' && activeStudent) {
      setInstructorId(activeStudent.assignedInstructorId);
      setLanguage(activeStudent.preferredLanguage);
    }
  }, [activeStudent, stage]);

  // Voice & TTS state
  const [autoSpeak, setAutoSpeak] = useState(settings.autoSpeakAi);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [availableVoiceCount, setAvailableVoiceCount] = useState(0);
  const [isListening, setIsListening] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [interimText, setInterimText] = useState('');

  // Conversation state
  const [transcript, setTranscript] = useState<ConversationTurn[]>([]);
  const [draftInput, setDraftInput] = useState('');
  const [inputOrigin, setInputOrigin] = useState<'text' | 'voice' | 'voice-edited'>('text');
  const [voiceCapturedBase, setVoiceCapturedBase] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);
  const [editingTurnId, setEditingTurnId] = useState<string | null>(null);
  const [editingTurnText, setEditingTurnText] = useState('');

  // Generated report state
  const [generatedDebrief, setGeneratedDebrief] = useState<FlightDebrief | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const draftInputRef = useRef('');
  const userStoppedMicRef = useRef(false);

  useEffect(() => {
    draftInputRef.current = draftInput;
  }, [draftInput]);

  // Load voices list safely
  useEffect(() => {
    if (!synthesisSupported) return;
    const refreshVoices = () => {
      setAvailableVoiceCount(findVoicesForLanguage(language).length);
    };
    refreshVoices();
    window.speechSynthesis.onvoiceschanged = refreshVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [language, synthesisSupported]);

  // Cleanup recognition and speech on unmount
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript, interimText]);

  const speakCompanionMessage = (text: string) => {
    if (!synthesisSupported && typeof Audio === 'undefined') return;
    speakText({
      text,
      language,
      rate: settings.speechRate,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  };

  const handleStartDebrief = (e: React.FormEvent) => {
    e.preventDefault();
    if (!flightDate) {
      setSetupError('Please select a flight date.');
      return;
    }
    if (!exercise.trim()) {
      setSetupError('Please enter or select the exercise or manoeuvre practised.');
      return;
    }
    if (!instructorId) {
      setSetupError('Please select a reviewing instructor.');
      return;
    }

    setSetupError(null);
    const opening = getOpeningPrompt(language);
    const openingText = opening.englishSubtitle
      ? `${opening.text}\n(${opening.englishSubtitle})`
      : opening.text;

    const firstTurn: ConversationTurn = {
      id: `turn-${Date.now()}-ai`,
      speaker: 'AI',
      text: openingText,
      timestamp: new Date().toISOString(),
      language,
      questionId: 'opening',
    };

    setTranscript([firstTurn]);
    setDraftInput('');
    setInterimText('');
    setSpeechError(null);
    setInputError(null);
    setGeneratedDebrief(null);
    setStage('CONVERSATION');

    if (autoSpeak) {
      speakCompanionMessage(opening.text);
    }
  };

  const stopListening = () => {
    userStoppedMicRef.current = true;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    setIsListening(false);
    setInterimText('');
  };

  const startListening = () => {
    setSpeechError(null);
    setInputError(null);
    userStoppedMicRef.current = false;

    const RecognitionCtor = getSpeechRecognitionConstructor();
    if (!RecognitionCtor) {
      setSpeechError(
        'Web Speech Recognition is not supported in this browser. You can complete your full debrief using the text box below.'
      );
      return;
    }

    // Stop TTS so mic doesn't pick up speaker audio
    stopSpeaking();
    setIsSpeaking(false);

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
    }

    const recognition = new RecognitionCtor();
    recognition.lang = language;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    let hadResultInSession = false;
    let hadErrorInSession = false;

    recognition.onstart = () => {
      setIsListening(true);
      setSpeechError(null);
    };

    recognition.onresult = (event) => {
      let interim = '';
      let finalChunk = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const phrase = res[0]?.transcript ?? '';
        if (res.isFinal) {
          finalChunk += phrase;
        } else {
          interim += phrase;
        }
      }

      if (finalChunk.trim()) {
        hadResultInSession = true;
        const current = draftInputRef.current;
        const combined = current.trim()
          ? `${current.trim()} ${finalChunk.trim()}`
          : finalChunk.trim();
        draftInputRef.current = combined;
        setDraftInput(combined);
        setVoiceCapturedBase(combined);
        setInputOrigin('voice');
      }
      setInterimText(interim);
    };

    recognition.onerror = (event) => {
      hadErrorInSession = true;
      setIsListening(false);
      setInterimText('');
      if (event.error !== 'aborted') {
        setSpeechError(formatRecognitionError(event.error, language));
      }
    };

    recognition.onend = () => {
      setIsListening(false);
      setInterimText('');
      if (!userStoppedMicRef.current && !hadResultInSession && !hadErrorInSession) {
        setSpeechError(
          'Microphone capture ended without detecting speech. Click Retry to speak again or type your reflection below.'
        );
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setIsListening(false);
      setSpeechError(
        'Could not start microphone capture. Please verify microphone permissions or use text input.'
      );
    }
  };

  const handleToggleMic = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  const handleDraftChange = (val: string) => {
    setDraftInput(val);
    setInputError(null);
    if (inputOrigin === 'voice' && val.trim() !== voiceCapturedBase.trim()) {
      setInputOrigin('voice-edited');
    } else if (!voiceCapturedBase) {
      setInputOrigin('text');
    }
  };

  const handleSubmitStudentResponse = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (isListening) {
      stopListening();
    }

    const cleaned = draftInput.trim();
    if (!cleaned) {
      setInputError(
        'Please speak into the microphone or type your flight reflection before sending.'
      );
      return;
    }

    setInputError(null);
    const analysis = analyzeStudentTurn(cleaned);
    const studentTurn: ConversationTurn = {
      id: `turn-${Date.now()}-stu`,
      speaker: 'STUDENT',
      text: cleaned,
      timestamp: new Date().toISOString(),
      inputMode: inputOrigin,
      language,
      detectedCategories: analysis.categories,
      detectedSignals: analysis.signals,
    };

    const updatedTranscript = [...transcript, studentTurn];
    const reply = generateNextCompanionReply(updatedTranscript, language, exercise);
    const replyText = reply.englishSubtitle
      ? `${reply.text}\n(${reply.englishSubtitle})`
      : reply.text;

    const aiTurn: ConversationTurn = {
      id: `turn-${Date.now() + 1}-ai`,
      speaker: 'AI',
      text: replyText,
      timestamp: new Date().toISOString(),
      language,
      questionId: reply.questionId,
    };

    setTranscript([...updatedTranscript, aiTurn]);
    setDraftInput('');
    setVoiceCapturedBase('');
    setInputOrigin('text');

    if (autoSpeak) {
      speakCompanionMessage(reply.text);
    }
  };

  const handleSaveEditedTurn = (turnId: string) => {
    const cleaned = editingTurnText.trim();
    if (!cleaned) return;
    const analysis = analyzeStudentTurn(cleaned);
    setTranscript((prev) =>
      prev.map((t) =>
        t.id === turnId
          ? {
              ...t,
              text: cleaned,
              inputMode: t.inputMode === 'voice' ? 'voice-edited' : t.inputMode,
              detectedCategories: analysis.categories,
              detectedSignals: analysis.signals,
            }
          : t
      )
    );
    setEditingTurnId(null);
    setEditingTurnText('');
    pushToast({
      type: 'success',
      title: 'Response updated',
      description: 'Live reflection analysis updated from your edited message.',
    });
  };

  const studentTurns = useMemo(
    () => transcript.filter((t) => t.speaker === 'STUDENT'),
    [transcript]
  );

  // Live extracted signals preview from all student turns
  const liveSignals = useMemo(() => {
    const categories = new Set<string>();
    const positives: string[] = [];
    const difficulties: string[] = [];
    for (const turn of studentTurns) {
      const a = analyzeStudentTurn(turn.text);
      a.categories.forEach((c) => categories.add(c));
      positives.push(...a.signals.positives);
      difficulties.push(...a.signals.difficulties);
    }
    return {
      categories: Array.from(categories),
      positives,
      difficulties,
    };
  }, [studentTurns]);

  const runDebriefAnalysis = async (
    turnsToAnalyze: ConversationTurn[],
    existingGaps: string[],
    forceRetry = false
  ): Promise<DebriefAIAnalysisMeta> => {
    try {
      const { analysis } = await apiClient.analyzeDebriefReflection({
        studentId: activeStudent.id,
        flightDate,
        aircraftType: aircraftType.trim(),
        exercise: exercise.trim(),
        language,
        transcript: turnsToAnalyze,
        existingLearningGaps: existingGaps,
        forceRetry,
      });
      return analysis;
    } catch (err) {
      return {
        source: 'fallback',
        provider: 'local-rule-engine',
        model: 'rule-engine-v1',
        generatedAt: new Date().toISOString(),
        fingerprint: `local-${turnsToAnalyze.length}`,
        statusLabel: 'Local fallback used',
        statusReason:
          err instanceof Error
            ? `Backend AI endpoint unreachable (${err.message}). Local rule-based fallback used.`
            : 'Backend AI endpoint unreachable. Local rule-based fallback used.',
      };
    }
  };

  const handleEndDebriefAndGenerate = async () => {
    if (isListening) stopListening();
    stopSpeaking();
    setIsSpeaking(false);

    if (studentTurns.length === 0) {
      setInputError(
        'Add at least one spoken or written reflection before generating your structured debrief report.'
      );
      return;
    }

    const { report, mainCategory, categoriesMentioned, safetyFlagged } = generateStructuredReport({
      exercise,
      transcript,
      existingStudentNotes: generatedDebrief?.report.studentOwnNotes ?? '',
    });

    setIsAnalyzing(true);
    const aiAnalysis = await runDebriefAnalysis(
      transcript,
      report.potentialLearningGaps.map((g) => g.text),
      false
    );
    if (aiAnalysis.source === 'fallback' && aiAnalysis.statusReason) {
      console.warn('[FlightDebriefAI] Rule-based fallback used:', aiAnalysis.statusReason);
    }
    setIsAnalyzing(false);

    const enrichedReport = {
      ...report,
      aiAnalysis,
    };

    const now = new Date().toISOString();
    const debriefObj: FlightDebrief = generatedDebrief
      ? {
          ...generatedDebrief,
          flightDate,
          aircraftType: aircraftType.trim(),
          aircraftRegistration: aircraftRegistration.trim() || undefined,
          safetyFlagged,
          exercise: exercise.trim(),
          language,
          instructorId,
          mainCategory,
          categoriesMentioned,
          transcript,
          report: enrichedReport,
          updatedAt: now,
        }
      : {
          id: `deb-${Date.now().toString().slice(-6)}`,
          studentId: activeStudent.id,
          instructorId,
          flightDate,
          aircraftType: aircraftType.trim(),
          aircraftRegistration: aircraftRegistration.trim() || undefined,
          safetyFlagged,
          exercise: exercise.trim(),
          language,
          status: 'DRAFT',
          mainCategory,
          categoriesMentioned,
          transcript,
          report: enrichedReport,
          reviewHistory: [
            {
              id: `rh-${Date.now()}`,
              action: 'CREATED_DRAFT',
              actorRole: 'STUDENT',
              actorName: activeStudent.name,
              timestamp: now,
              note:
                aiAnalysis.source === 'openrouter'
                  ? `Generated structured debrief with OpenRouter (${aiAnalysis.model}).`
                  : 'Generated from local rule-based debrief conversation.',
            },
          ],
          createdAt: now,
          updatedAt: now,
        };

    setGeneratedDebrief(debriefObj);
    setStage('REPORT');
  };

  const handleRetryAiAnalysis = async () => {
    if (!generatedDebrief) return;
    setIsAnalyzing(true);
    const aiAnalysis = await runDebriefAnalysis(
      generatedDebrief.transcript,
      generatedDebrief.report.potentialLearningGaps.map((g) => g.text),
      true
    );
    setIsAnalyzing(false);
    setGeneratedDebrief((prev) =>
      prev
        ? {
            ...prev,
            report: { ...prev.report, aiAnalysis },
            updatedAt: new Date().toISOString(),
          }
        : prev
    );
    pushToast({
      type: aiAnalysis.source === 'openrouter' ? 'success' : 'info',
      title: aiAnalysis.statusLabel,
      description:
        aiAnalysis.source === 'openrouter'
          ? `Analyzed with ${aiAnalysis.model}.`
          : aiAnalysis.statusReason,
    });
  };

  const handleSaveDraft = async (updated: FlightDebrief) => {
    await saveDebriefRecord(updated);
    setGeneratedDebrief(updated);
    setFlightDate(updated.flightDate);
    setAircraftType(updated.aircraftType);
    setExercise(updated.exercise);
    pushToast({
      type: 'success',
      title: 'Debrief saved as Draft',
      description: 'You can reopen or submit it anytime from Flight History.',
    });
  };

  const handleSubmitToInstructor = async (updated: FlightDebrief) => {
    await saveDebriefRecord(updated);
    setGeneratedDebrief(updated);
    pushToast({
      type: 'success',
      title: 'Debrief submitted to instructor',
      description: 'Status updated to Pending Review in Flight History and Instructor Portal.',
    });
    navigateTo('history', { debriefId: updated.id });
  };

  const selectedLanguageMeta = LANGUAGE_OPTIONS.find((l) => l.code === language);

  // Enforce Student role boundary for authoring & submitting student debriefs
  if (settings.activeRole !== 'STUDENT') {
    return (
      <div className="space-y-6 max-w-4xl mx-auto">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            New Voice-First Flight Debrief
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Debrief reflections are authored and submitted under the Student Pilot role.
          </p>
        </div>

        <Card className="p-6 border-sky-200 bg-sky-50/40">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-aviation-900 text-sky-400 flex items-center justify-center shrink-0">
                <Mic className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Switch to Student Pilot Role to Start a Debrief
                </h2>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                  You are currently viewing as{' '}
                  <strong>
                    {settings.activeRole === 'INSTRUCTOR'
                      ? 'Flight Instructor'
                      : 'Flying School Admin'}
                  </strong>
                  . Instructors and Admins review or manage submissions and cannot author debriefs on behalf of a student.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setRole('STUDENT')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-aviation-900 text-white hover:bg-aviation-800 cursor-pointer shrink-0 self-start sm:self-auto"
            >
              <Plane className="w-4 h-4 text-sky-400" />
              Switch to Student Role
            </button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            New Voice-First Flight Debrief
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Works offline with transparent rules. AI refines when available.
          </p>
        </div>

        {/* Step Indicator */}
        <div className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg p-1 text-xs font-medium self-start">
          <span
            className={`px-2.5 py-1 rounded-md ${
              stage === 'SETUP'
                ? 'bg-aviation-900 text-white'
                : 'text-slate-600'
            }`}
          >
            1. Flight Setup
          </span>
          <span
            className={`px-2.5 py-1 rounded-md ${
              stage === 'CONVERSATION'
                ? 'bg-aviation-900 text-white'
                : 'text-slate-600'
            }`}
          >
            2. Debrief Dialogue
          </span>
          <span
            className={`px-2.5 py-1 rounded-md ${
              stage === 'REPORT'
                ? 'bg-aviation-900 text-white'
                : 'text-slate-600'
            }`}
          >
            3. Structured Report
          </span>
        </div>
      </div>

      {/* ================= STAGE A: SETUP ================= */}
      {stage === 'SETUP' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2 p-5 sm:p-6">
            <h2 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
              <Plane className="w-4 h-4 text-sky-600" />
              Pre-Debrief Sortie Details
            </h2>

            <form onSubmit={handleStartDebrief} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="debrief-date"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Flight Date <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="debrief-date"
                    type="date"
                    value={flightDate}
                    onChange={(e) => setFlightDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="debrief-instructor"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Reviewing Instructor <span className="text-rose-600">*</span>
                  </label>
                  <select
                    id="debrief-instructor"
                    value={instructorId}
                    onChange={(e) => setInstructorId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                    required
                  >
                    {instructors.map((inst) => (
                      <option key={inst.id} value={inst.id}>
                        {inst.name} — {inst.specialty}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="debrief-exercise"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Exercise or Manoeuvre Practised <span className="text-rose-600">*</span>
                </label>
                <input
                  id="debrief-exercise"
                  type="text"
                  value={exercise}
                  onChange={(e) => setExercise(e.target.value)}
                  placeholder="e.g., Circuits & Crosswind Landings, Cross-Country Navigation..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {PRESET_EXERCISES.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setExercise(preset)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium border cursor-pointer transition-colors ${
                        exercise === preset
                          ? 'bg-sky-50 border-sky-400 text-sky-900'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="debrief-aircraft"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Aircraft Type <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    id="debrief-aircraft"
                    type="text"
                    value={aircraftType}
                    onChange={(e) => setAircraftType(e.target.value)}
                    placeholder="e.g., Cessna 172S"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div>
                  <label
                    htmlFor="debrief-registration"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Aircraft Registration <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    id="debrief-registration"
                    type="text"
                    value={aircraftRegistration}
                    onChange={(e) => setAircraftRegistration(e.target.value.toUpperCase())}
                    placeholder="e.g., VT-FDA"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {PRESET_AIRCRAFT.map((ac) => (
                  <button
                    key={ac}
                    type="button"
                    onClick={() => setAircraftType(ac)}
                    className="px-2.5 py-1 rounded-md text-xs font-medium bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    {ac}
                  </button>
                ))}
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-2">
                  Preferred Debrief Language
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => setLanguage(opt.code)}
                      className={`p-2.5 rounded-lg border text-left cursor-pointer transition-colors ${
                        language === opt.code
                          ? 'bg-aviation-900 text-white border-aviation-900'
                          : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-bold">{opt.nativeLabel}</div>
                      <div
                        className={`text-[11px] mt-0.5 ${
                          language === opt.code ? 'text-sky-300' : 'text-slate-500'
                        }`}
                      >
                        {opt.label}
                      </div>
                    </button>
                  ))}
                </div>
                {selectedLanguageMeta && (
                  <p className="mt-2 text-xs text-slate-600 flex items-start gap-1.5">
                    <Info className="w-3.5 h-3.5 text-sky-600 shrink-0 mt-0.5" />
                    <span>{selectedLanguageMeta.recognitionNote}</span>
                  </p>
                )}
              </div>

              {setupError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800">
                  {setupError}
                </div>
              )}

              <div className="pt-2 flex items-center justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-aviation-900 hover:bg-aviation-800 cursor-pointer shadow-xs"
                >
                  <Mic className="w-4 h-4 text-sky-400" />
                  Begin Flight Debrief
                </button>
              </div>
            </form>
          </Card>

          {/* Browser Capability & Honesty Panel */}
          <div className="space-y-4">
            <Card className="p-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                Browser Voice Capability Check
              </h3>
              <ul className="space-y-3 text-xs">
                <li className="flex items-start gap-2.5">
                  {recognitionSupported ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p className="font-semibold text-slate-800">
                      Speech Recognition:{' '}
                      {recognitionSupported ? 'Available' : 'Not Supported Here'}
                    </p>
                    <p className="text-slate-600 mt-0.5 leading-relaxed">
                      {recognitionSupported
                        ? 'Your browser exposes the Web Speech API. Availability and accuracy vary by browser and language; editable text input is always active.'
                        : 'This browser does not support Web Speech Recognition. Full text debrief input works seamlessly.'}
                    </p>
                  </div>
                </li>

                <li className="flex items-start gap-2.5">
                  {synthesisSupported ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p className="font-semibold text-slate-800">
                      Spoken AI Responses (SpeechSynthesis):{' '}
                      {synthesisSupported ? 'Available' : 'Unavailable'}
                    </p>
                    <p className="text-slate-600 mt-0.5 leading-relaxed">
                      {synthesisSupported
                        ? availableVoiceCount > 0
                          ? `Detected ${availableVoiceCount} local voice(s) matching ${selectedLanguageMeta?.label}.`
                          : `No dedicated voice detected for ${selectedLanguageMeta?.label}; browser default voice or visual text will be used.`
                        : 'Text prompts remain fully visible without audio output.'}
                    </p>
                  </div>
                </li>
              </ul>
            </Card>

            <Card className="p-5 bg-slate-900 text-slate-100 border-slate-800">
              <div className="flex items-center gap-2 text-sky-400 text-xs font-bold uppercase tracking-wider mb-2">
                <Cpu className="w-4 h-4" />
                Zero-Cost Local Intelligence
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Flight Debrief AI runs 100% locally in your browser. Your reflection is analyzed using transparent aviation keyword & clause rules—never sent to paid APIs or external LLMs.
              </p>
            </Card>
          </div>
        </div>
      )}

      {/* ================= STAGE B & C: VOICE CONVERSATION ================= */}
      {stage === 'CONVERSATION' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Voice + Transcript Workspace */}
          <div className="lg:col-span-2 space-y-4">
            {/* Active Flight Strip */}
            <Card className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-aviation-900 text-white border-aviation-900">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                <span className="font-semibold text-sky-300">{exercise}</span>
                {aircraftType && <span className="text-slate-300">{aircraftType}</span>}
                <span className="text-slate-300">{flightDate}</span>
                <span className="px-2 py-0.5 rounded bg-aviation-800 text-sky-200">
                  {selectedLanguageMeta?.nativeLabel}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = !autoSpeak;
                    setAutoSpeak(next);
                    if (!next) {
                      stopSpeaking();
                      setIsSpeaking(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-aviation-800 hover:bg-aviation-700 text-slate-200 cursor-pointer"
                >
                  {autoSpeak ? (
                    <Volume2 className="w-3.5 h-3.5 text-sky-400" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5 text-slate-400" />
                  )}
                  Auto-Speak: {autoSpeak ? 'On' : 'Off'}
                </button>
                <button
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => void handleEndDebriefAndGenerate()}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 cursor-pointer"
                >
                  {isAnalyzing
                    ? 'Analysing reflection...'
                    : 'End Debrief & Generate Report'}
                </button>
              </div>
            </Card>

            {/* Conversation History */}
            <Card className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2 mb-3 pb-2.5 border-b border-slate-100">
                <h2 className="text-sm font-bold text-slate-900">
                  Debrief Conversation History
                </h2>
                {isSpeaking && (
                  <button
                    type="button"
                    onClick={() => {
                      stopSpeaking();
                      setIsSpeaking(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-sky-50 text-sky-800 border border-sky-200 cursor-pointer"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    Stop Audio
                  </button>
                )}
              </div>

              <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                {transcript.map((turn, idx) => {
                  const isAi = turn.speaker === 'AI';
                  const isEditingThis = editingTurnId === turn.id;
                  return (
                    <div
                      key={turn.id}
                      className={`flex ${isAi ? 'justify-start' : 'justify-end'}`}
                    >
                      <div
                        className={`max-w-[90%] sm:max-w-[82%] rounded-2xl px-4 py-3 text-sm ${
                          isAi
                            ? 'bg-slate-100 text-slate-900 rounded-tl-xs border border-slate-200'
                            : 'bg-aviation-900 text-white rounded-tr-xs'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3 mb-1">
                          <span
                            className={`text-[11px] font-semibold uppercase tracking-wide ${
                              isAi ? 'text-sky-700' : 'text-sky-300'
                            }`}
                          >
                            {isAi
                              ? 'Debrief Companion'
                              : `${activeStudent.name} · Turn #${idx + 1}`}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {turn.inputMode && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-aviation-800 text-slate-300">
                                {turn.inputMode}
                              </span>
                            )}
                            {isAi && synthesisSupported && (
                              <button
                                type="button"
                                onClick={() =>
                                  speakCompanionMessage(turn.text.split('\n(')[0])
                                }
                                title="Replay spoken response"
                                aria-label="Replay spoken response"
                                className="p-1 rounded hover:bg-slate-200 text-slate-600 cursor-pointer"
                              >
                                <Volume2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {!isAi && !isEditingThis && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingTurnId(turn.id);
                                  setEditingTurnText(turn.text);
                                }}
                                title="Edit your response"
                                aria-label="Edit your response"
                                className="p-1 rounded hover:bg-aviation-800 text-sky-300 cursor-pointer"
                              >
                                <Edit2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>

                        {isEditingThis ? (
                          <div className="space-y-2 mt-1">
                            <textarea
                              rows={3}
                              value={editingTurnText}
                              onChange={(e) => setEditingTurnText(e.target.value)}
                              className="w-full px-2.5 py-1.5 text-sm text-slate-900 bg-white rounded-lg border border-sky-300"
                            />
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingTurnId(null)}
                                className="px-2.5 py-1 text-xs rounded bg-aviation-800 text-slate-200 cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveEditedTurn(turn.id)}
                                className="px-2.5 py-1 text-xs rounded bg-sky-500 text-slate-950 font-semibold cursor-pointer inline-flex items-center gap-1"
                              >
                                <Check className="w-3 h-3" /> Save Edit
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p className="whitespace-pre-line leading-relaxed">{turn.text}</p>
                        )}
                      </div>
                    </div>
                  );
                })}
                {interimText && (
                  <div className="flex justify-end">
                    <div className="max-w-[82%] rounded-2xl rounded-tr-xs px-4 py-2.5 text-sm bg-sky-50 border border-sky-200 text-sky-900 italic">
                      Listening: &ldquo;{interimText}&rdquo;
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>
            </Card>

            {/* Voice Capture & Editable Text Fallback Box */}
            <Card className="p-5 space-y-4">
              {/* Central Mic Control + Status Indicator */}
              <div
                className={`flex flex-col sm:flex-row items-center gap-4 p-4 rounded-xl border transition-colors ${
                  isListening
                    ? 'bg-rose-50/70 border-rose-200'
                    : 'bg-slate-50/80 border-slate-200'
                }`}
              >
                <div className="flex flex-col items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleToggleMic}
                    disabled={!recognitionSupported}
                    aria-label={isListening ? 'Stop voice recording' : 'Start voice recording'}
                    className={`relative w-16 h-16 rounded-full flex items-center justify-center transition-all cursor-pointer disabled:cursor-not-allowed ${
                      !recognitionSupported
                        ? 'bg-slate-200 text-slate-500'
                        : isListening
                          ? 'bg-rose-600 text-white shadow-lg ring-4 ring-rose-200'
                          : 'bg-aviation-900 text-sky-400 hover:bg-aviation-800 shadow-md ring-4 ring-sky-100'
                    }`}
                  >
                    {!recognitionSupported ? (
                      <MicOff className="w-7 h-7" />
                    ) : isListening ? (
                      <Square className="w-6 h-6 fill-current" />
                    ) : (
                      <Mic className="w-7 h-7" />
                    )}
                  </button>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    {!recognitionSupported
                      ? 'Text Only'
                      : isListening
                        ? 'Tap to Stop'
                        : 'Tap to Speak'}
                  </span>
                </div>

                <div className="flex-1 text-center sm:text-left">
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        isListening
                          ? 'bg-rose-100 text-rose-800'
                          : recognitionSupported
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          isListening
                            ? 'bg-rose-600 animate-pulse'
                            : recognitionSupported
                              ? 'bg-emerald-600'
                              : 'bg-amber-600'
                        }`}
                      />
                      {isListening
                        ? `Listening (${language}) — Speak naturally`
                        : recognitionSupported
                          ? 'Microphone Ready — Tap mic or type below'
                          : 'Speech Recognition Unsupported — Text Mode Active'}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                    {recognitionSupported
                      ? 'Spoken words appear in the editable box below so you can verify aviation terms before sending.'
                      : 'Your browser does not expose Web Speech Recognition. Type your reflection directly below.'}
                  </p>
                </div>

                {recognitionSupported && (
                  <button
                    type="button"
                    onClick={() => {
                      stopListening();
                      startListening();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer shrink-0"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Restart Mic
                  </button>
                )}
              </div>

              {/* Recognition / Permission Error Box */}
              {speechError && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <span>{speechError}</span>
                  </div>
                  {recognitionSupported && (
                    <button
                      type="button"
                      onClick={startListening}
                      className="px-2.5 py-1 rounded bg-amber-200/70 hover:bg-amber-200 font-semibold text-amber-950 shrink-0 cursor-pointer"
                    >
                      Retry
                    </button>
                  )}
                </div>
              )}

              {/* Editable Transcript / Text Fallback Input */}
              <form onSubmit={handleSubmitStudentResponse} className="space-y-3">
                <label
                  htmlFor="debrief-response-input"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Your Reflection (Recognised Voice Transcript / Manual Text Entry)
                </label>
                <textarea
                  id="debrief-response-input"
                  rows={3}
                  value={draftInput}
                  onChange={(e) => handleDraftChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSubmitStudentResponse();
                    }
                  }}
                  placeholder="Speak using the microphone or type here... e.g., 'Today I practised circuits and crosswind landings. My downwind checks went well, but I bounced once during flare.'"
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                />

                {inputError && (
                  <p className="text-xs font-medium text-rose-700">{inputError}</p>
                )}

                {isAnalyzing && (
                  <div
                    role="status"
                    className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900 flex items-center gap-2"
                  >
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-sky-700 shrink-0" />
                    <span>Analysing reflection...</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {draftInput && (
                      <button
                        type="button"
                        onClick={() => {
                          setDraftInput('');
                          setVoiceCapturedBase('');
                          setInputOrigin('text');
                        }}
                        className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 rounded-lg cursor-pointer"
                      >
                        Clear Text
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        stopListening();
                        stopSpeaking();
                        setStage('SETUP');
                      }}
                      className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      Edit Setup
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isAnalyzing}
                      onClick={() => void handleEndDebriefAndGenerate()}
                      className="px-3.5 py-2 text-xs font-semibold text-aviation-900 bg-sky-50 border border-sky-300 rounded-lg hover:bg-sky-100 disabled:opacity-60 cursor-pointer"
                    >
                      {isAnalyzing
                        ? 'Analysing reflection...'
                        : 'Finish Early & Generate Report'}
                    </button>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-aviation-900 rounded-lg hover:bg-aviation-800 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Send Response
                    </button>
                  </div>
                </div>
              </form>
            </Card>
          </div>

          {/* Right Column: Live Rule-Based Extraction Transparency */}
          <div className="space-y-4">
            <Card className="p-5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                <Sparkles className="w-4 h-4 text-sky-600" />
                Live Rule-Based Signal Trace
              </div>
              <p className="text-xs text-slate-500 leading-relaxed mb-4">
                Transparent local keyword & clause detection from your responses. Nothing is fabricated.
              </p>

              <div className="space-y-4">
                <div>
                  <p className="text-xs font-semibold text-slate-700 mb-1.5">
                    Detected Learning Categories
                  </p>
                  {liveSignals.categories.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">
                      Waiting for your first response...
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {liveSignals.categories.map((cat) => (
                        <CategoryBadge key={cat} category={cat as never} />
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <p className="text-xs font-semibold text-emerald-800 mb-1">
                    Strengths Extracted ({liveSignals.positives.length})
                  </p>
                  {liveSignals.positives.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">None mentioned yet</p>
                  ) : (
                    <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
                      {liveSignals.positives.map((p, i) => (
                        <li key={i}>{p}</li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <p className="text-xs font-semibold text-amber-800 mb-1">
                    Challenges Extracted ({liveSignals.difficulties.length})
                  </p>
                  {liveSignals.difficulties.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">None mentioned yet</p>
                  ) : (
                    <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
                      {liveSignals.difficulties.map((d, i) => (
                        <li key={i}>{d}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </Card>

            <SafetyBanner compact />
          </div>
        </div>
      )}

      {/* ================= STAGE D: GENERATED REPORT ================= */}
      {stage === 'REPORT' && generatedDebrief && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 no-print">
            <button
              type="button"
              onClick={() => setStage('CONVERSATION')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Voice Conversation
            </button>

            <button
              type="button"
              onClick={() => {
                setStage('SETUP');
                setGeneratedDebrief(null);
                setTranscript([]);
                setExercise('');
              }}
              className="text-xs font-medium text-sky-700 hover:text-sky-900 cursor-pointer"
            >
              + Start Another Debrief
            </button>
          </div>

          <DebriefReportViewer
            debrief={generatedDebrief}
            viewAs="STUDENT"
            onSaveDraft={handleSaveDraft}
            onSubmitToInstructor={handleSubmitToInstructor}
            onRetryAiAnalysis={handleRetryAiAnalysis}
            isRetryingAi={isAnalyzing}
          />
        </div>
      )}
    </div>
  );
};
