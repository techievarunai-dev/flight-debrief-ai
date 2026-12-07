import { ServerResponse } from 'node:http';
import { getServerConfig } from '../server/env';
import { ApiRequest, handleApiError, sendJson } from '../server/httpUtils';
import { getBackendHealth } from '../server/repository';
import { BackendHealthInfo } from '../src/types';
import { getTtsSessionUsage } from './tts';

export default async function handler(req: ApiRequest, res: ServerResponse) {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  try {
    const cfg = getServerConfig();
    const database = await getBackendHealth();

    // Never expose actual key values — only boolean configured flag
    const info: BackendHealthInfo = {
      ok: database.connected,
      database,
      ai: {
        provider: cfg.aiProvider,
        model: cfg.aiModel,
        configured: cfg.aiConfigured,
      },
      tts: {
        mode: cfg.ttsMode,
        configured: cfg.elevenlabsConfigured,
        charactersUsed: getTtsSessionUsage().charactersUsed,
      },
    };
    sendJson(res, 200, info);
  } catch (err) {
    handleApiError(res, err);
  }
}
