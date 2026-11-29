import { ServerResponse } from 'node:http';
import { ApiRequest, handleApiError, readJsonBody, sendJson } from '../server/httpUtils';
import { reassignStudentInstructorInDB } from '../server/repository';

export default async function handler(req: ApiRequest, res: ServerResponse) {
  if (req.method !== 'PATCH' && req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  try {
    const body = await readJsonBody<{ studentId?: string; instructorId?: string }>(req);
    if (!body.studentId || !body.instructorId) {
      sendJson(res, 400, { error: 'studentId and instructorId are required.' });
      return;
    }
    const updated = await reassignStudentInstructorInDB(body.studentId, body.instructorId);
    sendJson(res, 200, { student: updated });
  } catch (err) {
    handleApiError(res, err);
  }
}
