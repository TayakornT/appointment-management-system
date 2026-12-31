// Dates are "2027-01-07" and times are "14:15", always in Thailand time.
const DAY = 86400000;
const asDate = (date) => new Date(`${date}T00:00:00Z`);
const format = (options) => {
  const formatter = new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' });
  return (date) => formatter.format(asDate(date)).replace(',', '');
};

// A date field also reports half-typed years, such as 0002 or 202712. Those are not used.
export const isDay = (text) => /^20\d{2}-\d{2}-\d{2}$/.test(text);

export const today = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
export const nowMinutes = () => { const d = new Date(Date.now() + 7 * 3600000); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
export const addDays = (date, days) => new Date(asDate(date).getTime() + days * DAY).toISOString().slice(0, 10);
export const weekday = (date) => asDate(date).getUTCDay() || 7; // Monday is 1
export const monday = (date) => addDays(date, 1 - weekday(date));
export const minutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
export const clock = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

export const longDate = format({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const shortDate = format({ weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
export const dayName = format({ weekday: 'short' });
export const dayNumber = format({ day: 'numeric' });
export const dayMonth = format({ day: 'numeric', month: 'short' });
export const monthYear = format({ month: 'short', year: 'numeric' });
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const baht = (price) => `${price.toLocaleString('en-US')} baht`;
export const STATUS = { pending: 'Pending', confirmed: 'Confirmed', completed: 'Completed', cancelled: 'Cancelled', no_show: 'No-show' };
