// Registration, login, logout and the profile of the logged-in person.
import * as auth from '../services/auth.service.js';
import { clearSessionCookie, readSessionCookie, setSessionCookie } from '../middleware/sessionCookie.js';

// Every login gets a new session, and an old one in the same browser is ended
async function openSession(req, res, user) {
  const old = readSessionCookie(req);
  if (old) await auth.endSession(old);
  setSessionCookie(res, await auth.startSession(user.user_id));
}

export async function register(req, res) {
  const user = await auth.register(req.body);
  await openSession(req, res, user);
  res.status(201).json({ user });
}

export async function login(req, res) {
  const user = await auth.login(req.body);
  await openSession(req, res, user);
  res.json({ user });
}

export async function logout(req, res) {
  const token = readSessionCookie(req);
  if (token) await auth.endSession(token);
  clearSessionCookie(res);
  res.status(204).end();
}

// The logged-in user, or null
export async function me(req, res) {
  const token = readSessionCookie(req);
  res.json({ user: (token && (await auth.findUserBySession(token))) || null });
}

export async function updateMe(req, res) {
  res.json({ user: await auth.updateProfile(req.user, req.body) });
}

export async function changePassword(req, res) {
  await auth.changePassword(req.user, req.body, readSessionCookie(req));
  res.status(204).end();
}
