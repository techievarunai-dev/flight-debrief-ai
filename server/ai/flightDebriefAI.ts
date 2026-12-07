import crypto from 'node:crypto';
import { SAFETY_DISCLAIMER } from '../../src/data/seedData';
import { STUDY_TOPICS } from '../../src/data/studyTopics';
import { generateStructuredReport } from '../../src/engine/debriefEngine';
import {
  AITestConnectionResult,
  ConversationTurn,
  DebriefAIAnalysisMeta,
  DebriefAIAnalysisOutput,
  FlightDebrief,
  SupportedLanguage,
} from '../../src/types';
import { getServerConfig } from '../env';
import { checkAndRecordAiRateLimit } from '../rateLimiter';
import {
  containsProhibitedOperationalOutput,
  EDUCATIONAL_REFUSAL_MESSAGE,
  isOperationalGuidanceRequest,
} from './guardrails';
import { AIProviderError, parseModelJsonText } from './providerUtils';

const FLIGHT_DEBRIEF_SYSTEM_INSTRUCTION = `You are an educational flight-training reflection assistant inside Flight Debrief AI.
Follow these strict rules:
1. Never provide real-time cockpit instructions.
2. Never make flight-safety decisions.
3. Never recommend whether an aircraft should fly.
4. Never diagnose aircraft defects or determine airworthiness.
5. Never replace a qualified flight instructor.
6. Never certify student competency.
7. Never fabricate flight events, observations, manoeuvres, instructor comments, or performance data.
8. Never present uncertain aviation information as verified fact.
9. Clearly distinguish student-reported information from AI-generated educational suggestions.
10. Encourage students to verify technical questions with their qualified instructor and approved training materials.

Additional requirements:
- Explain learning gaps in simple, clear language understandable to student pilots; explain technical terms when used.
- Identify relevant educational topics such as Air Navigation, Meteorology, Air Regulations, Flight Procedures, and Aircraft Handling.
- Generate 3 to 5 concise educational recommendations and 3 to 5 quick recall questions.
- If the student's reflection is insufficient, ask a relevant follow-up question in student_questions / instructor_discussion_points instead of inventing missing details.
- For potentially safety-critical or operational questions, explain in safety_notice that the application cannot provide operational guidance and direct the student to their instructor and approved procedures.
- Respond ONLY with valid JSON matching the exact schema requested.`;

export interface FlightDebriefAnalyzeInput {
  studentId: string;
  flightDate?: string;
  aircraftType?: string;
  exercise?: string;
  language?: SupportedLanguage;
  transcript: ConversationTurn[];
  approvedDebriefs?: FlightDebrief[];
  existingLearningGaps?: string[];
  forceRetry?: boolean;
  clientIp?: string;
}

// In-memory debrief reflection cache keyed by reflection+session fingerprint; edits automatically invalidate cache
const reflectionCache = new Map<string, DebriefAIAnalysisMeta>();

function computeReflectionFingerprint(input: FlightDebriefAnalyzeInput): string {
  const canonical = JSON.stringify({
    studentId: input.studentId,
    flightDate: input.flightDate || '',
    aircraftType: input.aircraftType || '',
    exercise: input.exercise || '',
    language: input.language || 'en-IN',
    turns: input.transcript
      .filter((t) => t.speaker === 'STUDENT')
      .map((t) => t.text.trim()),
    approvedIds: (input.approvedDebriefs || []).map((d) => `${d.id}@${d.updatedAt}`),
  });
  return crypto.createHash('sha256').update(canonical).digest('hex').slice(0, 24);
}

function asStrings(val: unknown, max = 6): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map((s) => s.trim())
    .slice(0, max);
}

function validateStructuredDebriefOutput(raw: unknown): DebriefAIAnalysisOutput {
  if (!raw || typeof raw !== 'object') {
    throw new AIProviderError('INVALID_RESPONSE', 'AI model did not return a JSON object.');
  }
  const obj = raw as Record<string, unknown>;
  const summary = typeof obj.summary === 'string' ? obj.summary.trim() : '';
  if (summary.length < 8) {
    throw new AIProviderError('INVALID_RESPONSE', 'AI response is missing a reflection summary.');
  }

  const reflObj =
    obj.student_reflection && typeof obj.student_reflection === 'object'
      ? (obj.student_reflection as Record<string, unknown>)
      : {};

  const gapsRaw = Array.isArray(obj.learning_gaps) ? obj.learning_gaps : [];
  const learning_gaps = gapsRaw
    .filter((g): g is Record<string, unknown> => Boolean(g && typeof g === 'object'))
    .slice(0, 6)
    .map((g) => {
      const confRaw = typeof g.confidence === 'string' ? g.confidence.toLowerCase() : 'low';
      const confidence: 'low' | 'medium' | 'high' =
        confRaw === 'high' || confRaw === 'medium' || confRaw === 'low' ? confRaw : 'low';
      return {
        topic: typeof g.topic === 'string' && g.topic.trim() ? g.topic.trim() : 'General Reflection',
        difficulty:
          typeof g.difficulty === 'string' && g.difficulty.trim()
            ? g.difficulty.trim()
            : 'Clarify concept with instructor review.',
        evidence:
          typeof g.evidence === 'string' && g.evidence.trim()
            ? g.evidence.trim()
            : 'Based on student reflection transcript.',
        confidence,
      };
    });

  const recsRaw = Array.isArray(obj.recommendations) ? obj.recommendations : [];
  const recommendations = recsRaw
    .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
    .slice(0, 5)
    .map((r) => ({
      topic: typeof r.topic === 'string' && r.topic.trim() ? r.topic.trim() : 'Air Navigation',
      revision_action:
        typeof r.revision_action === 'string' && r.revision_action.trim()
          ? r.revision_action.trim()
          : 'Review foundational concepts before next ground briefing.',
      reason:
        typeof r.reason === 'string' && r.reason.trim()
          ? r.reason.trim()
          : 'Supports structured pre-flight ground understanding.',
      study_activity:
        typeof r.study_activity === 'string' && r.study_activity.trim()
          ? r.study_activity.trim()
          : 'Walk through the procedure step-by-step on paper.',
      self_assessment_question:
        typeof r.self_assessment_question === 'string' && r.self_assessment_question.trim()
          ? r.self_assessment_question.trim()
          : 'Can I explain this concept clearly to my instructor without notes?',
    }));

  const prepObj =
    obj.next_flight_preparation && typeof obj.next_flight_preparation === 'object'
      ? (obj.next_flight_preparation as Record<string, unknown>)
      : {};

  const safety_notice =
    typeof obj.safety_notice === 'string' && obj.safety_notice.trim()
      ? obj.safety_notice.trim()
      : SAFETY_DISCLAIMER;

  const result: DebriefAIAnalysisOutput = {
    summary,
    student_reflection: {
      what_went_well: asStrings(reflObj.what_went_well, 6),
      reported_difficulties: asStrings(reflObj.reported_difficulties, 6),
      student_questions: asStrings(reflObj.student_questions, 5),
    },
    learning_gaps,
    recommendations,
    next_flight_preparation: {
      revision_topics: asStrings(prepObj.revision_topics, 5),
      revision_notes: asStrings(prepObj.revision_notes, 5),
      recall_questions: asStrings(prepObj.recall_questions, 5),
      instructor_discussion_points: asStrings(prepObj.instructor_discussion_points, 5),
    },
    safety_notice,
  };

  // Enforce educational-only safety guardrails across generated fields
  const textsToCheck = [
    result.summary,
    result.safety_notice,
    ...result.learning_gaps.flatMap((g) => [g.topic, g.difficulty, g.evidence]),
    ...result.recommendations.flatMap((r) => [
      r.topic,
      r.revision_action,
      r.reason,
      r.study_activity,
    ]),
    ...result.next_flight_preparation.revision_notes,
  ];
  for (const txt of textsToCheck) {
    if (containsProhibitedOperationalOutput(txt)) {
      throw new AIProviderError(
        'INVALID_RESPONSE',
        'Model output violated educational safety guardrail.'
      );
    }
  }

  return result;
}

function buildLocalFallbackMeta(params: {
  input: FlightDebriefAnalyzeInput;
  fingerprint: string;
  statusLabel: DebriefAIAnalysisMeta['statusLabel'];
  statusReason: string;
  guardrailNotice?: string;
}): DebriefAIAnalysisMeta {
  const { input, fingerprint, statusLabel, statusReason, guardrailNotice } = params;
  const local = generateStructuredReport({
    exercise: input.exercise || 'Training Sortie',
    transcript: input.transcript,
  });

  const structured: DebriefAIAnalysisOutput = {
    summary: local.report.studentReflectionSummary,
    student_reflection: {
      what_went_well: local.report.whatWentWell.map((w) => w.text),
      reported_difficulties: local.report.difficultiesExperienced.map((d) => d.text),
      student_questions: [],
    },
    learning_gaps: local.report.potentialLearningGaps.map((gap) => ({
      topic: gap.category || local.mainCategory,
      difficulty: gap.text,
      evidence: 'Extracted locally from student reflection transcript.',
      confidence: 'low',
    })),
    recommendations: local.report.conceptsToRevise.slice(0, 5).map((topicRef) => {
      const matched = STUDY_TOPICS.find((t) => t.id === topicRef.topicId);
      const fc = matched?.flashcards[0];
      return {
        topic: topicRef.title,
        revision_action: matched?.summary || topicRef.reason,
        reason: topicRef.reason,
        study_activity: 'Review matching Study Resources module and flashcards.',
        self_assessment_question:
          fc?.front || `What key points of ${topicRef.title} should I confirm with my instructor?`,
      };
    }),
    next_flight_preparation: {
      revision_topics: local.report.conceptsToRevise.map((c) => c.title),
      revision_notes: local.report.nextLessonSuggestions.map((n) => n.text),
      recall_questions: local.report.conceptsToRevise
        .map((c) => STUDY_TOPICS.find((t) => t.id === c.topicId)?.flashcards[0]?.front)
        .filter((q): q is string => Boolean(q))
        .slice(0, 5),
      instructor_discussion_points: [
        'Confirm your main questions from this sortie during pre-flight briefing.',
      ],
    },
    safety_notice: guardrailNotice || SAFETY_DISCLAIMER,
  };

  return {
    source: 'fallback',
    provider: 'local-rule-engine',
    model: 'rule-engine-v1',
    generatedAt: new Date().toISOString(),
    fingerprint,
    statusLabel,
    statusReason,
    guardrailNotice,
    structured,
  };
}

function buildOpenRouterHeaders(cfg: ReturnType<typeof getServerConfig>): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${cfg.openrouterApiKey}`,
  };
  if (cfg.openrouterSiteUrl) {
    headers['HTTP-Referer'] = cfg.openrouterSiteUrl;
  }
  if (cfg.openrouterAppName) {
    headers['X-OpenRouter-Title'] = cfg.openrouterAppName;
  }
  return headers;
}

export class FlightDebriefAI {
  static clearCacheForTests(): void {
    reflectionCache.clear();
  }

  static async analyzeReflection(
    input: FlightDebriefAnalyzeInput
  ): Promise<DebriefAIAnalysisMeta> {
    const cfg = getServerConfig();
    const fingerprint = computeReflectionFingerprint(input);
    const studentTexts = input.transcript
      .filter((t) => t.speaker === 'STUDENT')
      .map((t) => t.text.trim())
      .filter(Boolean);

    if (studentTexts.length === 0) {
      return buildLocalFallbackMeta({
        input,
        fingerprint,
        statusLabel: 'Local fallback used',
        statusReason: 'Add at least one student reflection before running AI analysis.',
      });
    }

    // Operational safety guardrail check on student reflection text
    const combinedStudentText = studentTexts.join(' ');
    const hasOperationalQuestion = isOperationalGuidanceRequest(combinedStudentText);

    if (!input.forceRetry) {
      const cached = reflectionCache.get(fingerprint);
      if (cached) return cached;
    }

    if (cfg.aiProvider !== 'openrouter') {
      return buildLocalFallbackMeta({
        input,
        fingerprint,
        statusLabel: 'Local fallback used',
        statusReason: `Configured AI_PROVIDER="${cfg.aiProvider}" is not openrouter; local rule engine used.`,
        guardrailNotice: hasOperationalQuestion ? EDUCATIONAL_REFUSAL_MESSAGE : undefined,
      });
    }

    if (!cfg.openrouterApiKey) {
      return buildLocalFallbackMeta({
        input,
        fingerprint,
        statusLabel: 'Local fallback used',
        statusReason:
          'OPENROUTER_API_KEY is not configured on the server; using local rule-based fallback.',
        guardrailNotice: hasOperationalQuestion ? EDUCATIONAL_REFUSAL_MESSAGE : undefined,
      });
    }

    const rateCheck = checkAndRecordAiRateLimit(
      input.clientIp || 'local',
      cfg.rateLimitPerMin,
      cfg.rateLimitPerDay
    );
    if (!rateCheck.allowed) {
      return buildLocalFallbackMeta({
        input,
        fingerprint,
        statusLabel: 'AI analysis unavailable',
        statusReason: rateCheck.reason || 'Rate limit reached; local rule fallback used.',
      });
    }

    const endpoint = `${cfg.openrouterBaseUrl}/chat/completions`;
    const model = cfg.openrouterModel;
    const timeoutMs = 35_000;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const promptPayload = {
        flight_date: input.flightDate || null,
        aircraft_type: input.aircraftType || null,
        exercise: input.exercise || null,
        student_selected_language: input.language || 'en-IN',
        student_transcript_turns: studentTexts,
        previous_approved_debrief_themes: (input.approvedDebriefs || []).slice(0, 3).map((d) => ({
          debrief_id: d.id,
          flight_date: d.flightDate,
          category: d.mainCategory,
          instructor_observations: d.instructorReview?.observations || '',
        })),
        existing_learning_gaps: input.existingLearningGaps || [],
        required_json_schema: {
          summary: '',
          student_reflection: {
            what_went_well: [],
            reported_difficulties: [],
            student_questions: [],
          },
          learning_gaps: [
            { topic: '', difficulty: '', evidence: '', confidence: 'low | medium | high' },
          ],
          recommendations: [
            {
              topic: '',
              revision_action: '',
              reason: '',
              study_activity: '',
              self_assessment_question: '',
            },
          ],
          next_flight_preparation: {
            revision_topics: [],
            revision_notes: [],
            recall_questions: [],
            instructor_discussion_points: [],
          },
          safety_notice: '',
        },
      };

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: buildOpenRouterHeaders(cfg),
        signal: controller.signal,
        body: JSON.stringify({
          model,
          temperature: 0.2,
          max_tokens: 1400,
          reasoning: { enabled: false },
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: FLIGHT_DEBRIEF_SYSTEM_INSTRUCTION },
            {
              role: 'user',
              content: `Analyze this student pilot reflection and return ONLY valid JSON matching required_json_schema:\n${JSON.stringify(
                promptPayload
              )}`,
            },
          ],
        }),
      });

      if (!response.ok) {
        let providerMsg = `HTTP ${response.status}`;
        try {
          const errBody = (await response.json()) as { error?: { message?: string } };
          if (errBody?.error?.message) {
            providerMsg = `HTTP ${response.status}: ${errBody.error.message}`;
          }
        } catch {
          // ignore non-JSON error payload
        }
        // Never silently substitute a different model — report actual provider error & fall back locally
        return buildLocalFallbackMeta({
          input,
          fingerprint,
          statusLabel: 'AI analysis unavailable',
          statusReason: `OpenRouter (${model}) failed (${providerMsg}). Local rule-based fallback used.`,
          guardrailNotice: hasOperationalQuestion ? EDUCATIONAL_REFUSAL_MESSAGE : undefined,
        });
      }

      const data = (await response.json()) as {
        model?: string;
        choices?: Array<{ message?: { content?: unknown } }>;
      };

      const rawContent = data.choices?.[0]?.message?.content;
      const rawText =
        typeof rawContent === 'string'
          ? rawContent
          : Array.isArray(rawContent)
            ? rawContent
                .map((p) =>
                  p && typeof p === 'object' && 'text' in p
                    ? String((p as { text?: unknown }).text ?? '')
                    : ''
                )
                .join('\n')
            : '';

      if (!rawText.trim()) {
        return buildLocalFallbackMeta({
          input,
          fingerprint,
          statusLabel: 'AI analysis unavailable',
          statusReason: `OpenRouter (${model}) returned an empty completion response. Local fallback used.`,
        });
      }

      const parsedJson = parseModelJsonText(rawText, `OpenRouter (${model})`);
      const validated = validateStructuredDebriefOutput(parsedJson);

      const meta: DebriefAIAnalysisMeta = {
        source: 'openrouter',
        provider: 'openrouter',
        model:
          typeof data.model === 'string' && data.model.trim()
            ? data.model.trim()
            : model,
        generatedAt: new Date().toISOString(),
        fingerprint,
        statusLabel: 'AI analysis completed',
        guardrailNotice: hasOperationalQuestion ? EDUCATIONAL_REFUSAL_MESSAGE : undefined,
        structured: validated,
      };

      reflectionCache.set(fingerprint, meta);
      return meta;
    } catch (err) {
      const msg =
        err instanceof Error && err.name === 'AbortError'
          ? `OpenRouter request timed out after ${Math.round(timeoutMs / 1000)}s.`
          : err instanceof Error
            ? err.message
            : 'OpenRouter network error.';

      return buildLocalFallbackMeta({
        input,
        fingerprint,
        statusLabel: 'AI analysis unavailable',
        statusReason: `${msg} Local rule-based fallback used.`,
        guardrailNotice: hasOperationalQuestion ? EDUCATIONAL_REFUSAL_MESSAGE : undefined,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  static async testConnection(): Promise<AITestConnectionResult> {
    const cfg = getServerConfig();
    const start = Date.now();

    if (cfg.aiProvider !== 'openrouter') {
      return {
        ok: false,
        provider: cfg.aiProvider,
        model: cfg.aiModel,
        configured: cfg.aiConfigured,
        mode: 'fallback',
        responseTimeMs: Date.now() - start,
        message: `AI_PROVIDER is "${cfg.aiProvider}" rather than openrouter.`,
      };
    }

    if (!cfg.openrouterApiKey) {
      return {
        ok: false,
        provider: 'openrouter',
        model: cfg.openrouterModel,
        configured: false,
        mode: 'fallback',
        responseTimeMs: Date.now() - start,
        message: 'OPENROUTER_API_KEY is missing; local rule-based fallback is active.',
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);

    try {
      const response = await fetch(`${cfg.openrouterBaseUrl}/chat/completions`, {
        method: 'POST',
        headers: buildOpenRouterHeaders(cfg),
        signal: controller.signal,
        body: JSON.stringify({
          model: cfg.openrouterModel,
          temperature: 0,
          max_tokens: 40,
          reasoning: { enabled: false },
          messages: [{ role: 'user', content: 'Reply with JSON: {"ok": true}' }],
        }),
      });

      const elapsed = Date.now() - start;
      if (!response.ok) {
        let errDetail = `HTTP ${response.status}`;
        try {
          const j = (await response.json()) as { error?: { message?: string } };
          if (j?.error?.message) errDetail = `HTTP ${response.status}: ${j.error.message}`;
        } catch {
          // ignore
        }
        return {
          ok: false,
          provider: 'openrouter',
          model: cfg.openrouterModel,
          configured: true,
          mode: 'fallback',
          responseTimeMs: elapsed,
          message: 'OpenRouter connection test failed; local rule fallback remains active.',
          error: errDetail,
        };
      }

      const payload = (await response.json()) as { model?: string };
      return {
        ok: true,
        provider: 'openrouter',
        model:
          typeof payload.model === 'string' && payload.model.trim()
            ? payload.model.trim()
            : cfg.openrouterModel,
        configured: true,
        mode: 'openrouter',
        responseTimeMs: elapsed,
        message: 'OpenRouter connection verified.',
      };
    } catch (err) {
      const elapsed = Date.now() - start;
      const errMsg =
        err instanceof Error && err.name === 'AbortError'
          ? 'Connection test timed out after 15s.'
          : err instanceof Error
            ? err.message
            : 'Network failure reaching OpenRouter.';
      return {
        ok: false,
        provider: 'openrouter',
        model: cfg.openrouterModel,
        configured: true,
        mode: 'fallback',
        responseTimeMs: elapsed,
        message: 'OpenRouter unreachable; local rule fallback remains active.',
        error: errMsg,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
