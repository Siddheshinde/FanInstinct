import match from '../src/data/match.json' with { type: 'json' };
import { geminiConfig } from './config.mjs';
import { analyze, parseRequest, ApiError } from './analysis.ts';

const windowMs = 60_000;
const maxBodyBytes = 8192;
const buckets = new Map();
let globalBucket = { count: 0, until: 0 };

function rateLimit(req) {
  const now = Date.now();
  if (now >= globalBucket.until) globalBucket = { count: 0, until: now + windowMs };
  for (const [key, bucket] of buckets) if (bucket.until <= now) buckets.delete(key);
  const address = process.env.VERCEL ? req.headers['x-vercel-forwarded-for'] : undefined;
  const ip = String(address ?? req.socket?.remoteAddress ?? 'local').split(',')[0].trim();
  const bucket = buckets.get(ip) ?? { count: 0, until: now + windowMs };
  if (bucket.count >= 12 || globalBucket.count >= 45) throw new ApiError(429, 'Too many requests. Wait a minute and try again.');
  bucket.count++;
  globalBucket.count++;
  buckets.set(ip, bucket);
}

function validateOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return;
  let url;
  try { url = new URL(origin); } catch { throw new ApiError(403, 'Origin rejected.'); }
  if (!['http:', 'https:'].includes(url.protocol) || url.host !== req.headers.host) {
    throw new ApiError(403, 'Origin rejected.');
  }
}

async function readBody(req) {
  if (Number(req.headers['content-length']) > maxBodyBytes) throw new ApiError(413, 'Request too large.');
  let body = req.body;
  if (body === undefined) {
    const chunks = [];
    let bytes = 0;
    for await (const chunk of req) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      bytes += buffer.length;
      if (bytes > maxBodyBytes) throw new ApiError(413, 'Request too large.');
      chunks.push(buffer);
    }
    body = Buffer.concat(chunks).toString('utf8');
  } else {
    if (Buffer.isBuffer(body)) body = body.toString('utf8');
    const serialized = typeof body === 'string' ? body : JSON.stringify(body);
    if (Buffer.byteLength(serialized) > maxBodyBytes) throw new ApiError(413, 'Request too large.');
  }
  if (typeof body !== 'string') return body;
  try { return JSON.parse(body); } catch { throw new ApiError(400, 'Invalid JSON.'); }
}

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const controller = new AbortController();
  const onClose = () => controller.abort();
  res.once('close', onClose);
  const send = (status, body) => {
    if (res.destroyed) return;
    res.statusCode = status;
    res.end(JSON.stringify(body));
  };
  try {
    if (req.method === 'HEAD') {
      res.setHeader('X-Analysis-Available', geminiConfig().key ? 'yes' : 'no');
      res.statusCode = 200;
      res.end();
      return;
    }
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'HEAD, POST');
      throw new ApiError(405, 'POST required.');
    }
    const mediaType = String(req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
    if (mediaType !== 'application/json') throw new ApiError(415, 'JSON required.');
    validateOrigin(req);
    const request = parseRequest(await readBody(req), match);
    const config = geminiConfig();
    if (config.key) rateLimit(req);
    const result = await analyze(match, request, {
      ...config, signal: controller.signal,
    });
    send(200, { result });
  } catch (error) {
    if (error instanceof ApiError && error.status === 429 && !res.destroyed) res.setHeader('Retry-After', '60');
    send(error instanceof ApiError ? error.status : 500, {
      error: error instanceof ApiError ? error.message : 'Unexpected server error.',
    });
  } finally {
    res.removeListener('close', onClose);
  }
}
