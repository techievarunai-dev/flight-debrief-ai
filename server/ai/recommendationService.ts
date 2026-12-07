import { AIRecommendationResult } from '../../src/types';
import { getServerConfig } from '../env';
import { checkAndRecordAiRateLimit } from '../rateLimiter';
import {
  getCachedRecommendationInDB,
  loadSharedState,
  saveCachedRecommendationInDB,
} from '../repository';
import { buildFallbackRecommendations } from './fallbackProvider';
import { geminiProvider } from './geminiProvider';
import {
  EDUCATIONAL_REFUSAL_MESSAGE,
  isOperationalGuidanceRequest,
  validateAndSanitizeAIOutput,
} from './guardrails';
import { openrouterProvider } from './openrouterProvider';
import { AIProvider, AIProviderError } from './providerUtils';

const PROVIDERS: Record<string, AIProvider> = {
  gemini: geminiProvider,
  openrouter: openrouterProvider,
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

  // Refuse operational cockpit/clearance questions immediately before calling any LLM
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

  // Return cached AI recommendations when fingerprint matches (avoids repeat API calls)
  const cached = await getCachedRecommendationInDB(studentId);
  const cacheMatchesActiveConfig =
    cached &&
    cached.fingerprint === fingerprint &&
    (!cfg.aiConfigured ||
      (cached.source === cfg.aiProvider &&
        (cached.model === cfg.aiModel || cfg.aiModel === 'openrouter/free')));

  if (cacheMatchesActiveConfig && !forceRegenerate && !focusQuestion) {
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

  const activeApiKey =
    cfg.aiProvider === 'openrouter' ? cfg.openrouterApiKey : cfg.geminiApiKey;

  if (!activeApiKey) {
    const envKeyName =
      cfg.aiProvider === 'openrouter' ? 'OPENROUTER_API_KEY' : 'GEMINI_API_KEY';
    const fallback = buildFallbackRecommendations({
      studentId,
      approvedDebriefs,
      reviewedTopicIds,
      fingerprint,
      statusReason: `${envKeyName} is not configured on the server; using local rule-based fallback.`,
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
    return buildFallbackRecommendations({
      studentId,
      approvedDebriefs,
      reviewedTopicIds,
      fingerprint,
      statusReason: rateCheck.reason ?? 'AI rate limit exceeded; using local fallback.',
    });
  }

  try {
    const providerResult = await provider.generateStructuredRecommendations(
      {
        studentCallsign: `${student.callsignId} (Demo)`,
        trainingStage: student.trainingStage,
        approvedDebriefs,
        reviewedTopicIds,
        focusQuestion: focusQuestion?.trim() || undefined,
      },
      {
        apiKey: activeApiKey,
        model: cfg.aiModel,
        baseUrl: cfg.openrouterBaseUrl,
        siteUrl: cfg.openrouterSiteUrl,
        appName: cfg.openrouterAppName,
      }
    );

    const effectiveModel = providerResult.resolvedModel || cfg.aiModel;

    const validated = validateAndSanitizeAIOutput({
      raw: providerResult.payload,
      studentId,
      provider: provider.id,
      model: effectiveModel,
      fingerprint,
      allowedDebriefIds: approvedDebriefs.map((d) => d.id),
    });

    const aiResult: AIRecommendationResult = {
      ...validated,
      source: provider.id === 'openrouter' ? 'openrouter' : 'gemini',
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

    // Protect existing valid live AI cache from being overwritten by a transient error fallback
    const hasLiveAiCache =
      cached && cached.source !== 'fallback' && cached.fingerprint === fingerprint;
    if (!hasLiveAiCache) {
      await saveCachedRecommendationInDB(fallback);
    }
    return fallback;
  }
}
