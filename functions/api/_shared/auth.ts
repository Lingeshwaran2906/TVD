export interface Env {
  TVD_DB: D1Database;
  TVD_ADMIN_PASSWORD: string;
  TVD_SESSION_SECRET: string;
}

interface D1Result<T = Record<string, unknown>> {
  results?: T[];
  success: boolean;
}

interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<{ success: boolean }>;
}

interface D1Database {
  prepare(query: string): D1Statement;
}

const COOKIE_NAME = 'tvd_admin_session';
const SESSION_TTL_SECONDS = 60 * 60 * 8;
const encoder = new TextEncoder();

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function fromBase64Url(value: string): Uint8Array {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function signature(payload: string, secret: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(payload)));
}

export async function createSessionCookie(env: Env): Promise<string> {
  const payload = String(Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS);
  const signed = toBase64Url(await signature(payload, env.TVD_SESSION_SECRET));
  return `${COOKIE_NAME}=${payload}.${signed}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${SESSION_TTL_SECONDS}`;
}

export async function hasAdminSession(request: Request, env: Env): Promise<boolean> {
  const cookieHeader = request.headers.get('Cookie') || '';
  const match = cookieHeader.split(';').map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE_NAME}=`));
  if (!match) return false;

  const token = match.slice(COOKIE_NAME.length + 1);
  const separator = token.indexOf('.');
  if (separator < 1) return false;

  const payload = token.slice(0, separator);
  const suppliedSignature = token.slice(separator + 1);
  const expiresAt = Number(payload);
  if (!Number.isFinite(expiresAt) || expiresAt <= Math.floor(Date.now() / 1000)) return false;

  try {
    const expected = await signature(payload, env.TVD_SESSION_SECRET);
    const supplied = fromBase64Url(suppliedSignature);
    if (expected.length !== supplied.length) return false;
    let difference = 0;
    expected.forEach((byte, index) => { difference |= byte ^ supplied[index]; });
    return difference === 0;
  } catch {
    return false;
  }
}

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export function unauthorized(): Response {
  return json({ error: 'Administrator authentication required.' }, 401);
}

export function clearSessionCookie(): string {
  return `${COOKIE_NAME}=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`;
}
