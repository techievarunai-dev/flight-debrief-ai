import { ServerResponse } from 'node:http';
import { FlightDebriefAI } from '../server/ai/flightDebriefAI';
import {
  ApiRequest,
  getClientIp,
  handleApiError,
  readJsonBody,
  sendJson,
} from '../server/httpUtils';
import { loadSharedState } from '../server/repository';
import { ConversationTurn, SupportedLanguage } from '../src/types';

export default async function handler(req: ApiRequest, res: ServerResponse) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  try {
    const body = await readJsonBody<{
      studentId?: string;
      flightDate?: string;
      aircraftType?: string;
      exercise?: string;
      language?: SupportedLanguage;
      transcript?: ConversationTurn[];
      existingLearningGaps?: string[];
      forceRetry?: boolean;
    }>(req);

    if (!body.studentId || !Array.isArray(body.transcript)) {
      sendJson(res, 400, { error: 'studentId and transcript array are required.' });
      return;
    }

    // Load authoritative instructor-approved history from shared storage
    let approvedDebriefs: Awaited<ReturnType<typeof loadSharedState>>['debriefs'] = [];
    try {
      const state = await loadSharedState();
      approvedDebriefs = state.debriefs.filter(
        (d) => d.studentId === body.studentId && d.status === 'APPROVED'
      );
    } catch {
      // Proceed even if shared DB is unavailable; student transcript is primary input
    }

    const analysis = await FlightDebriefAI.analyzeReflection({
      studentId: body.studentId,
      flightDate: body.flightDate,
      aircraftType: body.aircraftType,
      exercise: body.exercise,
      language: body.language,
      transcript: body.transcript,
      approvedDebriefs,
      existingLearningGaps: body.existingLearningGaps,
      forceRetry: Boolean(body.forceRetry),
      clientIp: getClientIp(req),
    });

    sendJson(res, 200, { analysis });
  } catch (err) {
    handleApiError(res, err);
  }
}
