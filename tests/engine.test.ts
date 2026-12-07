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

describe('Phase 1: VOR Bugs B1-B6 & B9 Reproduction + Pipeline Stages', () => {
  const vorTranscript: ConversationTurn[] = [
    {
      id: 't4',
      speaker: 'STUDENT',
      text: 'So I just got confused in between uh.',
      timestamp: '2026-12-07T10:00:00.000Z',
      inputMode: 'voice',
    },
    {
      id: 't6',
      speaker: 'STUDENT',
      text: 'As I said earlier, VOR radius is somewhat difficult.',
      timestamp: '2026-12-07T10:01:00.000Z',
      inputMode: 'voice',
    },
    {
      id: 't8',
      speaker: 'STUDENT',
      text: 'On the improving side, I am not sure that I have I got a better stability.',
      timestamp: '2026-12-07T10:02:00.000Z',
      inputMode: 'voice',
    },
    {
      id: 't12',
      speaker: 'STUDENT',
      text: 'as I said VOR only got mistakes and my instructor also like is shared feedback regarding.',
      timestamp: '2026-12-07T10:03:00.000Z',
      inputMode: 'voice',
    },
  ];

  it('B1-B6: fixes uncertain strength, diversion leak, generic gap, fillers, VOR radius ASR, and T12 duplication', () => {
    const { report } = generateStructuredReport({
      exercise: 'VOR Radial Intercepts & Diversion',
      transcript: vorTranscript,
    });

    // B1: T8 is uncertain, must NOT be in What Went Well or summary strengths
    expect(report.whatWentWell).toHaveLength(0);
    expect(report.studentReflectionSummary).not.toMatch(/better stability/i);

    // B2: Diversion from exercise title must NOT produce Cross-Country or Dead Reckoning
    expect(
      report.conceptsToRevise.some(
        (c) => c.topicId === 'nav-flight-planning' || c.topicId === 'nav-dead-reckoning'
      )
    ).toBe(false);
    expect(report.conceptsToRevise.map((c) => c.topicId)).toEqual(['nav-vor-radials']);

    // B3: Specific topic gap ("VOR radial intercept"), citing turns, not generic Air Navigation
    expect(report.potentialLearningGaps).toHaveLength(1);
    expect(report.potentialLearningGaps[0].text).toMatch(/VOR radial intercept/i);
    expect(report.potentialLearningGaps[0].text).toMatch(/Turn #1/);
    expect(report.potentialLearningGaps[0].text).toMatch(/Turn #2/);
    expect(report.potentialLearningGaps[0].text).toMatch(/Turn #4/);

    // B4 & B5: Cleaned text has "radial", no "uh", no stutters (rawText preserves original for "view raw")
    const cleanedReportText = [
      report.studentReflectionSummary,
      ...report.whatWentWell.map((w) => w.text),
      ...report.difficultiesExperienced.map((d) => d.text),
      ...report.potentialLearningGaps.map((g) => g.text),
      ...report.conceptsToRevise.map((c) => `${c.title} ${c.reason}`),
    ].join(' ');
    expect(cleanedReportText).toMatch(/VOR radial/i);
    expect(cleanedReportText).not.toMatch(/\buh\b/i);
    expect(cleanedReportText).not.toMatch(/VOR radius/i);
    expect(cleanedReportText).not.toMatch(/I have I got/i);

    // B6: T12 appears once (as difficulty), NOT as recalled instructor feedback (since no feedback substance)
    expect(report.studentRecalledInstructorNotes).toBe('');
    const t12DiffCount = report.difficultiesExperienced.filter(
      (d) => d.sourceTurnId === 't12'
    ).length;
    expect(t12DiffCount).toBe(1);
  });

  it('B9: asks what specifically was difficult and what the instructor said when vague', () => {
    const reply = generateNextCompanionReply(
      vorTranscript,
      'en-IN',
      'VOR Radial Intercepts & Diversion'
    );
    expect(reply.text).toMatch(/what exactly happened|what.*difficult|what did your instructor/i);
  });

  it('Pipeline stages normalise ICAO numbers/fillers/self-corrections, split mixed statements, scrub PII, handle contradictions, and detect SAFETY_FLAG', async () => {
    const {
      normaliseTranscriptTurn,
      segmentStatements,
      classifyStatement,
    } = await import('../src/engine/nlpPipeline');

    const norm1 = normaliseTranscriptTurn(
      'I flew zero niner zero at two thousand five hundred feet on O B S, no wait, I meant heading 180 and check see D I.'
    );
    expect(norm1.appliedSelfCorrection).toBe(true);
    expect(norm1.cleaned).toContain('180');
    expect(norm1.cleaned).toContain('CDI');

    const normIcao = normaliseTranscriptTurn(
      'Heading zero niner zero at two thousand five hundred feet, call 9876543210.'
    );
    expect(normIcao.cleaned).toContain('090');
    expect(normIcao.cleaned).toContain('2500 feet');
    expect(normIcao.piiRedacted).toBe(true);
    expect(normIcao.cleaned).not.toContain('9876543210');

    const segs = segmentStatements('The intercept was good but I lost orientation after.');
    expect(segs).toHaveLength(2);
    expect(classifyStatement(segs[0], 't1', 1).label).toBe('STRENGTH');
    expect(classifyStatement(segs[1], 't1', 1).label).toBe('DIFFICULTY');

    expect(classifyStatement('I ate pizza yesterday', 't2', 2).label).toBe('OFF_TOPIC');
    expect(
      classifyStatement('We had a near miss near the runway threshold and felt fatigued.', 't3', 3).label
    ).toBe('SAFETY_FLAG');

    const contradictionRep = generateStructuredReport({
      exercise: 'Circuits',
      transcript: [
        { id: 'c1', speaker: 'STUDENT', text: 'My landing was smooth and steady.', timestamp: '2026-12-07T10:00:00Z' },
        { id: 'c2', speaker: 'STUDENT', text: 'Actually landing was rough and I bounced hard.', timestamp: '2026-12-07T10:01:00Z' },
      ],
    });
    expect(contradictionRep.report.whatWentWell).toHaveLength(0);
    expect(contradictionRep.report.difficultiesExperienced.length).toBeGreaterThanOrEqual(1);
  });

  it('Circuits & Crosswind Landings 7-turn scenario: neutral METAR, suspected factors, emotion separation, deduplicated count, no repeat revision question', () => {
    const scenarioTurns: ConversationTurn[] = [
      {
        id: 's1',
        speaker: 'STUDENT',
        text: 'Touchdown and flare were difficult and I felt the landing was bad.',
        timestamp: '2026-12-07T10:00:00Z',
      },
      {
        id: 's2',
        speaker: 'STUDENT',
        text: 'I think the mistake is on my side.',
        timestamp: '2026-12-07T10:01:00Z',
      },
      {
        id: 's3',
        speaker: 'STUDENT',
        text: 'My instructor said I flared too early and drifted off centerline.',
        timestamp: '2026-12-07T10:02:00Z',
      },
      {
        id: 's4',
        speaker: 'STUDENT',
        text: 'I want to revise crosswind landing technique before my next flight.',
        timestamp: '2026-12-07T10:03:00Z',
      },
      {
        id: 's5',
        speaker: 'STUDENT',
        text: 'The weather was fine. I had checked the METAR and everything seemed normal.',
        timestamp: '2026-12-07T10:04:00Z',
      },
      {
        id: 's6',
        speaker: 'STUDENT',
        text: 'I already told you that.',
        timestamp: '2026-12-07T10:05:00Z',
      },
      {
        id: 's7',
        speaker: 'STUDENT',
        text: 'When the aircraft bounced, I felt frustrated and panicked.',
        timestamp: '2026-12-07T10:06:00Z',
      },
    ];

    const { report, safetyFlagged } = generateStructuredReport({
      exercise: 'Circuits & Crosswind Landings',
      transcript: scenarioTurns,
    });

    expect(safetyFlagged).toBe(false);
    expect(report.studentResponseCount).toBe(7);
    expect(report.studentReflectionSummary).toContain('7 response(s)');

    // Neutral METAR turn must NOT generate Meteorology gaps or recommendations
    const metGaps = report.potentialLearningGaps.filter((g) => g.category === 'Meteorology');
    const metRecs = report.conceptsToRevise.filter((r) => r.category === 'Meteorology');
    expect(metGaps).toHaveLength(0);
    expect(metRecs).toHaveLength(0);

    // Emotion ("I felt frustrated and panicked") separated from technical gaps/difficulties
    expect(report.emotionalReflections?.length).toBe(1);
    expect(report.emotionalReflections?.[0]).toMatch(/frustrated and panicked/i);
    expect(
      report.difficultiesExperienced.some((d) => /frustrated and panicked/i.test(d.text))
    ).toBe(false);

    // Vague self-blame ("the mistake is on my side") must NOT produce a technical gap
    expect(
      report.potentialLearningGaps.some((g) => /mistake is on my side/i.test(g.text))
    ).toBe(false);

    // Next companion reply after s1 asks contributing factors, never repeats revision question after s4/s6
    const afterS1 = generateNextCompanionReply(
      [scenarioTurns[0]],
      'en-IN',
      'Circuits & Crosswind Landings'
    );
    expect(afterS1.questionId).toBe('clarify-factors');
    expect(afterS1.text).toMatch(/contributed to the difficulty/i);

    const afterS6 = generateNextCompanionReply(
      scenarioTurns.slice(0, 6),
      'en-IN',
      'Circuits & Crosswind Landings'
    );
    expect(afterS6.questionId).not.toBe('core-revision');
    expect(afterS6.questionId).not.toBe('clarify-met');
  });
});
