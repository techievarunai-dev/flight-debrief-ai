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
  source: 'STUDENT' | 'INSTRUCTOR' | 'SYSTEM';
  sourceTurnId?: string;
  sourceTurnNumber?: number;
  category?: LearningCategory;
}

export interface SuggestedTopicRef {
  topicId: string;
  title: string;
  category: LearningCategory;
  reason: string;
  source: 'SYSTEM';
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
  source: 'gemini' | 'fallback';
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
}

