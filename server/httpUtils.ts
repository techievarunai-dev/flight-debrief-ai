import { IncomingMessage, ServerResponse } from 'node:http';
import { DatabaseUnavailableError } from './repository';

export interface ApiRequest extends IncomingMessage {
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
}

export function sendJson(
  res: ServerResponse,
  statusCode: number,
  data: unknown
): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

export async function readJsonBody<T = Record<string, unknown>>(
  req: ApiRequest
): Promise<T> {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      return (req.body.trim() ? JSON.parse(req.body) : {}) as T;
    }
    return req.body as T;
  }

  const chunks: Buffer[] = [];
  let totalBytes = 0;
  const MAX_BODY_BYTES = 1_048_576; // 1 MB safety cap

  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.length;
    if (totalBytes > MAX_BODY_BYTES) {
      throw new Error('Request payload exceeds 1 MB limit.');
    }
    chunks.push(buf);
  }

  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {} as T;
  return JSON.parse(raw) as T;
}

export function getQueryParam(req: ApiRequest, key: string): string | undefined {
  if (req.query && key in req.query) {
    const val = req.query[key];
    return Array.isArray(val) ? val[0] : val;
  }
  const url = new URL(req.url || '/', 'http://localhost');
  return url.searchParams.get(key) ?? undefined;
}

export function getClientIp(req: ApiRequest): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  if (Array.isArray(fwd) && fwd.length > 0) {
    return fwd[0];
  }
  return req.socket?.remoteAddress || 'unknown';
}

export function handleApiError(res: ServerResponse, err: unknown): void {
  if (err instanceof DatabaseUnavailableError) {
    sendJson(res, 503, {
      error: err.message,
      code: 'DATABASE_UNAVAILABLE',
    });
    return;
  }
  if (err instanceof SyntaxError) {
    sendJson(res, 400, { error: 'Invalid JSON request body.' });
    return;
  }
  const message = err instanceof Error ? err.message : 'Internal server error.';
  sendJson(res, 400, { error: message });
}
