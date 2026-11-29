import { STUDY_TOPICS } from '../data/studyTopics';
import {
  FlightDebrief,
  LEARNING_CATEGORIES,
  LearningCategory,
  StudyTopic,
} from '../types';

export interface CategoryGapSummary {
  category: LearningCategory;
  difficultyMentions: number;
  instructorMentions: number;
  totalOccurrences: number;
  contributingDebriefIds: string[];
  latestFlightDate: string | null;
  topTopics: StudyTopic[];
}

export interface TimelinePoint {
  debriefId: string;
  flightDate: string;
  exercise: string;
  difficultyCount: number;
  strengthsCount: number;
  status: FlightDebrief['status'];
  mainCategory: LearningCategory;
}

export interface RecommendedTopicMatch {
  topic: StudyTopic;
  matchScore: number;
  reasons: string[];
  sourceDebriefIds: string[];
}

export interface StudentAnalyticsResult {
  totalDebriefs: number;
  completedDebriefs: number;
  pendingCount: number;
  returnedCount: number;
  approvedCount: number;
  draftCount: number;
  categorySummaries: CategoryGapSummary[];
  recurringGaps: CategoryGapSummary[];
  timeline: TimelinePoint[];
  recommendedTopics: RecommendedTopicMatch[];
  recentStrengths: { text: string; flightDate: string; debriefId: string }[];
  recentInstructorFeedback: {
    instructorName: string;
    flightDate: string;
    exercise: string;
    observations: string;
    corrections: string;
    debriefId: string;
    status: FlightDebrief['status'];
  }[];
  narrativeInsight: string;
}

export function computeStudentAnalytics(
  studentDebriefs: FlightDebrief[]
): StudentAnalyticsResult {
  const sortedAsc = [...studentDebriefs].sort((a, b) =>
    a.flightDate.localeCompare(b.flightDate)
  );
  const sortedDesc = [...sortedAsc].reverse();

  const pendingCount = studentDebriefs.filter((d) => d.status === 'PENDING_REVIEW').length;
  const returnedCount = studentDebriefs.filter((d) => d.status === 'RETURNED_FOR_CHANGES').length;
  const approvedCount = studentDebriefs.filter((d) => d.status === 'APPROVED').length;
  const draftCount = studentDebriefs.filter((d) => d.status === 'DRAFT').length;
  const submittedSortedAsc = sortedAsc.filter((d) => d.status !== 'DRAFT');
  const submittedSortedDesc = sortedDesc.filter((d) => d.status !== 'DRAFT');
  const completedDebriefs = submittedSortedDesc.length;

  const categoryMap = new Map<
    LearningCategory,
    {
      difficultyMentions: number;
      instructorMentions: number;
      debriefIds: Set<string>;
      latestDate: string | null;
    }
  >();

  for (const cat of LEARNING_CATEGORIES) {
    categoryMap.set(cat, {
      difficultyMentions: 0,
      instructorMentions: 0,
      debriefIds: new Set<string>(),
      latestDate: null,
    });
  }

  const topicScores = new Map<
    string,
    { score: number; reasons: Set<string>; debriefIds: Set<string> }
  >();

  const bumpTopic = (topicId: string, weight: number, reason: string, debriefId: string) => {
    const existing = topicScores.get(topicId) ?? {
      score: 0,
      reasons: new Set<string>(),
      debriefIds: new Set<string>(),
    };
    existing.score += weight;
    existing.reasons.add(reason);
    existing.debriefIds.add(debriefId);
    topicScores.set(topicId, existing);
  };

  const recentStrengths: { text: string; flightDate: string; debriefId: string }[] = [];
  const recentInstructorFeedback: StudentAnalyticsResult['recentInstructorFeedback'] = [];

  for (const debrief of submittedSortedDesc) {
    // Student-reported difficulties by category
    for (const diff of debrief.report.difficultiesExperienced) {
      const cat = diff.category ?? debrief.mainCategory;
      const entry = categoryMap.get(cat);
      if (entry) {
        entry.difficultyMentions += 1;
        entry.debriefIds.add(debrief.id);
        if (!entry.latestDate || debrief.flightDate > entry.latestDate) {
          entry.latestDate = debrief.flightDate;
        }
      }
    }

    // System-suggested concepts from debrief
    for (const ref of debrief.report.conceptsToRevise) {
      bumpTopic(
        ref.topicId,
        debrief.status === 'APPROVED' ? 3 : debrief.status === 'RETURNED_FOR_CHANGES' ? 3 : 2,
        `Flagged in ${debrief.flightDate} (${debrief.exercise})`,
        debrief.id
      );
    }

    // Instructor-recommended topics & official observations (for Approved or Returned)
    if (
      debrief.instructorReview &&
      (debrief.status === 'APPROVED' || debrief.status === 'RETURNED_FOR_CHANGES')
    ) {
      if (debrief.instructorReview.recommendedTopics.length > 0) {
        for (const topicId of debrief.instructorReview.recommendedTopics) {
          const topic = STUDY_TOPICS.find((t) => t.id === topicId);
          if (topic) {
            const entry = categoryMap.get(topic.category);
            if (entry) {
              entry.instructorMentions += 1;
              entry.debriefIds.add(debrief.id);
              if (!entry.latestDate || debrief.flightDate > entry.latestDate) {
                entry.latestDate = debrief.flightDate;
              }
            }
            bumpTopic(
              topic.id,
              debrief.status === 'APPROVED' ? 5 : 4,
              `Recommended by ${debrief.instructorReview.instructorName} (${debrief.flightDate})`,
              debrief.id
            );
          }
        }
      } else if (
        debrief.instructorReview.observations.trim() ||
        debrief.instructorReview.misunderstandingsCorrected.trim()
      ) {
        const entry = categoryMap.get(debrief.mainCategory);
        if (entry) {
          entry.instructorMentions += 1;
          entry.debriefIds.add(debrief.id);
          if (!entry.latestDate || debrief.flightDate > entry.latestDate) {
            entry.latestDate = debrief.flightDate;
          }
        }
      }

      if (
        debrief.instructorReview.observations.trim() ||
        debrief.instructorReview.returnComment?.trim()
      ) {
        recentInstructorFeedback.push({
          instructorName: debrief.instructorReview.instructorName,
          flightDate: debrief.flightDate,
          exercise: debrief.exercise,
          observations:
            debrief.status === 'RETURNED_FOR_CHANGES'
              ? debrief.instructorReview.returnComment || debrief.instructorReview.observations
              : debrief.instructorReview.observations,
          corrections: debrief.instructorReview.misunderstandingsCorrected,
          debriefId: debrief.id,
          status: debrief.status,
        });
      }
    }

    // Strengths
    for (const st of debrief.report.whatWentWell) {
      if (recentStrengths.length < 6) {
        recentStrengths.push({
          text: st.text,
          flightDate: debrief.flightDate,
          debriefId: debrief.id,
        });
      }
    }
  }

  const categorySummaries: CategoryGapSummary[] = LEARNING_CATEGORIES.map((category) => {
    const raw = categoryMap.get(category)!;
    const totalOccurrences = raw.debriefIds.size;
    const catTopics = STUDY_TOPICS.filter((t) => t.category === category);
    return {
      category,
      difficultyMentions: raw.difficultyMentions,
      instructorMentions: raw.instructorMentions,
      totalOccurrences,
      contributingDebriefIds: Array.from(raw.debriefIds),
      latestFlightDate: raw.latestDate,
      topTopics: catTopics,
    };
  }).sort((a, b) => {
    if (b.totalOccurrences !== a.totalOccurrences) {
      return b.totalOccurrences - a.totalOccurrences;
    }
    return b.difficultyMentions + b.instructorMentions - (a.difficultyMentions + a.instructorMentions);
  });

  const recurringGaps = categorySummaries.filter(
    (c) => c.totalOccurrences >= 2 || c.difficultyMentions + c.instructorMentions >= 2
  );

  const timeline: TimelinePoint[] = submittedSortedAsc.map((d) => ({
    debriefId: d.id,
    flightDate: d.flightDate,
    exercise: d.exercise,
    difficultyCount: d.report.difficultiesExperienced.length,
    strengthsCount: d.report.whatWentWell.length,
    status: d.status,
    mainCategory: d.mainCategory,
  }));

  const recommendedTopics: RecommendedTopicMatch[] = Array.from(topicScores.entries())
    .map(([topicId, data]) => {
      const topic = STUDY_TOPICS.find((t) => t.id === topicId);
      if (!topic) return null;
      return {
        topic,
        matchScore: data.score,
        reasons: Array.from(data.reasons),
        sourceDebriefIds: Array.from(data.debriefIds),
      };
    })
    .filter((item): item is RecommendedTopicMatch => item !== null)
    .sort((a, b) => b.matchScore - a.matchScore);

  let narrativeInsight =
    'Start your first flight debrief to see recurring learning themes and study recommendations.';

  if (submittedSortedDesc.length > 0) {
    const top = categorySummaries[0];
    if (top && top.totalOccurrences >= 2) {
      narrativeInsight = `${top.category} has appeared in ${top.totalOccurrences} recent submitted debriefs (${top.difficultyMentions} student-reported difficulty note${top.difficultyMentions === 1 ? '' : 's'}, ${top.instructorMentions} instructor recommendation${top.instructorMentions === 1 ? '' : 's'}). Consider revising ${top.category.toLowerCase()} concepts before your next lesson.`;
    } else if (top && top.difficultyMentions + top.instructorMentions > 0) {
      narrativeInsight = `${top.category} was highlighted in your recent flight reflection. Reviewing the matched study cards can reinforce this topic ahead of your next briefing.`;
    } else {
      narrativeInsight = `You have ${submittedSortedDesc.length} submitted debrief${submittedSortedDesc.length === 1 ? '' : 's'}. Keep recording specific reflections and instructor feedback to surface clear learning trends.`;
    }
  } else if (draftCount > 0) {
    narrativeInsight = `You have ${draftCount} draft debrief${draftCount === 1 ? '' : 's'}. Submit your draft for instructor review to include it in your learning indicators.`;
  }

  return {
    totalDebriefs: studentDebriefs.length,
    completedDebriefs,
    pendingCount,
    returnedCount,
    approvedCount,
    draftCount,
    categorySummaries,
    recurringGaps,
    timeline,
    recommendedTopics,
    recentStrengths,
    recentInstructorFeedback,
    narrativeInsight,
  };
}
