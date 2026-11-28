import { hasAdminSession, json } from '../_shared/auth';
import type { Env } from '../_shared/auth';

export const onRequestGet = async ({ request, env }: { request: Request; env: Env }): Promise<Response> =>
  json({ authenticated: await hasAdminSession(request, env) });
