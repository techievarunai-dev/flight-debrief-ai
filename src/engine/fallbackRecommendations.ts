import { STUDY_TOPICS } from '../data/studyTopics';
import { AIRecommendationResult, AIRecommendedTopicItem, FlightDebrief } from '../types';
import { computeStudentAnalytics } from './analyticsEngine';

export function computeApprovedFingerprint(
  approvedDebriefs: { id: string; updatedAt: string }[]
): string {
  if (approvedDebriefs.length === 0) return 'empty';
  return [...approvedDebriefs]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((d) => `${d.id}@${d.updatedAt}`)
    .join('|');
}

export function buildRuleBasedRecommendations(params: {
  studentId: string;
  approvedDebriefs: FlightDebrief[];
  reviewedTopicIds: string[];
  fingerprint?: string;
  statusReason: string;
  guardrailNotice?: string;
}): AIRecommendationResult {
  const {
    studentId,
    approvedDebriefs,
    reviewedTopicIds,
    fingerprint = computeApprovedFingerprint(approvedDebriefs),
    statusReason,
    guardrailNotice,
  } = params;

  const approvedIds = approvedDebriefs.map((d) => d.id);

  if (approvedDebriefs.length === 0) {
    return {
      student_id: studentId,
      source: 'fallback',
      provider: 'local-rule-engine',
      model: 'rule-engine-v1',
      generated_at: new Date().toISOString(),
      based_on_debrief_ids: [],
      fingerprint,
      status_reason: statusReason,
      guardrail_notice: guardrailNotice,
      summary:
        'No instructor-approved debriefs are recorded yet for this student. Once an instructor approves at least one debrief, educational recommendations grounded in those records will appear here.',
      recurring_topics: [],
      student_reported_difficulties: [],
      instructor_confirmed_observations: [],
      recommended_revision_topics: [],
      supporting_debrief_ids: [],
      suggested_recall_questions: [],
      confidence_or_evidence_notes:
        'Insufficient approved debrief evidence (0 instructor-approved records).',
    };
  }

  const analytics = computeStudentAnalytics(approvedDebriefs);

  const studentDifficulties: string[] = [];
  const instructorObservations: string[] = [];

  for (const deb of approvedDebriefs) {
    for (const diff of deb.report.difficultiesExperienced) {
      studentDifficulties.push(`${diff.text} (${deb.id}, ${deb.flightDate})`);
    }
    if (deb.instructorReview?.observations?.trim()) {
      instructorObservations.push(
        `${deb.instructorReview.instructorName} (${deb.id}, ${deb.flightDate}): ${deb.instructorReview.observations.trim()}`
      );
    }
    if (deb.instructorReview?.misunderstandingsCorrected?.trim()) {
      instructorObservations.push(
        `Clarification (${deb.id}): ${deb.instructorReview.misunderstandingsCorrected.trim()}`
      );
    }
  }

  const recurringCategories = analytics.categorySummaries
    .filter((c) => c.totalOccurrences > 0)
    .map(
      (c) =>
        `${c.category} (in ${c.totalOccurrences} approved debrief${c.totalOccurrences === 1 ? '' : 's'})`
    );

  const recommendedTopics: AIRecommendedTopicItem[] = analytics.recommendedTopics
    .slice(0, 4)
    .map((rec, index) => {
      const alreadyReviewed = reviewedTopicIds.includes(rec.topic.id);
      return {
        topic_id: rec.topic.id,
        title: rec.topic.title,
        category: rec.topic.category,
        reason: `${rec.reasons.join('; ')} — supported by approved debrief ID(s): ${rec.sourceDebriefIds.join(', ')}.`,
        short_summary: rec.topic.summary,
        study_priority: alreadyReviewed
          ? 'Foundational'
          : index === 0
            ? 'High'
            : 'Medium',
        flashcards: rec.topic.flashcards.map((f) => ({ front: f.front, back: f.back })),
      };
    });

  if (recommendedTopics.length === 0) {
    const primaryCat = approvedDebriefs[0].mainCategory;
    const defaultTopic = STUDY_TOPICS.find((t) => t.category === primaryCat) ?? STUDY_TOPICS[0];
    recommendedTopics.push({
      topic_id: defaultTopic.id,
      title: defaultTopic.title,
      category: defaultTopic.category,
      reason: `Aligned with ${primaryCat} in approved debrief ${approvedDebriefs[0].id}.`,
      short_summary: defaultTopic.summary,
      study_priority: 'Foundational',
      flashcards: defaultTopic.flashcards.map((f) => ({ front: f.front, back: f.back })),
    });
  }

  const recallQuestions = recommendedTopics
    .flatMap((t) => t.flashcards.map((fc) => fc.front))
    .slice(0, 4);

  const topCat = analytics.categorySummaries[0];
  const topicNames = recommendedTopics.slice(0, 2).map((t) => t.title).join(' and ');
  const summary =
    topCat && topCat.totalOccurrences >= 2
      ? `${topCat.category} has appeared in ${topCat.totalOccurrences} recent instructor-approved debriefs. Combined with your instructor's notes, consider revisiting ${topicNames} as educational preparation before your next ground briefing.`
      : `Based on ${approvedDebriefs.length} instructor-approved debrief${approvedDebriefs.length === 1 ? '' : 's'}, focus your educational study on ${topicNames} before your next lesson.`;

  return {
    student_id: studentId,
    source: 'fallback',
    provider: 'local-rule-engine',
    model: 'rule-engine-v1',
    generated_at: new Date().toISOString(),
    based_on_debrief_ids: approvedIds,
    fingerprint,
    status_reason: statusReason,
    guardrail_notice: guardrailNotice,
    summary,
    recurring_topics: recurringCategories,
    student_reported_difficulties: studentDifficulties.slice(0, 8),
    instructor_confirmed_observations: instructorObservations.slice(0, 8),
    recommended_revision_topics: recommendedTopics,
    supporting_debrief_ids: approvedIds,
    suggested_recall_questions: recallQuestions,
    confidence_or_evidence_notes: `Generated locally by rule-engine-v1 from ${approvedDebriefs.length} instructor-approved debrief record(s) (${approvedIds.join(', ')}). Educational revision guidance only.`,
  };
}
