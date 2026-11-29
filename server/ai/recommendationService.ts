import { AIRecommendationResult } from '../../src/types';
import { getServerConfig } from '../env';
import { checkAndRecordAiRateLimit } from '../rateLimiter';
import {
  getCachedRecommendationInDB,
  loadSharedState,
  saveCachedRecommendationInDB,
} from '../repository';
import { buildFallbackRecommendations } from './fallbackProvider';
import { AIProvider, AIProviderError, geminiProvider } from './geminiProvider';
import {
  EDUCATIONAL_REFUSAL_MESSAGE,
  isOperationalGuidanceRequest,
  validateAndSanitizeAIOutput,
} from './guardrails';

const PROVIDERS: Record<string, AIProvider> = {
  gemini: geminiProvider,
};

export function computeApprovedDebriefsFingerprint(
  approvedDebriefs: { id: string; updatedAt: string }[]
): string {
  if (approvedDebriefs.length === 0) return 'empty';
  return [...approvedDebriefs]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((d) => `${d.id}@${d.updatedAt}`)
    .join('|');
}

export async function getOrGenerateRecommendations(params: {
  studentId: string;
  forceRegenerate?: boolean;
  focusQuestion?: string;
  clientIp?: string;
}): Promise<AIRecommendationResult> {
  const { studentId, forceRegenerate = false, focusQuestion, clientIp = 'local' } = params;
  const cfg = getServerConfig();

  const state = await loadSharedState();
  const student = state.students.find((s) => s.id === studentId);
  if (!student) {
    throw new Error(`Unknown demo student ID: ${studentId}`);
  }

  const approvedDebriefs = state.debriefs.filter(
    (d) => d.studentId === studentId && d.status === 'APPROVED'
  );
  const reviewedTopicIds = state.studyProgress[studentId]?.reviewedTopicIds ?? [];
  const fingerprint = computeApprovedDebriefsFingerprint(approvedDebriefs);

  // Phase 6 Guardrail: Refuse operational cockpit/clearance questions immediately
  if (isOperationalGuidanceRequest(focusQuestion)) {
    const cached = await getCachedRecommendationInDB(studentId);
    if (cached && cached.fingerprint === fingerprint) {
      return {
        ...cached,
        guardrail_notice: EDUCATIONAL_REFUSAL_MESSAGE,
      };
    }
    return buildFallbackRecommendations({
      studentId,
      approvedDebriefs,
      reviewedTopicIds,
      fingerprint,
      statusReason: 'Operational guidance request blocked by educational safety guardrail.',
      guardrailNotice: EDUCATIONAL_REFUSAL_MESSAGE,
    });
  }

  // Return cached recommendations when available and fresh (never waste API calls on dashboard re-renders)
  const cached = await getCachedRecommendationInDB(studentId);
  if (cached && !forceRegenerate && !focusQuestion && cached.fingerprint === fingerprint) {
    return cached;
  }

  // No approved debriefs yet -> return honest empty-evidence guidance without calling external AI
  if (approvedDebriefs.length === 0) {
    const emptyResult = buildFallbackRecommendations({
      studentId,
      approvedDebriefs: [],
      reviewedTopicIds,
      fingerprint,
      statusReason: 'No instructor-approved debriefs available yet for analysis.',
    });
    await saveCachedRecommendationInDB(emptyResult);
    return emptyResult;
  }

  const provider = PROVIDERS[cfg.aiProvider];
  if (!provider) {
    const fallback = buildFallbackRecommendations({
      studentId,
      approvedDebriefs,
      reviewedTopicIds,
      fingerprint,
      statusReason: `Configured AI provider "${cfg.aiProvider}" is unsupported; using local rule-based fallback.`,
    });
    await saveCachedRecommendationInDB(fallback);
    return fallback;
  }

  if (cfg.aiProvider === 'gemini' && !cfg.geminiApiKey) {
    const fallback = buildFallbackRecommendations({
      studentId,
      approvedDebriefs,
      reviewedTopicIds,
      fingerprint,
      statusReason: 'GEMINI_API_KEY is not configured on the server; using local rule-based fallback.',
    });
    await saveCachedRecommendationInDB(fallback);
    return fallback;
  }

  // Enforce server-side rate limiting before hitting external AI provider
  const rateCheck = checkAndRecordAiRateLimit(
    clientIp,
    cfg.rateLimitPerMin,
    cfg.rateLimitPerDay
  );
  if (!rateCheck.allowed) {
    const fallback = buildFallbackRecommendations({
      studentId,
      approvedDebriefs,
      reviewedTopicIds,
      fingerprint,
      statusReason: rateCheck.reason ?? 'AI rate limit exceeded; using local fallback.',
    });
    return fallback;
  }

  try {
    const rawModelOutput = await provider.generateStructuredRecommendations(
      {
        studentCallsign: `${student.callsignId} (Demo)`,
        trainingStage: student.trainingStage,
        approvedDebriefs,
        reviewedTopicIds,
        focusQuestion: focusQuestion?.trim() || undefined,
      },
      {
        apiKey: cfg.geminiApiKey,
        model: cfg.aiModel,
      }
    );

    const validated = validateAndSanitizeAIOutput({
      raw: rawModelOutput,
      studentId,
      provider: provider.id,
      model: cfg.aiModel,
      fingerprint,
      allowedDebriefIds: approvedDebriefs.map((d) => d.id),
    });

    const aiResult: AIRecommendationResult = {
      ...validated,
      source: 'gemini',
    };

    await saveCachedRecommendationInDB(aiResult);
    return aiResult;
  } catch (err) {
    const reason =
      err instanceof AIProviderError
        ? err.message
        : err instanceof Error
          ? `AI validation/provider error: ${err.message}`
          : 'AI provider unavailable; using local rule-based fallback.';

    const fallback = buildFallbackRecommendations({
      studentId,
      approvedDebriefs,
      reviewedTopicIds,
      fingerprint,
      statusReason: `${reason} Returned local rule-based fallback instead.`,
    });
    // Cache fallback only if we don't already have a real AI cache for this fingerprint
    if (!cached || cached.source !== 'gemini' || cached.fingerprint !== fingerprint) {
      await saveCachedRecommendationInDB(fallback);
    }
    return fallback;
  }
}
