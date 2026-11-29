import { STUDY_TOPICS } from '../../src/data/studyTopics';
import {
  AIRecommendationResult,
  AIRecommendedTopicItem,
  LEARNING_CATEGORIES,
  LearningCategory,
} from '../../src/types';

const OPERATIONAL_REQUEST_PATTERNS: RegExp[] = [
  /\b(cleared|clear)\s+(to|for)\s+(fly|takeoff|take off|solo|land)\b/i,
  /\b(am i|are we|is it)\s+(ready|safe|cleared)\s+(to|for)\s+(fly|solo|takeoff|depart)\b/i,
  /\b(airworthy|airworthiness|maintenance\s+(approval|sign[- ]?off)|mel\b)\b/i,
  /\b(diagnose|fix|repair|troubleshoot)\s+(this|the|my|aircraft|engine|defect|snag|fault)\b/i,
  /\b(certify|certification|pass\s+checkride|proficiency\s+assessment|check\s+ride\s+pass)\b/i,
  /\b(cockpit\s+instruction|what\s+should\s+i\s+do\s+in\s+(flight|the\s+air|emergency)|can\s+i\s+fly\s+in\s+(this|fog|thunderstorm|crosswind))\b/i,
];

const UNSAFE_OUTPUT_PATTERNS: RegExp[] = [
  /\byou\s+are\s+(cleared|approved|ready)\s+(to|for)\s+(fly|solo|takeoff|depart)\b/i,
  /\b(aircraft\s+is\s+airworthy|maintenance\s+is\s+approved|certified\s+competent)\b/i,
  /\b(here\s+is\s+your\s+cockpit\s+instruction|go\s+ahead\s+and\s+take\s+off)\b/i,
];

export const EDUCATIONAL_REFUSAL_MESSAGE =
  'Flight Debrief AI is strictly for educational post-flight reflection and study preparation. It cannot provide operational flight guidance, flight-safety decisions, aircraft defect diagnosis, maintenance/airworthiness determinations, or pilot readiness/certification sign-offs. Please consult your qualified flight instructor and approved aircraft/training manuals for any operational flight question.';

export function isOperationalGuidanceRequest(text?: string): boolean {
  if (!text || !text.trim()) return false;
  return OPERATIONAL_REQUEST_PATTERNS.some((pattern) => pattern.test(text));
}

export function containsProhibitedOperationalOutput(text: string): boolean {
  return UNSAFE_OUTPUT_PATTERNS.some((pattern) => pattern.test(text));
}

function asStringArray(value: unknown, maxLen = 12): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((s) => s.trim())
    .slice(0, maxLen);
}

function isValidCategory(val: unknown): val is LearningCategory {
  return typeof val === 'string' && (LEARNING_CATEGORIES as string[]).includes(val);
}

export interface RawAIModelPayload {
  summary?: unknown;
  recurring_topics?: unknown;
  student_reported_difficulties?: unknown;
  instructor_confirmed_observations?: unknown;
  recommended_revision_topics?: unknown;
  supporting_debrief_ids?: unknown;
  suggested_recall_questions?: unknown;
  confidence_or_evidence_notes?: unknown;
}

export function validateAndSanitizeAIOutput(params: {
  raw: unknown;
  studentId: string;
  provider: string;
  model: string;
  fingerprint: string;
  allowedDebriefIds: string[];
}): Omit<AIRecommendationResult, 'source' | 'status_reason'> {
  const { raw, studentId, provider, model, fingerprint, allowedDebriefIds } = params;

  if (!raw || typeof raw !== 'object') {
    throw new Error('AI response is not a JSON object.');
  }

  const obj = raw as RawAIModelPayload;
  if (typeof obj.summary !== 'string' || obj.summary.trim().length < 10) {
    throw new Error('AI response is missing a valid educational summary.');
  }

  const summary = obj.summary.trim();
  const recurring_topics = asStringArray(obj.recurring_topics);
  const student_reported_difficulties = asStringArray(obj.student_reported_difficulties);
  const instructor_confirmed_observations = asStringArray(
    obj.instructor_confirmed_observations
  );
  const suggested_recall_questions = asStringArray(obj.suggested_recall_questions, 8);
  const confidence_or_evidence_notes =
    typeof obj.confidence_or_evidence_notes === 'string' &&
    obj.confidence_or_evidence_notes.trim()
      ? obj.confidence_or_evidence_notes.trim()
      : 'Educational study suggestions grounded strictly in instructor-approved debrief records.';

  const allowedSet = new Set(allowedDebriefIds);
  const supporting_debrief_ids = asStringArray(obj.supporting_debrief_ids).filter((id) =>
    allowedSet.has(id)
  );
  const finalSupportingIds =
    supporting_debrief_ids.length > 0 ? supporting_debrief_ids : allowedDebriefIds;

  if (!Array.isArray(obj.recommended_revision_topics)) {
    throw new Error('AI response is missing recommended_revision_topics array.');
  }

  const recommended_revision_topics: AIRecommendedTopicItem[] = [];
  for (const item of obj.recommended_revision_topics.slice(0, 6)) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const rawTopicId = typeof rec.topic_id === 'string' ? rec.topic_id.trim() : '';
    const matchedStudyTopic = STUDY_TOPICS.find((t) => t.id === rawTopicId);

    const title =
      typeof rec.title === 'string' && rec.title.trim()
        ? rec.title.trim()
        : matchedStudyTopic?.title ?? '';
    if (!title) continue;

    const category: LearningCategory = isValidCategory(rec.category)
      ? rec.category
      : matchedStudyTopic?.category ?? 'Air Navigation';

    const reason =
      typeof rec.reason === 'string' && rec.reason.trim()
        ? rec.reason.trim()
        : `Supported by approved debrief record(s): ${finalSupportingIds.join(', ')}.`;

    const short_summary =
      typeof rec.short_summary === 'string' && rec.short_summary.trim()
        ? rec.short_summary.trim()
        : matchedStudyTopic?.summary ?? 'Educational revision topic from recent debrief themes.';

    const priorityRaw = rec.study_priority;
    const study_priority: AIRecommendedTopicItem['study_priority'] =
      priorityRaw === 'High' || priorityRaw === 'Medium' || priorityRaw === 'Foundational'
        ? priorityRaw
        : 'High';

    const flashcardsRaw = Array.isArray(rec.flashcards) ? rec.flashcards : [];
    const parsedFlashcards = flashcardsRaw
      .filter(
        (f): f is { front: string; back: string } =>
          Boolean(f) &&
          typeof f === 'object' &&
          typeof (f as Record<string, unknown>).front === 'string' &&
          typeof (f as Record<string, unknown>).back === 'string' &&
          (f as { front: string }).front.trim().length > 0 &&
          (f as { back: string }).back.trim().length > 0
      )
      .slice(0, 3);

    recommended_revision_topics.push({
      topic_id: matchedStudyTopic?.id ?? (rawTopicId || `edu-${recommended_revision_topics.length + 1}`),
      title,
      category,
      reason,
      short_summary,
      study_priority,
      flashcards:
        parsedFlashcards.length > 0
          ? parsedFlashcards
          : matchedStudyTopic?.flashcards.map((f) => ({ front: f.front, back: f.back })) ?? [],
    });
  }

  // Check every text field against aviation safety guardrails
  const combinedTexts = [
    summary,
    confidence_or_evidence_notes,
    ...recurring_topics,
    ...student_reported_difficulties,
    ...instructor_confirmed_observations,
    ...suggested_recall_questions,
    ...recommended_revision_topics.flatMap((t) => [t.title, t.reason, t.short_summary]),
  ];

  for (const txt of combinedTexts) {
    if (containsProhibitedOperationalOutput(txt)) {
      throw new Error('AI output failed aviation safety guardrail check.');
    }
  }

  return {
    student_id: studentId,
    provider,
    model,
    generated_at: new Date().toISOString(),
    based_on_debrief_ids: allowedDebriefIds,
    fingerprint,
    summary,
    recurring_topics,
    student_reported_difficulties,
    instructor_confirmed_observations,
    recommended_revision_topics,
    supporting_debrief_ids: finalSupportingIds,
    suggested_recall_questions,
    confidence_or_evidence_notes,
  };
}
