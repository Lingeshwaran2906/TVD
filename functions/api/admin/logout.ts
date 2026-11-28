import { clearSessionCookie, json } from '../_shared/auth';

export const onRequestPost = async (): Promise<Response> => {
  const response = json({ success: true });
  response.headers.append('Set-Cookie', clearSessionCookie());
  return response;
};
