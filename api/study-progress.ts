import { ServerResponse } from 'node:http';
import { StudentStudyProgress } from '../src/types';
import { ApiRequest, handleApiError, readJsonBody, sendJson } from '../server/httpUtils';
import { saveStudyProgressInDB } from '../server/repository';

export default async function handler(req: ApiRequest, res: ServerResponse) {
  if (req.method !== 'PUT' && req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  try {
    const body = await readJsonBody<{ progress?: StudentStudyProgress }>(req);
    if (!body.progress || !body.progress.studentId) {
      sendJson(res, 400, { error: 'Valid student study progress payload is required.' });
      return;
    }
    const saved = await saveStudyProgressInDB(body.progress);
    sendJson(res, 200, { progress: saved });
  } catch (err) {
    handleApiError(res, err);
  }
}
