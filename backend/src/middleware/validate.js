// Checks a request before it reaches the controller.
import { checkEmail } from '../rules/email.js';
import { checkPassword } from '../rules/password.js';
import { isDate, isTime } from '../rules/time.js';
import { ADMIN, STAFF } from './allow.js';
import { HttpError } from './httpError.js';

const LARGEST_ID = 2147483647; // the largest PostgreSQL INTEGER

/* ---------- Rules: each returns the clean value, or throws a message ---------- */

const text = (max) => (value) => {
  const clean = String(value).trim();
  // Line breaks and invisible characters can make a name look like something else
  if (/[\p{Cc}\u200E\u200F\u202A-\u202E\u2066-\u2069]/u.test(clean)) throw 'Remove line breaks and invisible characters';
  if (clean.length > max) throw `Use ${max} characters or fewer`;
  return clean;
};

// A name needs at least one letter or number, so that it can be seen in a list
const name = (max) => (value) => {
  const clean = text(max)(value);
  if (!/[\p{L}\p{N}]/u.test(clean)) throw 'Use at least one letter or number';
  return clean;
};

const pattern = (expression, message) => (value) => {
  const clean = String(value).trim();
  if (!expression.test(clean)) throw message;
  return clean;
};

const whole = (min, max, message) => (value) => {
  if (!['string', 'number'].includes(typeof value)) throw message;
  const clean = String(value).trim();
  if (!/^[0-9]{1,10}$/.test(clean) || Number(clean) < min || Number(clean) > max) throw message;
  return Number(clean);
};

const date = (value) => {
  if (!isDate(String(value))) throw 'Enter a valid date as YYYY-MM-DD';
  return String(value);
};

const time = (value) => {
  if (!isTime(String(value))) throw 'Enter a time on a quarter of an hour, such as 14:15';
  return String(value);
};

const yesNo = (value) => {
  if (typeof value !== 'boolean') throw 'Choose yes or no';
  return value;
};

// A price in baht with at most two decimals
const price = (value) => {
  const clean = String(value).trim();
  if (!/^[0-9]{1,6}(\.[0-9]{1,2})?$/.test(clean)) throw 'Enter a price from 0 to 999,999';
  return Number(clean);
};

const serviceLength = (value) => {
  const minutes = whole(15, 480, 'Enter 15 to 480 minutes')(value);
  if (minutes % 15) throw 'Use steps of 15 minutes';
  return minutes;
};

// A password that is only compared, so it is not trimmed or checked further
const typedPassword = (value) => {
  if (typeof value !== 'string' || value.length > 128) throw 'Enter your password';
  return value;
};

const phone = pattern(/^\+?[0-9][0-9 -]{7,18}$/, 'Enter a phone number such as 081 555 0100');

const staffRole = (value) => {
  if (![STAFF, ADMIN].includes(value)) throw 'Choose a role';
  return value;
};

// A list of IDs, without repeats
const idList = (value) => {
  if (!Array.isArray(value) || value.length > 200) throw 'Choose from the list';
  return [...new Set(value.map(whole(1, LARGEST_ID, 'Choose from the list')))];
};
idList.takesList = true;

// Weekly working hours: [{ weekday: 1 to 7, start: '10:00', end: '19:00' }]. Monday is 1.
const weekHours = (value) => {
  if (!Array.isArray(value) || value.length > 21) throw 'Enter the working hours';
  const rows = value.map((row) => {
    if (!Number.isInteger(row?.weekday) || row.weekday < 1 || row.weekday > 7) throw 'Choose a day of the week';
    if (!isTime(row.start) || !isTime(row.end)) throw 'Use times on a quarter of an hour, such as 10:15';
    if (row.end <= row.start) throw 'The end must be later than the start';
    return { weekday: row.weekday, start: row.start, end: row.end };
  }).sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start));
  if (rows.some((row, i) => rows[i + 1]?.weekday === row.weekday && rows[i + 1].start < row.end)) throw 'The hours of one day overlap';
  return rows;
};
weekHours.takesList = true;

// The field may be left empty, and is then saved as null
const optional = (rule) => Object.assign((value, body) => rule(value, body), rule, { optional: true });

/* ---------- One set of rules for each table ---------- */

const id = (message) => whole(1, LARGEST_ID, message);

export const registerRules = { full_name: name(100), email: checkEmail, phone, password: checkPassword };
export const loginRules = { email: text(254), password: typedPassword };
export const profileRules = { full_name: name(100), phone };
export const newPasswordRules = { current_password: typedPassword, password: checkPassword };

export const customerRules = { full_name: name(100), phone };
export const customerUpdateRules = { ...customerRules, is_active: yesNo };
export const connectRules = { customer_id: id('Choose a customer') };
export const staffRules = {
  full_name: name(100), phone: optional(phone), email: checkEmail, password: checkPassword, role: staffRole, is_active: yesNo, service_ids: optional(idList),
};
export const staffUpdateRules = { ...staffRules, password: optional(checkPassword) };
export const categoryRules = { category_name: name(60) };
export const serviceRules = {
  service_name: name(100), category_id: id('Choose a category'), length_minutes: serviceLength, price, description: optional(text(500)), is_active: yesNo, staff_ids: optional(idList),
};

export const hoursRules = { hours: weekHours };
export const timeOffRules = { start_date: date, start_time: time, end_date: date, end_time: time, reason: optional(text(200)) };
export const bookingRules = { service_id: id('Choose a service'), staff_id: optional(id('Choose a staff member')), date, start: time, customer_id: optional(id('Choose a customer')), price: optional(price) };
export const moveRules = { staff_id: optional(id('Choose a staff member')), date, start: time };
const newStatus = (value) => {
  if (!['confirmed', 'cancelled', 'completed', 'no_show'].includes(value)) throw 'Choose a status from the list';
  return value;
};
export const statusRules = { status: newStatus, reason: optional(text(300)) };

/* ---------- Middleware ---------- */

export const validateBody = (rules) => (req, res, next) => {
  const body = req.body ?? {};
  const clean = {};
  const fields = {};
  for (const [name, rule] of Object.entries(rules)) {
    const value = body[name];
    const empty = value === undefined || value === null || (typeof value === 'string' && value.trim() === '');
    if (empty) {
      if (rule.optional) clean[name] = null;
      else fields[name] = 'Fill in this field';
      continue;
    }
    if (typeof value === 'object' && !rule.takesList) {
      fields[name] = 'Enter text or a number';
      continue;
    }
    try {
      clean[name] = rule(value, body);
    } catch (message) {
      if (typeof message !== 'string') throw message; // a mistake in the code, not in the input
      fields[name] = message;
    }
  }
  if (Object.keys(fields).length) throw new HttpError(400, 'Some fields need attention', fields);
  req.body = clean; // unknown fields are dropped here
  next();
};

export function validateId(req, res, next) {
  const { id } = req.params;
  if (!/^[0-9]{1,10}$/.test(id) || Number(id) < 1 || Number(id) > LARGEST_ID) throw new HttpError(400, 'The ID must be a positive whole number');
  next();
}
