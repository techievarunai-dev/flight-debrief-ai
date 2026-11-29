import fs from 'node:fs';
import path from 'node:path';

export interface ServerConfig {
  aiProvider: string;
  aiModel: string;
  geminiApiKey: string;
  supabaseUrl: string;
  supabaseServiceRoleKey: string;
  rateLimitPerMin: number;
  rateLimitPerDay: number;
  localApiPort: number;
}

let envLoaded = false;

function loadDotEnvIfPresent(): void {
  if (envLoaded) return;
  envLoaded = true;
  try {
    const envPath = path.resolve(process.cwd(), '.env');
    if (!fs.existsSync(envPath)) return;
    const content = fs.readFileSync(envPath, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eqIdx = line.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = line.slice(0, eqIdx).trim();
      let val = line.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (!(key in process.env)) {
        process.env[key] = val;
      }
    }
  } catch {
    // Never crash if .env cannot be read
  }
}

function parsePositiveInt(raw: string | undefined, fallback: number, min: number, max: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (Number.isNaN(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

export function getServerConfig(): ServerConfig {
  loadDotEnvIfPresent();
  return {
    aiProvider: (process.env.AI_PROVIDER || 'gemini').trim().toLowerCase(),
    aiModel: (process.env.AI_MODEL || 'gemini-3.6-flash').trim(),
    geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
    supabaseUrl: (process.env.SUPABASE_URL || '').trim(),
    supabaseServiceRoleKey: (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim(),
    rateLimitPerMin: parsePositiveInt(process.env.AI_RATE_LIMIT_MAX_PER_MIN, 6, 1, 60),
    rateLimitPerDay: parsePositiveInt(process.env.AI_RATE_LIMIT_MAX_PER_DAY, 60, 1, 500),
    localApiPort: parsePositiveInt(process.env.LOCAL_API_PORT, 3001, 1024, 65535),
  };
}
