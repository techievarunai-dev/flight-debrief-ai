import { buildRuleBasedRecommendations } from '../../src/engine/fallbackRecommendations';
import { AIRecommendationResult, FlightDebrief } from '../../src/types';

export function buildFallbackRecommendations(params: {
  studentId: string;
  approvedDebriefs: FlightDebrief[];
  reviewedTopicIds: string[];
  fingerprint: string;
  statusReason: string;
  guardrailNotice?: string;
}): AIRecommendationResult {
  return buildRuleBasedRecommendations(params);
}
