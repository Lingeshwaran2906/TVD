import { createSessionCookie, json } from '../_shared/auth';
import type { Env } from '../_shared/auth';
import { enforceRateLimit, rateLimited } from '../_shared/rateLimit';

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }): Promise<Response> => {
  if (!env.TVD_ADMIN_PASSWORD || !env.TVD_SESSION_SECRET) {
    return json({ error: 'Admin authentication is not configured on this deployment.' }, 503);
  }

  let rate;
  try {
    rate = await enforceRateLimit(request, env, 'admin-login', 5, 15 * 60);
  } catch {
    return json({ error: 'Admin login is temporarily unavailable. Please try again later.' }, 503);
  }
  if (!rate.allowed) return rateLimited(rate.retryAfterSeconds);

  let body: { passcode?: unknown };
  try {
    body = await request.json() as { passcode?: unknown };
  } catch {
    return json({ error: 'Invalid request body.' }, 400);
  }

  const passcode = typeof body.passcode === 'string' ? body.passcode : '';
  if (!passcode || passcode.length > 256 || passcode !== env.TVD_ADMIN_PASSWORD) {
    return json({ error: 'Invalid administrator passcode.' }, 401);
  }

  return new Response(JSON.stringify({ success: true }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Set-Cookie': await createSessionCookie(env),
    },
  });
};
