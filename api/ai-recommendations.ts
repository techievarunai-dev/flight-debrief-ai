import { ServerResponse } from 'node:http';
import { getOrGenerateRecommendations } from '../server/ai/recommendationService';
import {
  ApiRequest,
  getClientIp,
  getQueryParam,
  handleApiError,
  readJsonBody,
  sendJson,
} from '../server/httpUtils';

export default async function handler(req: ApiRequest, res: ServerResponse) {
  try {
    if (req.method === 'GET') {
      const studentId = getQueryParam(req, 'studentId');
      if (!studentId) {
        sendJson(res, 400, { error: 'studentId query parameter is required.' });
        return;
      }
      const recommendation = await getOrGenerateRecommendations({
        studentId,
        forceRegenerate: false,
        clientIp: getClientIp(req),
      });
      sendJson(res, 200, { recommendation });
      return;
    }

    if (req.method === 'POST') {
      const body = await readJsonBody<{
        studentId?: string;
        force?: boolean;
        focusQuestion?: string;
      }>(req);

      if (!body.studentId || typeof body.studentId !== 'string') {
        sendJson(res, 400, { error: 'studentId is required.' });
        return;
      }
      if (body.focusQuestion && body.focusQuestion.length > 300) {
        sendJson(res, 400, { error: 'Study question must be 300 characters or fewer.' });
        return;
      }

      const recommendation = await getOrGenerateRecommendations({
        studentId: body.studentId,
        forceRegenerate: Boolean(body.force),
        focusQuestion: body.focusQuestion,
        clientIp: getClientIp(req),
      });
      sendJson(res, 200, { recommendation });
      return;
    }

    sendJson(res, 405, { error: 'Method not allowed.' });
  } catch (err) {
    handleApiError(res, err);
  }
}
