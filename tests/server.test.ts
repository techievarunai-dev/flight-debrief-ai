// @vitest-environment node
import fs from 'node:fs';
import { ServerResponse } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import healthHandler from '../api/health';
import stateHandler from '../api/state';
import debriefsHandler from '../api/debriefs';
import debriefAnalyzeHandler from '../api/debrief-analyze';
import aiTestHandler from '../api/ai-test';
import ttsHandler, { clearTtsCacheForTests } from '../api/tts';
import aiRecommendationsHandler from '../api/ai-recommendations';
import { ApiRequest } from '../server/httpUtils';
import { resetRateLimiterForTests } from '../server/rateLimiter';
import { loadSharedState } from '../server/repository';
import { FlightDebriefAI } from '../server/ai/flightDebriefAI';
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
      OPENROUTER_API_KEY: '',
      OPENROUTER_BASE_URL: 'https://openrouter.ai/api/v1',
      OPENROUTER_MODEL: 'inclusionai/ling-3.2-flash:free',
      OPENROUTER_SITE_URL: 'http://localhost:5173',
      OPENROUTER_APP_NAME: 'Flight Debrief AI',
      SUPABASE_URL: '',
      SUPABASE_SERVICE_ROLE_KEY: '',
      AI_RATE_LIMIT_MAX_PER_MIN: '6',
      AI_RATE_LIMIT_MAX_PER_DAY: '60',
      ELEVENLABS_API_KEY: '',
    };
    resetRateLimiterForTests();
    FlightDebriefAI.clearCacheForTests();
    clearTtsCacheForTests();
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

  it('uses OpenRouter Chat Completions headers/endpoint, caches valid output, strips keys from responses, and falls back when key is missing or timed out', async () => {
    process.env.AI_PROVIDER = 'openrouter';
    process.env.OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1/';
    process.env.OPENROUTER_MODEL = 'inclusionai/ling-3.2-flash:free';
    process.env.OPENROUTER_SITE_URL = 'https://flight-debrief.example.com';
    process.env.OPENROUTER_APP_NAME = 'Flight Debrief AI';
    process.env.OPENROUTER_API_KEY = '';

    // 1. Missing OPENROUTER_API_KEY -> honest rule fallback
    const missingKeyRes = createMockRes();
    await aiRecommendationsHandler(
      createMockReq({
        method: 'POST',
        url: '/api/ai-recommendations',
        body: { studentId: 'stu-1', force: true },
      }),
      missingKeyRes.res
    );
    expect(missingKeyRes.getStatus()).toBe(200);
    const missingBody = missingKeyRes.getJson<{
      recommendation: { source: string; status_reason: string };
    }>();
    expect(missingBody.recommendation.source).toBe('fallback');
    expect(missingBody.recommendation.status_reason).toMatch(/OPENROUTER_API_KEY is not configured/i);

    // 2. Configured OpenRouter key -> calls {baseUrl}/chat/completions with Bearer + Referer + Title
    const secretKey = 'sk-or-v1-unit-test-secret-never-leak';
    process.env.OPENROUTER_API_KEY = secretKey;

    const healthRes = createMockRes();
    await healthHandler(createMockReq({ method: 'GET', url: '/api/health' }), healthRes.res);
    const healthRaw = JSON.stringify(healthRes.getJson());
    expect(healthRaw).not.toContain(secretKey);
    expect(healthRes.getJson<{ ai: { provider: string; model: string; configured: boolean } }>().ai).toEqual({
      provider: 'openrouter',
      model: 'inclusionai/ling-3.2-flash:free',
      configured: true,
    });

    const state = await loadSharedState();
    const aaravApprovedIds = state.debriefs
      .filter((d) => d.studentId === 'stu-1' && d.status === 'APPROVED')
      .map((d) => d.id);

    const openRouterPayload = {
      summary:
        'OpenRouter educational synthesis links leg 2 wind drift corrections and stabilized flare control across approved debriefs.',
      recurring_topics: ['Dead Reckoning & Wind Drift Triangle', 'Crosswind Drift Control'],
      student_reported_difficulties: ['Rapid ETA updates under higher cruise workload'],
      instructor_confirmed_observations: [
        `${aaravApprovedIds[0]}: Combine track error and closing angle before resuming heading.`,
      ],
      recommended_revision_topics: [
        {
          topic_id: 'nav-dead-reckoning',
          title: 'Dead Reckoning & Wind Drift Triangle',
          category: 'Air Navigation',
          reason: `Supported by approved debrief ${aaravApprovedIds[0]}.`,
          short_summary: 'Brief 10-minute drift lines and +/- 10 kt wind deltas prior to departure.',
          study_priority: 'High',
          flashcards: [
            {
              front: 'Why add a closing angle to track error angle?',
              back: 'Track error alone parallels the intended track; closing angle intercepts it again.',
            },
          ],
        },
      ],
      supporting_debrief_ids: aaravApprovedIds,
      suggested_recall_questions: [
        'How does the 1-in-60 rule convert off-track NM error into heading correction degrees?',
      ],
      confidence_or_evidence_notes:
        'Educational guidance synthesized strictly from instructor-approved records.',
    };

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        model: 'inclusionai/ling-3.2-flash:free',
        choices: [
          {
            message: {
              content: `\`\`\`json\n${JSON.stringify(openRouterPayload)}\n\`\`\``,
            },
          },
        ],
      }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const genRes = createMockRes();
    await aiRecommendationsHandler(
      createMockReq({
        method: 'POST',
        url: '/api/ai-recommendations',
        body: { studentId: 'stu-1', force: true },
      }),
      genRes.res
    );

    expect(genRes.getStatus()).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [endpointUrl, reqInit] = fetchMock.mock.calls[0];
    expect(String(endpointUrl)).toBe('https://openrouter.ai/api/v1/chat/completions');
    expect((reqInit as RequestInit).headers).toMatchObject({
      Authorization: `Bearer ${secretKey}`,
      'HTTP-Referer': 'https://flight-debrief.example.com',
      'X-OpenRouter-Title': 'Flight Debrief AI',
    });

    const genRaw = JSON.stringify(genRes.getJson());
    expect(genRaw).not.toContain(secretKey);

    const { recommendation } = genRes.getJson<{
      recommendation: { source: string; provider: string; model: string; supporting_debrief_ids: string[] };
    }>();
    expect(recommendation.source).toBe('openrouter');
    expect(recommendation.provider).toBe('openrouter');
    expect(recommendation.model).toBe('inclusionai/ling-3.2-flash:free');
    expect(recommendation.supporting_debrief_ids).toEqual(aaravApprovedIds);

    // 3. Cached GET avoids repeat API call & /api/state never contains key
    const cachedGet = createMockRes();
    await aiRecommendationsHandler(
      createMockReq({
        method: 'GET',
        url: '/api/ai-recommendations?studentId=stu-1',
        query: { studentId: 'stu-1' },
      }),
      cachedGet.res
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(cachedGet.getJson<{ recommendation: { source: string } }>().recommendation.source).toBe('openrouter');

    const stateAfter = createMockRes();
    await stateHandler(createMockReq({ method: 'GET', url: '/api/state' }), stateAfter.res);
    expect(JSON.stringify(stateAfter.getJson())).not.toContain(secretKey);

    // 2b. Verify router slug openrouter/free resolves model name and hits cache without re-fetching
    process.env.OPENROUTER_MODEL = 'openrouter/free';
    const routerMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        model: 'baidu/ernie-5.5-flash-preview:free',
        choices: [{ message: { content: JSON.stringify(openRouterPayload) } }],
      }),
    });
    globalThis.fetch = routerMock as unknown as typeof fetch;

    const routerPost = createMockRes();
    await aiRecommendationsHandler(
      createMockReq({
        method: 'POST',
        url: '/api/ai-recommendations',
        body: { studentId: 'stu-1', force: true },
      }),
      routerPost.res
    );
    expect(routerPost.getJson<{ recommendation: { model: string } }>().recommendation.model).toBe(
      'baidu/ernie-5.5-flash-preview:free'
    );

    const routerGet = createMockRes();
    await aiRecommendationsHandler(
      createMockReq({
        method: 'GET',
        url: '/api/ai-recommendations?studentId=stu-1',
        query: { studentId: 'stu-1' },
      }),
      routerGet.res
    );
    expect(routerMock).toHaveBeenCalledTimes(1);
    expect(routerGet.getJson<{ recommendation: { source: string } }>().recommendation.source).toBe(
      'openrouter'
    );

    process.env.OPENROUTER_MODEL = 'inclusionai/ling-3.2-flash:free';

    // 4. OpenRouter timeout -> honest fallback without overwriting cached live AI
    const abortErr = new Error('Request timed out');
    abortErr.name = 'AbortError';
    globalThis.fetch = vi.fn().mockRejectedValue(abortErr) as unknown as typeof fetch;

    const timeoutRes = createMockRes();
    await aiRecommendationsHandler(
      createMockReq({
        method: 'POST',
        url: '/api/ai-recommendations',
        body: { studentId: 'stu-1', force: true },
      }),
      timeoutRes.res
    );
    const timeoutBody = timeoutRes.getJson<{
      recommendation: { source: string; status_reason: string };
    }>();
    expect(timeoutBody.recommendation.source).toBe('fallback');
    expect(timeoutBody.recommendation.status_reason).toMatch(/timed out/i);
  });

  it('FlightDebriefAI analyzes VOR TO/FROM reflections, invalidates cache on edit, reports model 404 honestly, and runs /api/ai-test cleanly', async () => {
    process.env.AI_PROVIDER = 'openrouter';
    process.env.OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';
    process.env.OPENROUTER_MODEL = 'inclusionai/ling-3.2-flash:free';
    process.env.OPENROUTER_SITE_URL = 'http://localhost:5173';
    process.env.OPENROUTER_APP_NAME = 'Flight Debrief AI';
    process.env.OPENROUTER_API_KEY = '';

    const sampleTurns = [
      {
        id: 't1',
        speaker: 'STUDENT' as const,
        text: 'I got confused by the VOR TO/FROM flag when setting the OBS for an inbound radial intercept.',
        timestamp: '2026-11-29T10:00:00.000Z',
        inputMode: 'text' as const,
      },
    ];

    // 1. Missing API key -> honest fallback
    const noKeyRes = createMockRes();
    await debriefAnalyzeHandler(
      createMockReq({
        method: 'POST',
        url: '/api/debrief-analyze',
        body: {
          studentId: 'stu-1',
          flightDate: '2026-11-29',
          exercise: 'VOR Radial Intercepts',
          language: 'en-IN',
          transcript: sampleTurns,
        },
      }),
      noKeyRes.res
    );
    expect(noKeyRes.getStatus()).toBe(200);
    const noKeyBody = noKeyRes.getJson<{
      analysis: { source: string; statusLabel: string; statusReason: string };
    }>();
    expect(noKeyBody.analysis.source).toBe('fallback');
    expect(noKeyBody.analysis.statusLabel).toBe('Local fallback used');
    expect(noKeyBody.analysis.statusReason).toMatch(/OPENROUTER_API_KEY is not configured/i);

    // 2. Valid OpenRouter key -> calls /chat/completions, caches same reflection, invalidates on edit
    const secretKey = 'sk-or-v1-debrief-ai-secret-check';
    process.env.OPENROUTER_API_KEY = secretKey;

    const structuredDebriefJson = {
      summary: 'Student reported confusion interpreting VOR TO/FROM indications during inbound intercept.',
      student_reflection: {
        what_went_well: ['Practised setting the OBS for radial intercept'],
        reported_difficulties: ['Confusion reading VOR TO/FROM flag during inbound setup'],
        student_questions: ['How do I verify TO vs FROM before starting the turn?'],
      },
      learning_gaps: [
        {
          topic: 'Air Navigation',
          difficulty: 'Interpreting VOR TO/FROM flag orientation relative to selected OBS course',
          evidence: 'Student stated confusion with VOR TO/FROM flag when setting OBS inbound.',
          confidence: 'medium',
        },
      ],
      recommendations: [
        {
          topic: 'Air Navigation — VOR Orientation',
          revision_action: 'Draw aircraft heading vs selected OBS radial on paper for TO and FROM cases.',
          reason: 'Clarifies why the OBS setting determines whether TO or FROM appears.',
          study_activity: 'Complete 5 radial-orientation sketch exercises before next flight.',
          self_assessment_question: 'If you are south of the VOR on the 180 radial with OBS 360, what flag displays?',
        },
        {
          topic: 'Flight Procedures — Cockpit Scan',
          revision_action: 'Confirm Morse ident and TO/FROM flag before initiating intercept turn.',
          reason: 'Prevents reverse-sensing setup errors under workload.',
          study_activity: 'Practise T-T-T (Tune, Identify, Twist, Track) callouts.',
          self_assessment_question: 'What step comes immediately after twisting the OBS?',
        },
        {
          topic: 'Aircraft Handling — Crosswind Tracking',
          revision_action: 'Review bracketing heading corrections once CDI centers.',
          reason: 'Reduces overshoot on inbound course capture.',
          study_activity: 'Review Study Resources VOR module flashcards.',
          self_assessment_question: 'Which way do you turn when CDI needle deflects left on an inbound TO course?',
        },
      ],
      next_flight_preparation: {
        revision_topics: ['VOR Radial Orientation & Intercepts', 'Cross-Country Radio Aids'],
        revision_notes: ['Match OBS to desired inbound magnetic course so CDI sensing stays normal.'],
        recall_questions: [
          'What does the FROM flag indicate when OBS matches your current radial?',
          'Why does setting the reciprocal course reverse CDI sensing?',
          'How do you confirm a valid VOR station before using the CDI?',
        ],
        instructor_discussion_points: [
          'Walk through TO/FROM changes during station passage on the ground.',
        ],
      },
      safety_notice: 'Educational study guidance only; verify procedures with your flight instructor.',
    };

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        model: 'inclusionai/ling-3.2-flash:free',
        choices: [{ message: { content: JSON.stringify(structuredDebriefJson) } }],
      }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const liveRes = createMockRes();
    await debriefAnalyzeHandler(
      createMockReq({
        method: 'POST',
        body: {
          studentId: 'stu-1',
          flightDate: '2026-11-29',
          exercise: 'VOR Radial Intercepts',
          language: 'en-IN',
          transcript: sampleTurns,
        },
      }),
      liveRes.res
    );

    expect(liveRes.getStatus()).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(liveRes.getJson())).not.toContain(secretKey);

    const liveBody = liveRes.getJson<{
      analysis: {
        source: string;
        statusLabel: string;
        model: string;
        structured: { learning_gaps: unknown[]; recommendations: unknown[] };
      };
    }>();
    expect(liveBody.analysis.source).toBe('openrouter');
    expect(liveBody.analysis.statusLabel).toBe('AI analysis completed');
    expect(liveBody.analysis.model).toBe('inclusionai/ling-3.2-flash:free');
    expect(liveBody.analysis.structured.learning_gaps).toHaveLength(1);
    expect(liveBody.analysis.structured.recommendations).toHaveLength(3);

    // Same reflection hits cache without re-fetching
    await debriefAnalyzeHandler(
      createMockReq({
        method: 'POST',
        body: {
          studentId: 'stu-1',
          flightDate: '2026-11-29',
          exercise: 'VOR Radial Intercepts',
          language: 'en-IN',
          transcript: sampleTurns,
        },
      }),
      createMockRes().res
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Edited reflection invalidates cache and calls OpenRouter again
    await debriefAnalyzeHandler(
      createMockReq({
        method: 'POST',
        body: {
          studentId: 'stu-1',
          flightDate: '2026-11-29',
          exercise: 'VOR Radial Intercepts',
          language: 'en-IN',
          transcript: [
            {
              ...sampleTurns[0],
              text: 'I got confused by VOR TO/FROM indications and also struggled with wind drift.',
            },
          ],
        },
      }),
      createMockRes().res
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // 3. Model unavailable (404) -> reports actual error without substituting model, uses fallback
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      json: async () => ({ error: { message: 'This model is unavailable for free.' } }),
    }) as unknown as typeof fetch;

    const err404Res = createMockRes();
    await debriefAnalyzeHandler(
      createMockReq({
        method: 'POST',
        body: {
          studentId: 'stu-1',
          exercise: 'VOR Radial Intercepts',
          transcript: [{ ...sampleTurns[0], text: 'Different reflection text triggering 404.' }],
        },
      }),
      err404Res.res
    );
    const err404Body = err404Res.getJson<{
      analysis: { source: string; statusLabel: string; statusReason: string };
    }>();
    expect(err404Body.analysis.source).toBe('fallback');
    expect(err404Body.analysis.statusLabel).toBe('AI analysis unavailable');
    expect(err404Body.analysis.statusReason).toMatch(/404.*unavailable for free/i);

    // 4. /api/ai-test returns connection diagnostics without exposing secret
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ model: 'inclusionai/ling-3.2-flash:free' }),
    }) as unknown as typeof fetch;

    const testRes = createMockRes();
    await aiTestHandler(createMockReq({ method: 'POST', url: '/api/ai-test' }), testRes.res);
    expect(testRes.getStatus()).toBe(200);
    expect(JSON.stringify(testRes.getJson())).not.toContain(secretKey);
    const testBody = testRes.getJson<{
      ok: boolean;
      mode: string;
      model: string;
      responseTimeMs: number;
    }>();
    expect(testBody.ok).toBe(true);
    expect(testBody.mode).toBe('openrouter');
    expect(testBody.model).toBe('inclusionai/ling-3.2-flash:free');
    expect(testBody.responseTimeMs).toBeGreaterThanOrEqual(0);
  });

  it('defaults TTS_MODE to browser, rejects >300 chars, and returns 503 TTS_UNAVAILABLE when ELEVENLABS_API_KEY is missing in elevenlabs mode', async () => {
    delete process.env.TTS_MODE;
    const browserModeRes = createMockRes();
    await ttsHandler(
      createMockReq({
        method: 'POST',
        url: '/api/tts',
        body: { text: 'Welcome to your flight debrief.' },
      }),
      browserModeRes.res
    );
    expect(browserModeRes.getStatus()).toBe(503);
    expect(browserModeRes.getJson<{ code: string }>().code).toBe('TTS_BROWSER_MODE');

    process.env.TTS_MODE = 'elevenlabs';
    process.env.ELEVENLABS_API_KEY = '';
    const missingKeyRes = createMockRes();
    await ttsHandler(
      createMockReq({
        method: 'POST',
        url: '/api/tts',
        body: { text: 'Welcome to your flight debrief.' },
      }),
      missingKeyRes.res
    );
    expect(missingKeyRes.getStatus()).toBe(503);
    expect(missingKeyRes.getJson<{ code: string }>().code).toBe('TTS_UNAVAILABLE');

    process.env.ELEVENLABS_API_KEY = 'fake-elevenlabs-key';
    const emptyTextRes = createMockRes();
    await ttsHandler(
      createMockReq({
        method: 'POST',
        url: '/api/tts',
        body: { text: '   ' },
      }),
      emptyTextRes.res
    );
    expect(emptyTextRes.getStatus()).toBe(400);

    const tooLongRes = createMockRes();
    await ttsHandler(
      createMockReq({
        method: 'POST',
        url: '/api/tts',
        body: { text: 'a'.repeat(301) },
      }),
      tooLongRes.res
    );
    expect(tooLongRes.getStatus()).toBe(400);
    expect(tooLongRes.getJson<{ code: string }>().code).toBe('TTS_CHAR_LIMIT_EXCEEDED');
  });
});
