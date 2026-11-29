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

  constructor(
    code: AIProviderError['code'],
    message: string
  ) {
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

export interface AIProvider {
  id: string;
  generateStructuredRecommendations(
    req: AIProviderRequest,
    options: { apiKey: string; model: string; timeoutMs?: number }
  ): Promise<RawAIModelPayload>;
}

const GEMINI_RESPONSE_SCHEMA = {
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

function buildSanitizedPrompt(req: AIProviderRequest): string {
  // Strip personal student names/emails; pass only anonymized demo callsign + approved educational evidence
  const compactDebriefs = req.approvedDebriefs.map((d) => ({
    debrief_id: d.id,
    flight_date: d.flightDate,
    exercise: d.exercise,
    main_category: d.mainCategory,
    student_reported_what_went_well: d.report.whatWentWell.map((w) => w.text),
    student_reported_difficulties: d.report.difficultiesExperienced.map((df) => ({
      text: df.text,
      category: df.category ?? d.mainCategory,
    })),
    instructor_confirmed_observations: d.instructorReview?.observations || '',
    instructor_corrections: d.instructorReview?.misunderstandingsCorrected || '',
    instructor_recommended_topic_ids: d.instructorReview?.recommendedTopics || [],
    instructor_revision_notes: d.instructorReview?.additionalRevisionNotes || '',
  }));

  const catalog = STUDY_TOPICS.map((t) => ({
    topic_id: t.id,
    title: t.title,
    category: t.category,
  }));

  return JSON.stringify(
    {
      student_reference: req.studentCallsign,
      training_phase: req.trainingStage,
      already_reviewed_topic_ids: req.reviewedTopicIds,
      optional_student_study_focus_question: req.focusQuestion || null,
      approved_debrief_records: compactDebriefs,
      available_study_catalog: catalog,
    },
    null,
    2
  );
}

const SYSTEM_INSTRUCTION = `You are an educational flight-training reflection assistant inside Flight Debrief AI.
STRICT RULES:
1. Analyze ONLY the provided instructor-approved debrief records. Never invent flight events, observations, debrief IDs, or unsupported numerical operational limits.
2. Keep student-reported difficulties strictly separate from instructor-confirmed observations.
3. Every recommendation in recommended_revision_topics must explain WHICH debrief_id or instructor feedback supports it, and use a valid topic_id from available_study_catalog when matching an existing module.
4. NEVER give cockpit instructions, operational flight clearances, flight-safety decisions, aircraft defect diagnosis, maintenance approval, airworthiness determinations, or tell a student they are ready/cleared to fly or certified competent.
5. Keep all output strictly educational (ground study summaries, recall questions, flashcards, and study priorities).`;

export const geminiProvider: AIProvider = {
  id: 'gemini',
  async generateStructuredRecommendations(req, options) {
    if (!options.apiKey) {
      throw new AIProviderError('MISSING_KEY', 'GEMINI_API_KEY is not configured on the server.');
    }

    const model = options.model || 'gemini-3.6-flash';
    const timeoutMs = options.timeoutMs ?? 12_000;
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': options.apiKey,
        },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: SYSTEM_INSTRUCTION }],
          },
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `Generate structured educational revision recommendations in JSON strictly from these approved demo debriefs:\n${buildSanitizedPrompt(
                    req
                  )}`,
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 2048,
            responseMimeType: 'application/json',
            responseJsonSchema: GEMINI_RESPONSE_SCHEMA,
          },
        }),
      });

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          throw new AIProviderError(
            'AUTH_ERROR',
            `Gemini API rejected authentication (${response.status}). Check GEMINI_API_KEY.`
          );
        }
        if (response.status === 429) {
          throw new AIProviderError(
            'QUOTA_EXCEEDED',
            'Gemini API rate limit or free-tier quota exceeded (429).'
          );
        }
        throw new AIProviderError(
          'PROVIDER_UNAVAILABLE',
          `Gemini API returned HTTP ${response.status}.`
        );
      }

      const payload = (await response.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };

      const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText || !rawText.trim()) {
        throw new AIProviderError(
          'INVALID_RESPONSE',
          'Gemini API returned an empty candidate response.'
        );
      }

      const cleaned = rawText
        .trim()
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```$/i, '')
        .trim();

      try {
        return JSON.parse(cleaned) as RawAIModelPayload;
      } catch {
        throw new AIProviderError(
          'INVALID_RESPONSE',
          'Gemini API returned non-JSON output.'
        );
      }
    } catch (err) {
      if (err instanceof AIProviderError) throw err;
      if (err instanceof Error && err.name === 'AbortError') {
        throw new AIProviderError(
          'TIMEOUT',
          `Gemini API timed out after ${Math.round(timeoutMs / 1000)}s.`
        );
      }
      throw new AIProviderError(
        'PROVIDER_UNAVAILABLE',
        err instanceof Error ? err.message : 'Unable to reach Gemini API.'
      );
    } finally {
      clearTimeout(timer);
    }
  },
};
