interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
  reason?: string;
}

const ipMinuteBuckets = new Map<string, number[]>();
let currentDayKey = new Date().toISOString().slice(0, 10);
let dailyRequestCount = 0;

export function checkAndRecordAiRateLimit(
  clientKey: string,
  maxPerMin: number,
  maxPerDay: number
): RateLimitResult {
  const now = Date.now();
  const todayKey = new Date(now).toISOString().slice(0, 10);
  if (todayKey !== currentDayKey) {
    currentDayKey = todayKey;
    dailyRequestCount = 0;
  }

  if (dailyRequestCount >= maxPerDay) {
    return {
      allowed: false,
      retryAfterSeconds: 3600,
      reason: `Daily demo AI limit (${maxPerDay} requests/day) reached. Using local rule-based fallback recommendations instead.`,
    };
  }

  const windowStart = now - 60_000;
  const recent = (ipMinuteBuckets.get(clientKey) ?? []).filter((ts) => ts > windowStart);

  if (recent.length >= maxPerMin) {
    const oldest = recent[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + 60_000 - now) / 1000));
    return {
      allowed: false,
      retryAfterSeconds,
      reason: `AI request limit (${maxPerMin}/min) reached for this session. Please wait ${retryAfterSeconds}s or review fallback recommendations.`,
    };
  }

  recent.push(now);
  ipMinuteBuckets.set(clientKey, recent);
  dailyRequestCount += 1;

  return { allowed: true, retryAfterSeconds: 0 };
}

export function resetRateLimiterForTests(): void {
  ipMinuteBuckets.clear();
  dailyRequestCount = 0;
  currentDayKey = new Date().toISOString().slice(0, 10);
}
