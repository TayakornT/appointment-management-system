// Accounts, login sessions and each person's own profile.
import crypto from 'node:crypto';
import { query, transaction } from '../config/database.js';
import { HttpError } from '../middleware/httpError.js';
import { checkLoginLimit, clearLoginLimit } from '../rules/loginLimit.js';
import { hashPassword, passwordMatches } from '../rules/password.js';

export const SESSION_HOURS = 8;

// Names are in customers or staff. The password hash is never selected here.
const USER = `
  SELECT u.user_id, u.email, u.role, c.customer_id, s.staff_id,
         COALESCE(c.full_name, s.full_name) AS full_name, COALESCE(c.phone, s.phone) AS phone, COALESCE(c.is_active, s.is_active) AS is_active
  FROM users u
  LEFT JOIN customers c ON c.user_id = u.user_id
  LEFT JOIN staff s ON s.user_id = u.user_id`;

// Checked when the email is unknown, so that both kinds of failure take the same time
const nobody = hashPassword(crypto.randomBytes(16).toString('hex'));
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

export async function findUser(id) {
  const [user] = await query(`${USER} WHERE u.user_id = $1`, [id]);
  return user;
}

// Returns the secret value for the cookie. The database only gets its hash.
export async function startSession(userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  await query('DELETE FROM sessions WHERE expires_at <= now()');
  await query('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + make_interval(hours => $3))', [hashToken(token), userId, SESSION_HOURS]);
  return token;
}

export const endSession = (token) => query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)]);

// The logged-in user, or undefined when the session is unknown or expired, or the person is not active
export async function findUserBySession(token) {
  const [user] = await query(
    `${USER} JOIN sessions x ON x.user_id = u.user_id
     WHERE x.token_hash = $1 AND x.expires_at > now() AND COALESCE(c.is_active, s.is_active)`,
    [hashToken(token)],
  );
  return user;
}

// Everybody can register, but only as a customer. Administrators create the staff accounts.
export async function register({ full_name, email, phone, password }) {
  const hash = await hashPassword(password);
  const id = await transaction(async (run) => {
    const [user] = await run("INSERT INTO users (email, password_hash, role) VALUES ($1, $2, 'customer') RETURNING user_id", [email, hash]);
    await run('INSERT INTO customers (user_id, full_name, phone) VALUES ($1, $2, $3)', [user.user_id, full_name, phone]);
    return user.user_id;
  });
  return findUser(id);
}

export async function login({ email, password }) {
  const key = email.toLowerCase();
  checkLoginLimit(key);
  const [found] = await query('SELECT user_id, password_hash FROM users WHERE email = $1', [key]);
  const correct = await passwordMatches(password, found?.password_hash ?? (await nobody));
  // The same message for both cases, so that nobody can find out which emails have accounts
  if (!found || !correct) throw new HttpError(401, 'The email or password is wrong');
  clearLoginLimit(key);
  const user = await findUser(found.user_id);
  if (!user.is_active) throw new HttpError(403, 'This account is not active. Please call the salon.');
  return user;
}

export async function updateProfile(user, { full_name, phone }) {
  const table = user.customer_id ? 'customers' : 'staff';
  await query(`UPDATE ${table} SET full_name = $1, phone = $2 WHERE user_id = $3`, [full_name, phone, user.user_id]);
  return findUser(user.user_id);
}

// The old password is asked again. All other logins of this person end.
export async function changePassword(user, { current_password, password }, token) {
  checkLoginLimit(user.email);
  const [{ password_hash }] = await query('SELECT password_hash FROM users WHERE user_id = $1', [user.user_id]);
  if (!(await passwordMatches(current_password, password_hash))) throw new HttpError(403, 'The current password is wrong', { current_password: 'The current password is wrong' });
  clearLoginLimit(user.email);
  const hash = await hashPassword(password);
  await transaction(async (run) => {
    await run('UPDATE users SET password_hash = $1 WHERE user_id = $2', [hash, user.user_id]);
    await run('DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2', [user.user_id, hashToken(token)]);
  });
}
