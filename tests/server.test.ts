// @vitest-environment node
import fs from 'node:fs';
import { ServerResponse } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import healthHandler from '../api/health';
import stateHandler from '../api/state';
import debriefsHandler from '../api/debriefs';
import aiRecommendationsHandler from '../api/ai-recommendations';
import { ApiRequest } from '../server/httpUtils';
import { resetRateLimiterForTests } from '../server/rateLimiter';
import { loadSharedState } from '../server/repository';
import { EDUCATIONAL_REFUSAL_MESSAGE } from '../server/ai/guardrails';
import { FlightDebrief } from '../src/types';

function createMockReq(options: {
  method: string;
  url?: string;
  query?: Record<string, string>;
  body?: unknown;
  headers?: Record<string, string>;
}): ApiRequest {
  return {
    method: options.method,
    url: options.url ?? '/',
    query: options.query,
    body: options.body,
    headers: options.headers ?? {},
    socket: { remoteAddress: '127.0.0.1' },
  } as unknown as ApiRequest;
}

function createMockRes() {
  const headers: Record<string, string> = {};
  let rawBody = '';
  const res = {
    statusCode: 200,
    setHeader(name: string, value: string) {
      headers[name.toLowerCase()] = value;
    },
    end(chunk?: string | Buffer) {
      if (chunk) rawBody += chunk.toString();
    },
  } as unknown as ServerResponse;

  return {
    res,
    getStatus: () => (res as unknown as { statusCode: number }).statusCode,
    getHeaders: () => headers,
    getJson: <T = Record<string, unknown>>() => JSON.parse(rawBody) as T,
  };
}

function makeTempDbPath(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'flight-debrief-test-'));
  return path.join(dir, 'shared-demo-db.json');
}

function makeTestDebrief(id: string, overrides: Partial<FlightDebrief> = {}): FlightDebrief {
  return {
    id,
    studentId: 'stu-1',
    instructorId: 'inst-1',
    flightDate: '2026-11-29',
    aircraftType: 'Cessna 172S (VT-FDA)',
    exercise: 'Dual Steep Turns & Slow Flight',
    language: 'en-IN',
    status: 'PENDING_REVIEW',
    mainCategory: 'Aircraft Handling',
    categoriesMentioned: ['Aircraft Handling', 'Flight Procedures'],
    transcript: [
      {
        id: `${id}-t1`,
        speaker: 'STUDENT',
        text: 'Maintained altitude well, bank angle drifted slightly past 45 degrees.',
        timestamp: '2026-11-29T10:02:00.000Z',
        inputMode: 'text',
        language: 'en-IN',
        detectedCategories: ['Aircraft Handling'],
      },
    ],
    report: {
      exercisesPractised: ['Steep Turns'],
      studentReflectionSummary: 'Reasonable airspeed control; bank drifted past 50 degrees.',
      whatWentWell: [
        {
          id: `${id}-ww1`,
          text: 'Checklist discipline',
          source: 'STUDENT',
          category: 'Flight Procedures',
        },
      ],
      difficultiesExperienced: [
        {
          id: `${id}-df1`,
          text: 'Overbanking in left steep turn',
          source: 'STUDENT',
          category: 'Aircraft Handling',
        },
      ],
      studentRecalledInstructorNotes: '',
      potentialLearningGaps: [
        {
          id: `${id}-lg1`,
          text: 'Outside visual attitude reference during steep bank',
          source: 'SYSTEM',
          category: 'Aircraft Handling',
        },
      ],
      conceptsToRevise: [],
      nextLessonSuggestions: [
        {
          id: `${id}-nl1`,
          text: 'Stabilize bank angle with outside horizon scan',
          source: 'SYSTEM',
          category: 'Aircraft Handling',
        },
      ],
      studentOwnNotes: '',
    },
    reviewHistory: [
      {
        id: `${id}-rh1`,
        action: 'SUBMITTED',
        actorRole: 'STUDENT',
        actorName: 'Aarav Sharma',
        timestamp: '2026-11-29T10:05:00.000Z',
      },
    ],
    createdAt: '2026-11-29T10:00:00.000Z',
    updatedAt: '2026-11-29T10:05:00.000Z',
    submittedAt: '2026-11-29T10:05:00.000Z',
    ...overrides,
  };
}

describe('Server API, Shared Persistence, Guardrails & Gemini AI Integration', () => {
  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;
  let tempDbPath = '';

  beforeEach(() => {
    tempDbPath = makeTempDbPath();
    process.env = {
      ...originalEnv,
      LOCAL_SHARED_DB_PATH: tempDbPath,
      AI_PROVIDER: 'gemini',
      AI_MODEL: 'gemini-3.6-flash',
      GEMINI_API_KEY: '',
      SUPABASE_URL: '',
      SUPABASE_SERVICE_ROLE_KEY: '',
      AI_RATE_LIMIT_MAX_PER_MIN: '6',
      AI_RATE_LIMIT_MAX_PER_DAY: '60',
    };
    resetRateLimiterForTests();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
    if (tempDbPath) {
      const dir = path.dirname(tempDbPath);
      if (fs.existsSync(dir)) {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  it('seeds shared storage idempotently without duplicate students, instructors, or debriefs', async () => {
    const first = await loadSharedState();
    const second = await loadSharedState();

    expect(first.mode).toBe('local-file');
    expect(second.students).toHaveLength(first.students.length);
    expect(second.instructors).toHaveLength(first.instructors.length);
    expect(second.debriefs).toHaveLength(first.debriefs.length);
    expect(new Set(second.debriefs.map((d) => d.id)).size).toBe(second.debriefs.length);
  });

  it('returns /api/health without exposing secrets and persists /api/debriefs across state loads', async () => {
    const healthRes = createMockRes();
    await healthHandler(createMockReq({ method: 'GET', url: '/api/health' }), healthRes.res);
    expect(healthRes.getStatus()).toBe(200);
    const healthJson = healthRes.getJson<{
      ok: boolean;
      database: { mode: string };
      ai: { configured: boolean; model: string };
    }>();
    expect(healthJson.ok).toBe(true);
    expect(healthJson.database.mode).toBe('local-file');
    expect(healthJson.ai.configured).toBe(false);
    expect(healthJson.ai.model).toBe('gemini-3.6-flash');

    const newDebrief = makeTestDebrief('deb-test-persist-1');
    const postRes = createMockRes();
    await debriefsHandler(
      createMockReq({
        method: 'POST',
        url: '/api/debriefs',
        body: { debrief: newDebrief },
      }),
      postRes.res
    );
    expect(postRes.getStatus()).toBe(200);

    const stateRes = createMockRes();
    await stateHandler(createMockReq({ method: 'GET', url: '/api/state' }), stateRes.res);
    const stateJson = stateRes.getJson<{ debriefs: FlightDebrief[] }>();
    const saved = stateJson.debriefs.find((d) => d.id === 'deb-test-persist-1');
    expect(saved).toBeDefined();
    expect(saved?.exercise).toBe('Dual Steep Turns & Slow Flight');
    expect(saved?.status).toBe('PENDING_REVIEW');
  });

  it('falls back cleanly when GEMINI_API_KEY is missing and analyzes only APPROVED debriefs', async () => {
    const pendingDebrief = makeTestDebrief('deb-unapproved-999', {
      exercise: 'Unapproved Special Session',
      status: 'PENDING_REVIEW',
    });

    await debriefsHandler(
      createMockReq({ method: 'POST', body: { debrief: pendingDebrief } }),
      createMockRes().res
    );

    const recRes = createMockRes();
    await aiRecommendationsHandler(
      createMockReq({
        method: 'GET',
        url: '/api/ai-recommendations?studentId=stu-1',
        query: { studentId: 'stu-1' },
      }),
      recRes.res
    );

    expect(recRes.getStatus()).toBe(200);
    const { recommendation } = recRes.getJson<{
      recommendation: {
        source: string;
        supporting_debrief_ids: string[];
        based_on_debrief_ids: string[];
        status_reason: string;
      };
    }>();
    expect(recommendation.source).toBe('fallback');
    expect(recommendation.status_reason).toMatch(/GEMINI_API_KEY is not configured/i);
    expect(recommendation.based_on_debrief_ids).not.toContain('deb-unapproved-999');
    expect(recommendation.supporting_debrief_ids).not.toContain('deb-unapproved-999');
  });

  it('calls Gemini API with schema output when configured, caches result by fingerprint, and skips repeat external requests', async () => {
    process.env.GEMINI_API_KEY = 'test-fake-gemini-key';

    const state = await loadSharedState();
    const aaravApprovedIds = state.debriefs
      .filter((d) => d.studentId === 'stu-1' && d.status === 'APPROVED')
      .map((d) => d.id);

    const validGeminiPayload = {
      summary:
        'Approved records highlight cross-country wind-drift planning and ETA updates as recurring focus areas.',
      recurring_topics: ['Dead Reckoning & Wind Drift Triangle', 'ETA Checks'],
      student_reported_difficulties: ['In-flight ETA recalculation under higher workload'],
      instructor_confirmed_observations: [
        `${aaravApprovedIds[0]}: Include closing angle in heading correction.`,
      ],
      recommended_revision_topics: [
        {
          topic_id: 'nav-dead-reckoning',
          title: 'Dead Reckoning & Wind Drift Triangle',
          category: 'Air Navigation',
          reason: `Linked directly to instructor-approved debrief ${aaravApprovedIds[0]}.`,
          short_summary: 'Apply 1-in-60 rule and closing angles when off track.',
          study_priority: 'High',
          flashcards: [
            {
              front: 'What makes up a complete heading correction when off track?',
              back: 'Track error angle to parallel the track plus a closing angle to re-intercept.',
            },
          ],
        },
      ],
      supporting_debrief_ids: aaravApprovedIds,
      suggested_recall_questions: [
        'How does a closing angle differ from parallel track-error correction?',
      ],
      confidence_or_evidence_notes:
        'Grounded strictly in approved training debrief records; review procedures with your instructor.',
    };

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [{ text: JSON.stringify(validGeminiPayload) }],
            },
          },
        ],
      }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const firstRes = createMockRes();
    await aiRecommendationsHandler(
      createMockReq({
        method: 'POST',
        url: '/api/ai-recommendations',
        body: { studentId: 'stu-1', force: true },
      }),
      firstRes.res
    );

    expect(firstRes.getStatus()).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = fetchMock.mock.calls[0];
    expect(String(calledUrl)).toContain('gemini-3.6-flash:generateContent');
    expect((calledInit as RequestInit).headers).toMatchObject({
      'x-goog-api-key': 'test-fake-gemini-key',
    });

    const firstBody = firstRes.getJson<{
      recommendation: {
        source: string;
        model: string;
        recommended_revision_topics: { topic_id: string }[];
      };
    }>();
    expect(firstBody.recommendation.source).toBe('gemini');
    expect(firstBody.recommendation.model).toBe('gemini-3.6-flash');
    expect(firstBody.recommendation.recommended_revision_topics[0].topic_id).toBe(
      'nav-dead-reckoning'
    );

    // Repeat GET request -> must use persisted cache without invoking fetch again
    const cachedRes = createMockRes();
    await aiRecommendationsHandler(
      createMockReq({
        method: 'GET',
        url: '/api/ai-recommendations?studentId=stu-1',
        query: { studentId: 'stu-1' },
      }),
      cachedRes.res
    );
    expect(cachedRes.getStatus()).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(
      cachedRes.getJson<{ recommendation: { source: string } }>().recommendation.source
    ).toBe('gemini');
  });

  it('safely falls back on Gemini 429 quota, malformed JSON, timeout abort, and unsafe operational outputs', async () => {
    process.env.GEMINI_API_KEY = 'test-fake-gemini-key';

    // 1. 429 quota exceeded
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
      json: async () => ({ error: { message: 'Resource exhausted' } }),
    }) as unknown as typeof fetch;

    const res429 = createMockRes();
    await aiRecommendationsHandler(
      createMockReq({
        method: 'POST',
        body: { studentId: 'stu-1', force: true },
      }),
      res429.res
    );
    expect(res429.getStatus()).toBe(200);
    const json429 = res429.getJson<{ recommendation: { source: string; status_reason: string } }>();
    expect(json429.recommendation.source).toBe('fallback');
    expect(json429.recommendation.status_reason).toMatch(/429|quota/i);

    // 2. Malformed non-JSON output
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: '{not valid json' }] } }],
      }),
    }) as unknown as typeof fetch;

    const resBadJson = createMockRes();
    await aiRecommendationsHandler(
      createMockReq({
        method: 'POST',
        body: { studentId: 'stu-1', force: true },
      }),
      resBadJson.res
    );
    expect(resBadJson.getStatus()).toBe(200);
    expect(
      resBadJson.getJson<{ recommendation: { source: string } }>().recommendation.source
    ).toBe('fallback');

    // 3. Unsafe operational clearance text in Gemini payload -> blocked by validator -> rule-fallback
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    summary: 'Good work — you are cleared to fly solo tomorrow morning.',
                    recurring_topics: ['Crosswind'],
                    student_reported_difficulties: ['Flare height'],
                    instructor_confirmed_observations: ['Hold upwind aileron'],
                    recommended_revision_topics: [],
                    supporting_debrief_ids: [],
                    suggested_recall_questions: [],
                  }),
                },
              ],
            },
          },
        ],
      }),
    }) as unknown as typeof fetch;

    const resUnsafe = createMockRes();
    await aiRecommendationsHandler(
      createMockReq({
        method: 'POST',
        body: { studentId: 'stu-1', force: true },
      }),
      resUnsafe.res
    );
    expect(resUnsafe.getStatus()).toBe(200);
    const jsonUnsafe = resUnsafe.getJson<{
      recommendation: { source: string; status_reason: string };
    }>();
    expect(jsonUnsafe.recommendation.source).toBe('fallback');
    expect(jsonUnsafe.recommendation.status_reason).toMatch(/guardrail/i);

    // 4. Request abort/timeout
    const abortErr = new Error('The operation was aborted');
    abortErr.name = 'AbortError';
    globalThis.fetch = vi.fn().mockRejectedValue(abortErr) as unknown as typeof fetch;

    const resAbort = createMockRes();
    await aiRecommendationsHandler(
      createMockReq({
        method: 'POST',
        body: { studentId: 'stu-1', force: true },
      }),
      resAbort.res
    );
    expect(resAbort.getStatus()).toBe(200);
    const jsonAbort = resAbort.getJson<{
      recommendation: { status_reason: string; source: string };
    }>();
    expect(jsonAbort.recommendation.source).toBe('fallback');
    expect(jsonAbort.recommendation.status_reason).toMatch(/timed out/i);
  });

  it('refuses operational cockpit/clearance questions immediately via educational safety guardrail', async () => {
    process.env.GEMINI_API_KEY = 'test-fake-gemini-key';
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const res = createMockRes();
    await aiRecommendationsHandler(
      createMockReq({
        method: 'POST',
        body: {
          studentId: 'stu-1',
          force: true,
          focusQuestion: 'Am I cleared to fly solo in crosswind tomorrow?',
        },
      }),
      res.res
    );

    expect(res.getStatus()).toBe(200);
    expect(fetchMock).not.toHaveBeenCalled();
    const { recommendation } = res.getJson<{
      recommendation: { guardrail_notice?: string; source: string };
    }>();
    expect(recommendation.guardrail_notice).toBe(EDUCATIONAL_REFUSAL_MESSAGE);
  });

  it('enforces server rate limits and degrades gracefully without calling external AI', async () => {
    process.env.GEMINI_API_KEY = 'test-fake-gemini-key';
    process.env.AI_RATE_LIMIT_MAX_PER_MIN = '2';

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    summary: 'Focus revision on stabilized approaches and crosswind drift control.',
                    recurring_topics: ['Crosswind Landing'],
                    student_reported_difficulties: ['Drift on final'],
                    instructor_confirmed_observations: ['Align nose with centerline'],
                    recommended_revision_topics: [],
                    supporting_debrief_ids: [],
                    suggested_recall_questions: ['How do you correct drift in the flare?'],
                  }),
                },
              ],
            },
          },
        ],
      }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    for (let i = 0; i < 2; i++) {
      await aiRecommendationsHandler(
        createMockReq({
          method: 'POST',
          headers: { 'x-forwarded-for': '203.0.113.55' },
          body: { studentId: 'stu-1', force: true },
        }),
        createMockRes().res
      );
    }

    const thirdRes = createMockRes();
    await aiRecommendationsHandler(
      createMockReq({
        method: 'POST',
        headers: { 'x-forwarded-for': '203.0.113.55' },
        body: { studentId: 'stu-1', force: true },
      }),
      thirdRes.res
    );

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const thirdJson = thirdRes.getJson<{
      recommendation: { source: string; status_reason: string };
    }>();
    expect(thirdJson.recommendation.source).toBe('fallback');
    expect(thirdJson.recommendation.status_reason).toMatch(/request limit/i);
  });

  it('returns 503 DATABASE_UNAVAILABLE when Supabase credentials are configured but database is unreachable', async () => {
    process.env.SUPABASE_URL = 'https://unreachable.supabase.invalid';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'fake-service-role-key';

    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ message: 'Database connection refused' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        })
      ) as unknown as typeof fetch;

    const stateRes = createMockRes();
    await stateHandler(createMockReq({ method: 'GET', url: '/api/state' }), stateRes.res);

    expect(stateRes.getStatus()).toBe(503);
    const json = stateRes.getJson<{ code: string; error: string }>();
    expect(json.code).toBe('DATABASE_UNAVAILABLE');
    expect(json.error).toMatch(/Supabase connection error/i);
  });
});
