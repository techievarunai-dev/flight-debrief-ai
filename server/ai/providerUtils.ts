import { STUDY_TOPICS } from '../../src/data/studyTopics';
import { FlightDebrief, LEARNING_CATEGORIES } from '../../src/types';
import { RawAIModelPayload } from './guardrails';

export class AIProviderError extends Error {
  code:
    | 'MISSING_KEY'
    | 'AUTH_ERROR'
    | 'QUOTA_EXCEEDED'
    | 'TIMEOUT'
    | 'PROVIDER_UNAVAILABLE'
    | 'INVALID_RESPONSE';

  constructor(code: AIProviderError['code'], message: string) {
    super(message);
    this.name = 'AIProviderError';
    this.code = code;
  }
}

export interface AIProviderRequest {
  studentCallsign: string;
  trainingStage: string;
  approvedDebriefs: FlightDebrief[];
  reviewedTopicIds: string[];
  focusQuestion?: string;
}

export interface AIProviderOptions {
  apiKey: string;
  model: string;
  timeoutMs?: number;
  baseUrl?: string;
  siteUrl?: string;
  appName?: string;
}

export interface AIProviderResponse {
  payload: RawAIModelPayload;
  resolvedModel?: string;
}

export interface AIProvider {
  id: string;
  generateStructuredRecommendations(
    req: AIProviderRequest,
    options: AIProviderOptions
  ): Promise<AIProviderResponse>;
}

export const RECOMMENDATION_JSON_SCHEMA = {
  type: 'OBJECT',
  properties: {
    summary: { type: 'STRING' },
    recurring_topics: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
    student_reported_difficulties: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
    instructor_confirmed_observations: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
    recommended_revision_topics: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          topic_id: { type: 'STRING' },
          title: { type: 'STRING' },
          category: {
            type: 'STRING',
            enum: LEARNING_CATEGORIES,
          },
          reason: { type: 'STRING' },
          short_summary: { type: 'STRING' },
          study_priority: {
            type: 'STRING',
            enum: ['High', 'Medium', 'Foundational'],
          },
          flashcards: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                front: { type: 'STRING' },
                back: { type: 'STRING' },
              },
              required: ['front', 'back'],
            },
          },
        },
        required: [
          'topic_id',
          'title',
          'category',
          'reason',
          'short_summary',
          'study_priority',
          'flashcards',
        ],
      },
    },
    supporting_debrief_ids: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
    suggested_recall_questions: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
    confidence_or_evidence_notes: { type: 'STRING' },
  },
  required: [
    'summary',
    'recurring_topics',
    'student_reported_difficulties',
    'instructor_confirmed_observations',
    'recommended_revision_topics',
    'supporting_debrief_ids',
    'suggested_recall_questions',
    'confidence_or_evidence_notes',
  ],
};

export const SYSTEM_INSTRUCTION = `You are an educational flight-training reflection assistant inside Flight Debrief AI.
STRICT RULES:
1. Analyze ONLY the provided instructor-approved debrief records. Never invent flight events, observations, debrief IDs, or unsupported numerical operational limits.
2. Keep student-reported difficulties strictly separate from instructor-confirmed observations.
3. Every recommendation in recommended_revision_topics must explain WHICH debrief_id or instructor feedback supports it, and use a valid topic_id from available_study_catalog when matching an existing module.
4. NEVER give cockpit instructions, operational flight clearances, flight-safety decisions, aircraft defect diagnosis, maintenance approval, airworthiness determinations, or tell a student they are ready/cleared to fly or certified competent.
5. Keep all output strictly educational (ground study summaries, short revision notes, recall questions, flashcards, and study priorities).
6. Respond with a single valid JSON object matching the exact schema requested—no markdown prose outside JSON.`;

export function buildSanitizedPrompt(req: AIProviderRequest): string {
  // Strip personal student names/emails; pass only anonymized demo callsign + approved educational evidence
  const compactDebriefs = req.approvedDebriefs.map((d) => ({
    debrief_id: d.id,
    flight_date: d.flightDate,
    exercise: d.exercise,
    main_category: d.mainCategory,
    student_went_well: d.report.whatWentWell.map((w) => w.text),
    student_difficulties: d.report.difficultiesExperienced.map((df) => df.text),
    instructor_observations: d.instructorReview?.observations || '',
    instructor_corrections: d.instructorReview?.misunderstandingsCorrected || '',
    instructor_topic_ids: d.instructorReview?.recommendedTopics || [],
  }));

  const catalog = STUDY_TOPICS.map((t) => ({
    topic_id: t.id,
    title: t.title,
    category: t.category,
  }));

  return JSON.stringify({
    student_reference: req.studentCallsign,
    training_phase: req.trainingStage,
    reviewed_topic_ids: req.reviewedTopicIds,
    study_focus_question: req.focusQuestion || null,
    approved_debrief_records: compactDebriefs,
    available_study_catalog: catalog,
    required_json_keys: {
      summary: 'concise 2-sentence educational study synthesis',
      recurring_topics: ['up to 4 recurring themes'],
      student_reported_difficulties: ['short bullet with debrief_id'],
      instructor_confirmed_observations: ['short bullet citing debrief_id'],
      recommended_revision_topics: [
        {
          topic_id: 'matching topic_id from available_study_catalog',
          title: 'string',
          category: LEARNING_CATEGORIES.join(' | '),
          reason: 'brief evidence citing debrief_id',
          short_summary: '1-sentence revision note',
          study_priority: 'High | Medium | Foundational',
          flashcards: [{ front: 'short prompt', back: 'short answer' }],
        },
      ],
      supporting_debrief_ids: ['debrief_id from approved_debrief_records'],
      suggested_recall_questions: ['up to 4 concise ground-briefing questions'],
      confidence_or_evidence_notes: '1-sentence grounding & educational-only reminder',
    },
  });
}

export function parseModelJsonText(
  rawText: string,
  providerLabel: string
): RawAIModelPayload {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned) as RawAIModelPayload;
  } catch {
    // Fallback extraction if model wrapped a valid JSON object in brief prose
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as RawAIModelPayload;
      } catch {
        // Fall through to typed INVALID_RESPONSE error below
      }
    }
    throw new AIProviderError(
      'INVALID_RESPONSE',
      `${providerLabel} returned non-JSON output.`
    );
  }
}
