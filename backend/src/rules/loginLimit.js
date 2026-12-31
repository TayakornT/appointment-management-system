// Slows down password guessing: after 5 wrong passwords, an email must wait 15 minutes.
// The counts are kept in memory, so restarting the backend clears them.
import { HttpError } from '../middleware/httpError.js';

const LIMIT = 5;
const WAIT = 15 * 60 * 1000;
const attempts = new Map(); // email -> { count, until }

export function checkLoginLimit(email) {
  const now = Date.now();
  for (const [key, entry] of attempts) if (entry.until <= now) attempts.delete(key);
  const entry = attempts.get(email);
  if (entry?.count >= LIMIT) {
    throw new HttpError(429, `Too many wrong passwords. Try again in ${Math.ceil((entry.until - now) / 60000)} minutes.`);
  }
  // Counted before the password is checked, so that many requests at once cannot get around the limit
  attempts.set(email, { count: (entry?.count ?? 0) + 1, until: entry?.until ?? now + WAIT });
}

export const clearLoginLimit = (email) => attempts.delete(email);
