// The login cookie. JavaScript in the browser cannot read it (httpOnly).
import { env } from '../config/env.js';
import { SESSION_HOURS } from '../services/auth.service.js';

const NAME = 'salon_session';
const options = { httpOnly: true, sameSite: 'strict', secure: env.cookieSecure, path: '/' };

export const setSessionCookie = (res, token) => res.cookie(NAME, token, { ...options, maxAge: SESSION_HOURS * 60 * 60 * 1000 });
export const clearSessionCookie = (res) => res.clearCookie(NAME, options);

export function readSessionCookie(req) {
  const part = (req.headers.cookie ?? '').split(';').map((x) => x.trim()).find((x) => x.startsWith(`${NAME}=`));
  const token = part?.slice(NAME.length + 1);
  return /^[\w-]{43}$/.test(token ?? '') ? token : undefined;
}
