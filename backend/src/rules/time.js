// Dates and times. The salon always uses Thailand time (BR-09), wherever the server is.
// Inside one day, times are minutes after midnight: 14:15 is 855.

export const ZONE = 'Asia/Bangkok';
const OFFSET = '+07:00'; // Thailand has no summer time
const MINUTE = 60000;
export const DAY_MINUTES = 24 * 60;

export function isDate(text) {
  if (!/^20[0-9]{2}-[0-9]{2}-[0-9]{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !isNaN(date) && date.toISOString().slice(0, 10) === text; // refuses 30 February
}

// Appointments start on a quarter of an hour (BR-04)
export const isTime = (text) => typeof text === 'string' && /^([01][0-9]|2[0-3]):(00|15|30|45)$/.test(text);

export const toInstant = (date, time) => new Date(`${date}T${time}:00${OFFSET}`);
export const minutesOf = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
export const timeOf = (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
export const minutesInto = (date, instant) => (new Date(instant) - toInstant(date, '00:00')) / MINUTE;

export const dateOf = (instant) => new Date(new Date(instant).getTime() + 7 * 60 * MINUTE).toISOString().slice(0, 10);
export const today = () => dateOf(new Date());
export const addDays = (date, days) => new Date(new Date(`${date}T00:00:00Z`).getTime() + days * DAY_MINUTES * MINUTE).toISOString().slice(0, 10);
export const weekdayOf = (date) => new Date(`${date}T00:00:00Z`).getUTCDay() || 7; // Monday is 1, Sunday is 7
