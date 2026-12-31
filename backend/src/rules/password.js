// Password rules and hashing. Passwords are never stored or logged.
import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(crypto.scrypt);

// scrypt is slow and uses a lot of memory on purpose, which makes guessing expensive
const N = 65536;
const R = 8;
const P = 2;
const LENGTH = 32;

// Passwords that attackers try first, without the numbers and symbols that people add to them
const COMMON = new Set(['password', 'passw', 'passwort', 'qwerty', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm', 'qwertz', 'iloveyou', 'letmein', 'welcome', 'admin',
  'administrator', 'abc', 'abcdefghij', 'abcdefghijk', 'football', 'baseball', 'basketball', 'princess', 'sunshine', 'superman', 'batman', 'dragon', 'monkey',
  'master', 'shadow', 'starwars', 'pokemon', 'michael', 'jordan', 'charlie', 'whatever', 'trustno', 'login', 'secret', 'changeme', 'default', 'guest', 'salon',
  'chaba', 'customer', 'university', 'thailand', 'naresuan', 'qazwsx', 'qazwsxedc', 'qwer', 'qwe', 'asdf', 'zaq', 'computer', 'internet', 'samsung', 'google', 'facebook']);
// Rows of keys, forwards and backwards, and mixed such as 1q2w3e4r
const KEYS = ['01234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm', '1q2w3e4r5t6y7u8i9o0p', '1qaz2wsx3edc4rfv5tgb6yhn7ujm', 'abcdefghijklmnopqrstuvwxyz'];
const ROWS = [...KEYS, ...KEYS.map((row) => [...row].reverse().join(''))];

// Returns the password, or throws a message. `account` has the name and email, which may not be in it.
export function checkPassword(value, account = {}) {
  if (typeof value !== 'string') throw 'Enter a password';
  if (value.length < 10) throw 'Use at least 10 characters';
  if (value.length > 128) throw 'Use 128 characters or fewer';
  if (new Set(value).size < 5) throw 'Use more different characters';

  const small = value.toLowerCase();
  const letters = small.replace(/[^a-z]/g, '');
  if (/^[0-9]+$/.test(value) || COMMON.has(letters) || ROWS.some((row) => row.includes(small))) throw 'This password is too easy to guess';

  const own = [String(account.email ?? '').split('@')[0], ...String(account.full_name ?? '').split(/\s+/)];
  if (own.some((part) => part.length >= 4 && small.includes(part.toLowerCase()))) throw 'Do not use your name or email in the password';
  return value;
}

const derive = (password, salt, n, r, p, length) => scrypt(password.normalize('NFKC'), salt, length, { N: n, r, p, maxmem: 256 * n * r });

// The result holds the settings, a random salt and the hash: scrypt$N$r$p$salt$hash
export async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = await derive(password, salt, N, R, P, LENGTH);
  return ['scrypt', N, R, P, salt.toString('base64'), hash.toString('base64')].join('$');
}

export async function passwordMatches(password, stored) {
  const [, n, r, p, salt, hash] = stored.split('$');
  const expected = Buffer.from(hash, 'base64');
  const actual = await derive(password, Buffer.from(salt, 'base64'), Number(n), Number(r), Number(p), expected.length);
  return crypto.timingSafeEqual(actual, expected);
}
