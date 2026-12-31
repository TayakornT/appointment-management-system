// Checks the options after the ? in an address, such as ?page=2&status=pending.
import { HttpError } from '../middleware/httpError.js';
import { addDays, isDate, today } from './time.js';

const STATUSES = ['pending', 'confirmed', 'completed', 'cancelled', 'no_show'];

const whole = (max, message) => (text) => {
  if (!/^[0-9]{1,10}$/.test(text) || Number(text) < 1 || Number(text) > max) throw message;
  return Number(text);
};
const oneOf = (list) => (text) => {
  if (!list.includes(text)) throw `Use one of: ${list.join(', ')}`;
  return text;
};
const id = whole(2147483647, 'Use a positive whole number');
const date = (text) => {
  if (!isDate(text)) throw 'Use a date as YYYY-MM-DD';
  return text;
};

// Each option has a check, and the value that is used when it is missing
const OPTIONS = {
  search: [(text) => { if (text.length > 100) throw 'Use 100 characters or fewer'; return text.replaceAll('\0', '').trim(); }, ''],
  page: [whole(1000000, 'Use a positive whole number'), 1],
  size: [whole(100, 'Use 1 to 100'), 10],
  from: [date, null],
  to: [date, null],
  date: [date, null],
  status: [(text) => text.split(',').map(oneOf(STATUSES)), []],
  service_id: [id, null],
  staff_id: [id, null],
  category_id: [id, null],
  customer_id: [id, null],
  appointment_id: [id, null],
  when: [oneOf(['coming', 'past']), null],
  order: [oneOf(['newest', 'time', 'latest']), 'newest'],
};

export function readOptions(queryText, ...names) {
  const options = {};
  const fields = {};
  for (const name of names) {
    const [check, standard] = OPTIONS[name];
    const value = queryText[name];
    try {
      if (value !== undefined && typeof value !== 'string') throw 'Use this option once';
      options[name] = value === undefined || value === '' ? standard : check(value);
    } catch (message) {
      if (typeof message !== 'string') throw message;
      fields[name] = message;
    }
  }
  if (options.from && options.to && options.from > options.to) fields.to = 'The end must not be before the start';
  if (Object.keys(fields).length) throw new HttpError(400, 'Some options need attention', fields);
  return options;
}

// A period for reports and schedules, at most `most` days long
export function readPeriod(queryText, most, standard = 30) {
  const { from, to } = readOptions(queryText, 'from', 'to');
  const end = to ?? (from ? addDays(from, standard - 1) : today());
  const start = from ?? addDays(end, 1 - standard);
  if (start > end) throw new HttpError(400, 'Some options need attention', { to: 'The end must not be before the start' });
  if (addDays(start, most - 1) < end) throw new HttpError(400, 'Some options need attention', { to: `Choose at most ${most} days` });
  return { from: start, to: end };
}
