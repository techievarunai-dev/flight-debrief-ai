import { describe, expect, it } from 'vitest';
import { createSeedSnapshot } from '../src/data/seedData';
import { computeStudentAnalytics } from '../src/engine/analyticsEngine';
import {
  analyzeStudentTurn,
  detectCategoriesInText,
  generateNextCompanionReply,
  generateStructuredReport,
  getOpeningPrompt,
} from '../src/engine/debriefEngine';
import { formatRecognitionError } from '../src/services/speechService';
import { validateImportedSnapshot } from '../src/storage/db';
import { ConversationTurn } from '../src/types';

describe('Local Rule-Based Debrief Intelligence Engine', () => {
  it('detects all five aviation learning categories accurately', () => {
    expect(detectCategoriesInText('Struggled with VOR radial and wind drift')).toContain(
      'Air Navigation'
    );
    expect(detectCategoriesInText('Checking QNH and METAR visibility in haze')).toContain(
      'Meteorology'
    );
    expect(detectCategoriesInText('Missed ATC clearance readback and squawk code')).toContain(
      'Air Regulations'
    );
    expect(detectCategoriesInText('Rushed downwind BUMPFICH checklist and HASELL')).toContain(
      'Flight Procedures'
    );
    expect(detectCategoriesInText('Bounced during landing flare and lost altitude in steep turn')).toContain(
      'Aircraft Handling'
    );
  });

  it('distinguishes positives, difficulties, and negated phrases without hallucinating', () => {
    const analysis = analyzeStudentTurn(
      'My HASELL checks went well, but I lost 150 ft during the steep turn. No problem with radio calls.'
    );
    expect(analysis.signals.positives.length).toBeGreaterThanOrEqual(2);
    expect(analysis.signals.difficulties.length).toBe(1);
    expect(analysis.signals.difficulties[0]).toContain('lost 150 ft');
  });

  it('returns exact required opening prompt in English and localized options for Indian languages', () => {
    expect(getOpeningPrompt('en-IN').text).toBe(
      "Welcome back! Let's reflect on your flight. Tell me which exercises or manoeuvres you practised today."
    );
    expect(getOpeningPrompt('hi-IN').englishSubtitle).toContain('Welcome back!');
    expect(getOpeningPrompt('ta-IN').englishSubtitle).toContain('Welcome back!');
    expect(getOpeningPrompt('te-IN').englishSubtitle).toContain('Welcome back!');
  });

  it('never repeats follow-up questions across a multi-turn debrief', () => {
    const transcript: ConversationTurn[] = [
      {
        id: 'ai-0',
        speaker: 'AI',
        text: getOpeningPrompt('en-IN').text,
        timestamp: new Date().toISOString(),
        questionId: 'opening',
      },
    ];

    const studentMessages = [
      'I practised cross-country navigation and had trouble with wind drift.',
      'Updating ETAs at checkpoints was tough.',
      'My FREDA checks went smoothly though.',
      'My instructor advised pre-drawing 10-minute timing marks.',
      'I want to revise dead reckoning before next lesson.',
    ];

    const askedIds: string[] = ['opening'];
    for (let i = 0; i < studentMessages.length; i++) {
      transcript.push({
        id: `stu-${i}`,
        speaker: 'STUDENT',
        text: studentMessages[i],
        timestamp: new Date().toISOString(),
        inputMode: 'text',
      });
      const reply = generateNextCompanionReply(
        transcript,
        'en-IN',
        'Cross-Country Navigation'
      );
      if (reply.questionId !== 'wrap-up') {
        expect(askedIds).not.toContain(reply.questionId);
      }
      askedIds.push(reply.questionId);
      transcript.push({
        id: `ai-${i + 1}`,
        speaker: 'AI',
        text: reply.text,
        timestamp: new Date().toISOString(),
        questionId: reply.questionId,
      });
    }
  });

  it('captures "difficulty with VOR radial intercepts" cleanly into Air Navigation gaps and study topics', () => {
    const transcript: ConversationTurn[] = [
      {
        id: 't1',
        speaker: 'AI',
        text: getOpeningPrompt('en-IN').text,
        timestamp: new Date().toISOString(),
        questionId: 'opening',
      },
      {
        id: 't2',
        speaker: 'STUDENT',
        text: 'I had difficulty with VOR radial intercepts and choosing the inbound OBS course.',
        timestamp: new Date().toISOString(),
        inputMode: 'text',
      },
    ];

    const reply = generateNextCompanionReply(transcript, 'en-IN', 'VOR Radial Intercepts');
    expect(reply.questionId).toBe('clarify-nav');

    const { report, mainCategory } = generateStructuredReport({
      exercise: 'VOR Radial Intercepts',
      transcript,
    });
    expect(mainCategory).toBe('Air Navigation');
    expect(report.difficultiesExperienced.length).toBe(1);
    expect(report.difficultiesExperienced[0].text).toContain('difficulty with VOR radial intercepts');
    expect(report.potentialLearningGaps.length).toBeGreaterThanOrEqual(1);
    expect(report.conceptsToRevise.some((c) => c.topicId === 'nav-vor-radials')).toBe(true);
  });

  it('generates a traceable structured report strictly grounded in student turns', () => {
    const transcript: ConversationTurn[] = [
      {
        id: 't1',
        speaker: 'AI',
        text: getOpeningPrompt('en-IN').text,
        timestamp: new Date().toISOString(),
        questionId: 'opening',
      },
      {
        id: 't2',
        speaker: 'STUDENT',
        text: 'My downwind checks were confident, but I bounced during landing flare in crosswind.',
        timestamp: new Date().toISOString(),
        inputMode: 'voice',
      },
    ];

    const { report, mainCategory } = generateStructuredReport({
      exercise: 'Circuits & Crosswind Landings',
      transcript,
    });

    expect(mainCategory).toBe('Aircraft Handling');
    expect(report.whatWentWell[0].source).toBe('STUDENT');
    expect(report.whatWentWell[0].sourceTurnNumber).toBe(2);
    expect(report.difficultiesExperienced[0].source).toBe('STUDENT');
    expect(report.potentialLearningGaps.every((g) => g.source === 'SYSTEM')).toBe(true);
    expect(report.conceptsToRevise.some((c) => c.topicId === 'hand-approach-flare')).toBe(
      true
    );
  });
});

describe('Analytics Engine, Validation & Speech Helpers', () => {
  it('computes recurring learning gaps and contributing debrief IDs accurately', () => {
    const seed = createSeedSnapshot();
    const aaravDebriefs = seed.debriefs.filter((d) => d.studentId === 'stu-1');
    const analytics = computeStudentAnalytics(aaravDebriefs);

    expect(analytics.totalDebriefs).toBe(6);
    expect(analytics.approvedCount).toBe(3);
    expect(analytics.pendingCount).toBe(1);
    expect(analytics.returnedCount).toBe(1);
    expect(analytics.draftCount).toBe(1);

    const nav = analytics.categorySummaries.find((c) => c.category === 'Air Navigation');
    expect(nav).toBeDefined();
    expect(nav!.totalOccurrences).toBeGreaterThanOrEqual(3);
    expect(nav!.contributingDebriefIds.length).toBeGreaterThanOrEqual(3);
  });

  it('validates imported JSON snapshots and rejects malformed data', () => {
    const seed = createSeedSnapshot();
    expect(validateImportedSnapshot(seed).ok).toBe(true);
    expect(validateImportedSnapshot(null).ok).toBe(false);
    expect(validateImportedSnapshot({ students: [], instructors: [], debriefs: [] }).ok).toBe(
      false
    );
  });

  it('returns clear human-readable speech error messages for permission and no-speech states', () => {
    expect(formatRecognitionError('not-allowed', 'en-IN')).toContain('Microphone access');
    expect(formatRecognitionError('no-speech', 'en-IN')).toContain('No speech');
  });
});
