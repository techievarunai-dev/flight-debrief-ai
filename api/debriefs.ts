import { ServerResponse } from 'node:http';
import { FlightDebrief } from '../src/types';
import {
  ApiRequest,
  getQueryParam,
  handleApiError,
  readJsonBody,
  sendJson,
} from '../server/httpUtils';
import { deleteDraftDebriefInDB, upsertDebriefInDB } from '../server/repository';

export default async function handler(req: ApiRequest, res: ServerResponse) {
  try {
    if (req.method === 'POST' || req.method === 'PUT') {
      const body = await readJsonBody<{ debrief?: FlightDebrief }>(req);
      if (!body.debrief) {
        sendJson(res, 400, { error: 'Missing debrief payload.' });
        return;
      }
      const saved = await upsertDebriefInDB(body.debrief);
      sendJson(res, 200, { debrief: saved });
      return;
    }

    if (req.method === 'DELETE') {
      const id = getQueryParam(req, 'id');
      if (!id) {
        sendJson(res, 400, { error: 'Missing debrief id query parameter.' });
        return;
      }
      await deleteDraftDebriefInDB(id);
      sendJson(res, 200, { deletedId: id });
      return;
    }

    sendJson(res, 405, { error: 'Method not allowed.' });
  } catch (err) {
    handleApiError(res, err);
  }
}
