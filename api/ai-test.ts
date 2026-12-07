import { ServerResponse } from 'node:http';
import { FlightDebriefAI } from '../server/ai/flightDebriefAI';
import { ApiRequest, handleApiError, sendJson } from '../server/httpUtils';

export default async function handler(req: ApiRequest, res: ServerResponse) {
  if (req.method !== 'POST' && req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  try {
    const result = await FlightDebriefAI.testConnection();
    sendJson(res, 200, result);
  } catch (err) {
    handleApiError(res, err);
  }
}
