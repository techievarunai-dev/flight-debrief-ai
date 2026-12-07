export type UserRole = 'STUDENT' | 'INSTRUCTOR' | 'ADMIN';

export type SupportedLanguage = 'en-IN' | 'hi-IN' | 'ta-IN' | 'te-IN';

export type DebriefStatus =
  | 'DRAFT'
  | 'PENDING_REVIEW'
  | 'RETURNED_FOR_CHANGES'
  | 'APPROVED';

export type LearningCategory =
  | 'Air Navigation'
  | 'Meteorology'
  | 'Air Regulations'
  | 'Flight Procedures'
  | 'Aircraft Handling';

export const LEARNING_CATEGORIES: LearningCategory[] = [
  'Air Navigation',
  'Meteorology',
  'Air Regulations',
  'Flight Procedures',
  'Aircraft Handling',
];

export type NavSection =
  | 'dashboard'
  | 'new-debrief'
  | 'history'
  | 'progress'
  | 'resources'
  | 'next-flight-prep'
  | 'instructor-review'
  | 'settings';

export interface StudentProfile {
  id: string;
  name: string;
  callsignId: string;
  schoolName: string;
  trainingStage: string;
  preferredLanguage: SupportedLanguage;
  assignedInstructorId: string;
  totalLoggedSorties: number;
  avatarInitials: string;
  bio: string;
}

export interface InstructorProfile {
  id: string;
  name: string;
  designation: string;
  specialty: string;
  avatarInitials: string;
  baseAerodrome: string;
}

export interface ExtractedTurnSignals {
  positives: string[];
  difficulties: string[];
  instructorMentions: string[];
  revisionIntents: string[];
}

export interface ConversationTurn {
  id: string;
  speaker: 'AI' | 'STUDENT';
  text: string;
  timestamp: string;
  inputMode?: 'voice' | 'text' | 'voice-edited';
  language?: SupportedLanguage;
  questionId?: string;
  detectedCategories?: LearningCategory[];
  detectedSignals?: ExtractedTurnSignals;
}

export interface AttributedItem {
  id: string;
  text: string;
  rawText?: string;
  cleanedText?: string;
  source: 'STUDENT' | 'INSTRUCTOR' | 'SYSTEM';
  sourceTurnId?: string;
  sourceTurnNumber?: number;
  category?: LearningCategory;
  confidence?: 'low' | 'medium' | 'high';
  needsClarification?: boolean;
  topicLabel?: string;
  explanation?: string;
}

export interface SuggestedTopicRef {
  topicId: string;
  title: string;
  category: LearningCategory;
  reason: string;
  studyAction?: string;
  selfCheckQuestion?: string;
  selfCheckAnswer?: string;
  source: 'SYSTEM';
}

export interface DebriefAIAnalysisOutput {
  summary: string;
  student_reflection: {
    what_went_well: string[];
    reported_difficulties: string[];
    student_questions: string[];
  };
  learning_gaps: {
    topic: string;
    difficulty: string;
    evidence: string;
    confidence: 'low' | 'medium' | 'high';
  }[];
  recommendations: {
    topic: string;
    revision_action: string;
    reason: string;
    study_activity: string;
    self_assessment_question: string;
  }[];
  next_flight_preparation: {
    revision_topics: string[];
    revision_notes: string[];
    recall_questions: string[];
    instructor_discussion_points: string[];
  };
  safety_notice: string;
}

export interface DebriefAIAnalysisMeta {
  source: 'openrouter' | 'fallback';
  provider: string;
  model: string;
  generatedAt: string;
  fingerprint: string;
  statusLabel:
    | 'AI analysis completed'
    | 'AI analysis unavailable'
    | 'Local fallback used';
  statusReason?: string;
  guardrailNotice?: string;
  structured?: DebriefAIAnalysisOutput;
}

export interface AITestConnectionResult {
  ok: boolean;
  provider: string;
  model: string;
  configured: boolean;
  mode: 'openrouter' | 'fallback';
  responseTimeMs: number;
  message: string;
  error?: string;
}

export interface DebriefReport {
  exercisesPractised: string[];
  studentReflectionSummary: string;
  whatWentWell: AttributedItem[];
  difficultiesExperienced: AttributedItem[];
  studentRecalledInstructorNotes: string;
  potentialLearningGaps: AttributedItem[];
  conceptsToRevise: SuggestedTopicRef[];
  nextLessonSuggestions: AttributedItem[];
  studentOwnNotes: string;
  suspectedFactors?: string[];
  emotionalReflections?: string[];
  studentResponseCount?: number;
  aiAnalysis?: DebriefAIAnalysisMeta;
}

export interface InstructorReviewData {
  instructorId: string;
  instructorName: string;
  observations: string;
  misunderstandingsCorrected: string;
  recommendedTopics: string[];
  additionalRevisionNotes: string;
  returnComment?: string;
  reviewedAt?: string;
  approvedAt?: string;
}

export interface ReviewAuditEvent {
  id: string;
  action:
    | 'CREATED_DRAFT'
    | 'SUBMITTED'
    | 'RETURNED_FOR_CHANGES'
    | 'RESUBMITTED'
    | 'APPROVED';
  actorRole: UserRole;
  actorName: string;
  timestamp: string;
  note?: string;
}

export interface FlightDebrief {
  id: string;
  studentId: string;
  instructorId: string;
  flightDate: string;
  aircraftType: string;
  aircraftRegistration?: string;
  safetyFlagged?: boolean;
  exercise: string;
  language: SupportedLanguage;
  status: DebriefStatus;
  mainCategory: LearningCategory;
  categoriesMentioned: LearningCategory[];
  transcript: ConversationTurn[];
  report: DebriefReport;
  instructorReview?: InstructorReviewData;
  reviewHistory: ReviewAuditEvent[];
  createdAt: string;
  updatedAt: string;
  submittedAt?: string;
}

export interface Flashcard {
  id: string;
  front: string;
  back: string;
}

export interface StudyTopic {
  id: string;
  category: LearningCategory;
  title: string;
  difficultyLevel: 'Foundational' | 'Intermediate';
  estimatedMinutes: number;
  summary: string;
  explanation: string;
  keyPoints: string[];
  keywords: string[];
  flashcards: Flashcard[];
}

export interface PrepChecklistItem {
  id: string;
  text: string;
  category?: LearningCategory;
  completed: boolean;
  source: 'SYSTEM' | 'STUDENT';
}

export interface StudentStudyProgress {
  studentId: string;
  reviewedTopicIds: string[];
  savedTopicIds: string[];
  checklist: PrepChecklistItem[];
}

export interface AppSettings {
  activeRole: UserRole;
  activeStudentId: string;
  activeInstructorId: string;
  preferredLanguage: SupportedLanguage;
  autoSpeakAi: boolean;
  speechRate: number;
}

export interface AppDatabaseSnapshot {
  schemaVersion: number;
  exportedAt: string;
  students: StudentProfile[];
  instructors: InstructorProfile[];
  debriefs: FlightDebrief[];
  studyProgress: Record<string, StudentStudyProgress>;
  settings: AppSettings;
}

export interface LanguageOption {
  code: SupportedLanguage;
  label: string;
  nativeLabel: string;
  recognitionNote: string;
}

export interface AIRecommendedTopicItem {
  topic_id: string;
  title: string;
  category: LearningCategory;
  reason: string;
  short_summary: string;
  study_priority: 'High' | 'Medium' | 'Foundational';
  flashcards: { front: string; back: string }[];
}

export interface AIRecommendationResult {
  student_id: string;
  source: 'openrouter' | 'gemini' | 'fallback';
  provider: string;
  model: string;
  generated_at: string;
  based_on_debrief_ids: string[];
  fingerprint: string;
  status_reason?: string;
  guardrail_notice?: string;
  summary: string;
  recurring_topics: string[];
  student_reported_difficulties: string[];
  instructor_confirmed_observations: string[];
  recommended_revision_topics: AIRecommendedTopicItem[];
  supporting_debrief_ids: string[];
  suggested_recall_questions: string[];
  confidence_or_evidence_notes: string;
}

export interface BackendHealthInfo {
  ok: boolean;
  database: {
    mode: 'supabase' | 'local-file';
    connected: boolean;
    error?: string;
  };
  ai: {
    provider: string;
    model: string;
    configured: boolean;
  };
  tts?: {
    mode: 'elevenlabs' | 'browser';
    configured: boolean;
    charactersUsed: number;
  };
}

