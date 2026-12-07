import fs from 'node:fs';
import path from 'node:path';

export interface ServerConfig {
  aiProvider: string;
  aiModel: string;
  aiConfigured: boolean;
  geminiApiKey: string;
  openrouterApiKey: string;
  openrouterBaseUrl: string;
  openrouterModel: string;
  openrouterSiteUrl: string;
  openrouterAppName: string;
  supabaseUrl: string;
  supabaseServiceRoleKey: string;
  elevenlabsConfigured: boolean;
  elevenlabsVoiceId: string;
  elevenlabsModelId: string;
  ttsMode: 'elevenlabs' | 'browser';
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

function parsePositiveInt(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number
): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (Number.isNaN(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

export function getServerConfig(): ServerConfig {
  loadDotEnvIfPresent();

  const geminiApiKey = (process.env.GEMINI_API_KEY || '').trim();
  const openrouterApiKey = (process.env.OPENROUTER_API_KEY || '').trim();
  const openrouterBaseUrl = (
    process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1'
  )
    .trim()
    .replace(/\/+$/, '');
  const openrouterModel = (
    process.env.OPENROUTER_MODEL || 'openrouter/free'
  ).trim();
  const openrouterSiteUrl = (process.env.OPENROUTER_SITE_URL || '').trim();
  const openrouterAppName = (
    process.env.OPENROUTER_APP_NAME || 'Flight Debrief AI'
  ).trim();

  const explicitProvider = (process.env.AI_PROVIDER || '').trim().toLowerCase();
  const aiProvider = explicitProvider || (openrouterApiKey ? 'openrouter' : 'gemini');

  const geminiModel = (process.env.AI_MODEL || 'gemini-3.6-flash').trim();
  const aiModel = aiProvider === 'openrouter' ? openrouterModel : geminiModel;

  const aiConfigured =
    aiProvider === 'openrouter'
      ? Boolean(openrouterApiKey)
      : aiProvider === 'gemini'
        ? Boolean(geminiApiKey)
        : false;

  return {
    aiProvider,
    aiModel,
    aiConfigured,
    geminiApiKey,
    openrouterApiKey,
    openrouterBaseUrl,
    openrouterModel,
    openrouterSiteUrl,
    openrouterAppName,
    supabaseUrl: (process.env.SUPABASE_URL || '').trim(),
    supabaseServiceRoleKey: (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim(),
    elevenlabsConfigured: Boolean((process.env.ELEVENLABS_API_KEY || '').trim()),
    elevenlabsVoiceId: (process.env.ELEVENLABS_VOICE_ID || 'Xb7hH8MSUJpSbSDYk0k2').trim(),
    elevenlabsModelId: (process.env.ELEVENLABS_MODEL_ID || 'eleven_flash_v2_5').trim(),
    ttsMode:
      (process.env.TTS_MODE || '').trim().toLowerCase() === 'elevenlabs'
        ? 'elevenlabs'
        : 'browser',
    rateLimitPerMin: parsePositiveInt(process.env.AI_RATE_LIMIT_MAX_PER_MIN, 6, 1, 60),
    rateLimitPerDay: parsePositiveInt(process.env.AI_RATE_LIMIT_MAX_PER_DAY, 60, 1, 500),
    localApiPort: parsePositiveInt(process.env.LOCAL_API_PORT, 3001, 1024, 65535),
  };
}
