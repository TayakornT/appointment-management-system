// Checking a password is slow on purpose, so somebody could overload the server by sending many
// logins or registrations. Each network address may send 200 of them in 10 minutes.
import { env } from '../config/env.js';
import { HttpError } from './httpError.js';

const LIMIT = 200;
const TIME = 10 * 60 * 1000;

// In production, all requests come through the hosting service, which adds the visitor's address
const addressOf = (req) => (env.addressHeader && req.headers?.[env.addressHeader]) || req.ip;

export function limitHashing(limit = LIMIT) {
  const visits = new Map(); // address -> { count, until }
  return (req, res, next) => {
    const now = Date.now();
    for (const [key, entry] of visits) if (entry.until <= now) visits.delete(key);
    const entry = visits.get(addressOf(req)) ?? { count: 0, until: now + TIME };
    entry.count += 1;
    visits.set(addressOf(req), entry);
    if (entry.count > limit) throw new HttpError(429, 'Too many attempts. Wait a few minutes and try again.');
    next();
  };
}
