import http from 'node:http';
import aiRecommendationsHandler from '../api/ai-recommendations';
import debriefsHandler from '../api/debriefs';
import healthHandler from '../api/health';
import stateHandler from '../api/state';
import studentsHandler from '../api/students';
import studyProgressHandler from '../api/study-progress';
import { getServerConfig } from './env';
import { sendJson } from './httpUtils';

const cfg = getServerConfig();

const server = http.createServer(async (req, res) => {
  const pathname = new URL(req.url || '/', 'http://127.0.0.1').pathname;

  switch (pathname) {
    case '/api/health':
      await healthHandler(req, res);
      return;
    case '/api/state':
      await stateHandler(req, res);
      return;
    case '/api/debriefs':
      await debriefsHandler(req, res);
      return;
    case '/api/students':
      await studentsHandler(req, res);
      return;
    case '/api/study-progress':
      await studyProgressHandler(req, res);
      return;
    case '/api/ai-recommendations':
      await aiRecommendationsHandler(req, res);
      return;
    default:
      sendJson(res, 404, { error: `Unknown API route: ${pathname}` });
  }
});

server.listen(cfg.localApiPort, '127.0.0.1', () => {
  console.log(
    `[flight-debrief-api] Listening on http://127.0.0.1:${cfg.localApiPort} | AI Provider: ${cfg.aiProvider} (${cfg.aiModel}) | Key configured: ${Boolean(cfg.geminiApiKey)}`
  );
});
