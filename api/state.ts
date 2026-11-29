import { ServerResponse } from 'node:http';
import { validateImportedSnapshot } from '../src/storage/db';
import { ApiRequest, handleApiError, readJsonBody, sendJson } from '../server/httpUtils';
import {
  clearAllDebriefsInServerDB,
  importSnapshotInServerDB,
  loadSharedState,
  resetDemoDataInServerDB,
} from '../server/repository';

export default async function handler(req: ApiRequest, res: ServerResponse) {
  try {
    if (req.method === 'GET') {
      const state = await loadSharedState();
      sendJson(res, 200, state);
      return;
    }

    if (req.method === 'POST') {
      const body = await readJsonBody<{ action?: string; snapshot?: unknown }>(req);
      if (body.action === 'reset-demo') {
        const state = await resetDemoDataInServerDB();
        sendJson(res, 200, state);
        return;
      }
      if (body.action === 'clear-debriefs') {
        const state = await clearAllDebriefsInServerDB();
        sendJson(res, 200, state);
        return;
      }
      if (body.action === 'import') {
        const check = validateImportedSnapshot(body.snapshot);
        if (!check.ok) {
          sendJson(res, 400, { error: check.error });
          return;
        }
        const state = await importSnapshotInServerDB(check.snapshot);
        sendJson(res, 200, state);
        return;
      }
      sendJson(res, 400, { error: 'Unsupported state action.' });
      return;
    }

    sendJson(res, 405, { error: 'Method not allowed.' });
  } catch (err) {
    handleApiError(res, err);
  }
}
