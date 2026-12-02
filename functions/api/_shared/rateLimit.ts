import type { Env } from './auth';

interface RateLimitRow {
  request_count: number;
  window_started_at: number;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

/**
 * Fixed-window rate limiting backed by D1 so limits are shared across
 * Cloudflare Pages isolates and deployments. IP addresses are HMAC-hashed;
 * raw client addresses are never written to the database.
 */
export async function enforceRateLimit(
  request: Request,
  env: Env,
  scope: string,
  limit: number,
  windowSeconds: number,
): Promise<RateLimitResult> {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const keyMaterial = `${scope}:${ip}`;
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(env.TVD_SESSION_SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const digest = await crypto.subtle.sign('HMAC', cryptoKey, new TextEncoder().encode(keyMaterial));
  const key = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');

  const row = await env.TVD_DB.prepare(
    `INSERT INTO request_rate_limits (rate_key, window_started_at, request_count)
     VALUES (?, unixepoch(), 1)
     ON CONFLICT(rate_key) DO UPDATE SET
       request_count = CASE
         WHEN request_rate_limits.window_started_at <= unixepoch() - ? THEN 1
         ELSE request_rate_limits.request_count + 1
       END,
       window_started_at = CASE
         WHEN request_rate_limits.window_started_at <= unixepoch() - ? THEN unixepoch()
         ELSE request_rate_limits.window_started_at
       END
     RETURNING request_count, window_started_at`,
  ).bind(key, windowSeconds, windowSeconds).first<RateLimitRow>();

  if (!row) throw new Error('Rate limit storage is unavailable.');
  const allowed = row.request_count <= limit;
  const retryAfterSeconds = Math.max(1, windowSeconds - (Math.floor(Date.now() / 1000) - row.window_started_at));
  return { allowed, retryAfterSeconds };
}

export function rateLimited(retryAfterSeconds: number): Response {
  return new Response(JSON.stringify({ error: 'Too many requests. Please wait before trying again.' }), {
    status: 429,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, max-age=0',
      'Retry-After': String(retryAfterSeconds),
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
