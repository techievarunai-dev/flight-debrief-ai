import crypto from 'node:crypto';
import { ServerResponse } from 'node:http';
import { ElevenLabsClient } from '@elevenlabs/elevenlabs-js';
import { getServerConfig } from '../server/env';
import { ApiRequest, readJsonBody, sendJson } from '../server/httpUtils';

const MAX_TTS_CHARS = 300;
const MAX_CACHE_ENTRIES = 50;
const ttsCache = new Map<string, Buffer>();
let sessionCharactersSent = 0;

export function getTtsSessionUsage(): { charactersUsed: number; cacheEntries: number } {
  return {
    charactersUsed: sessionCharactersSent,
    cacheEntries: ttsCache.size,
  };
}

export function clearTtsCacheForTests(): void {
  ttsCache.clear();
  sessionCharactersSent = 0;
}

export default async function handler(req: ApiRequest, res: ServerResponse) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  try {
    const cfg = getServerConfig();
    if (cfg.ttsMode === 'browser') {
      sendJson(res, 503, {
        error: 'Server ElevenLabs TTS is disabled when TTS_MODE=browser.',
        code: 'TTS_BROWSER_MODE',
      });
      return;
    }

    if (!cfg.elevenlabsConfigured) {
      sendJson(res, 503, {
        error: 'ELEVENLABS_API_KEY is not configured on the server.',
        code: 'TTS_UNAVAILABLE',
      });
      return;
    }

    const body = await readJsonBody<{ text?: string }>(req);
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    if (!text) {
      sendJson(res, 400, { error: 'Text is required for speech synthesis.' });
      return;
    }

    if (text.length > MAX_TTS_CHARS) {
      sendJson(res, 400, {
        error: `Text exceeds maximum ${MAX_TTS_CHARS} character limit (received ${text.length}).`,
        code: 'TTS_CHAR_LIMIT_EXCEEDED',
      });
      return;
    }

    const voiceId = cfg.elevenlabsVoiceId;
    const modelId = cfg.elevenlabsModelId;
    const cacheKey = crypto
      .createHash('sha256')
      .update(`${voiceId}|${modelId}|${text}`)
      .digest('hex');

    let audioBuffer = ttsCache.get(cacheKey);
    let cacheHit = true;
    if (!audioBuffer) {
      cacheHit = false;
      const client = new ElevenLabsClient();
      const audioStream = await client.textToSpeech.convert(voiceId, {
        text,
        modelId,
        outputFormat: 'mp3_44100_128',
      });

      const chunks: Buffer[] = [];
      for await (const chunk of audioStream) {
        chunks.push(Buffer.from(chunk));
      }
      audioBuffer = Buffer.concat(chunks);

      if (audioBuffer.length === 0) {
        sendJson(res, 503, {
          error: 'ElevenLabs returned empty audio output.',
          code: 'TTS_UNAVAILABLE',
        });
        return;
      }

      sessionCharactersSent += text.length;
      console.info(
        `[TTS] ElevenLabs generated ${text.length} chars (session total: ${sessionCharactersSent})`
      );

      if (ttsCache.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = ttsCache.keys().next().value;
        if (oldestKey) ttsCache.delete(oldestKey);
      }
      ttsCache.set(cacheKey, audioBuffer);
    }

    res.statusCode = 200;
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-TTS-Provider', 'elevenlabs');
    res.setHeader('X-TTS-Voice-Id', voiceId);
    res.setHeader('X-TTS-Model', modelId);
    res.setHeader('X-TTS-Cache', cacheHit ? 'hit' : 'miss');
    res.setHeader('X-TTS-Session-Chars', String(sessionCharactersSent));
    res.end(audioBuffer);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'ElevenLabs TTS service unavailable.';
    sendJson(res, 503, {
      error: message,
      code: 'TTS_UNAVAILABLE',
    });
  }
}
