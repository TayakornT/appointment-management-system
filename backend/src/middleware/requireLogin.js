// Protects every route that comes after it. The user is available as req.user.
import { findUserBySession } from '../services/auth.service.js';
import { HttpError } from './httpError.js';
import { readSessionCookie } from './sessionCookie.js';

export async function requireLogin(req, res, next) {
  const token = readSessionCookie(req);
  req.user = token && (await findUserBySession(token));
  if (!req.user) throw new HttpError(401, 'Log in to continue');
  next();
}
