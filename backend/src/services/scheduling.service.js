// Working hours, time off, free times and the schedule.
import { query, transaction } from '../config/database.js';
import { HttpError } from '../middleware/httpError.js';
import { bookingWindow } from '../rules/booking.js';
import { freeTimes } from '../rules/freeTimes.js';
import { addDays, DAY_MINUTES, minutesInto, minutesOf, timeOf, toInstant, weekdayOf, ZONE } from '../rules/time.js';

const HOURS = "to_char(start_time, 'HH24:MI') AS start, to_char(end_time, 'HH24:MI') AS end";
const LOCAL = (column) => `to_char(${column} AT TIME ZONE '${ZONE}', 'YYYY-MM-DD HH24:MI')`;

// Open appointments that a change would leave without working time, for the message to the administrator
const describe = (a) => `${a.booking_number}: ${a.customer_name}, ${a.start}`;
const OPEN = `
  SELECT a.booking_number, a.starts_at, a.ends_at, c.full_name AS customer_name, ${LOCAL('a.starts_at')} AS start
  FROM appointments a JOIN customers c ON c.customer_id = a.customer_id
  WHERE a.staff_id = $1 AND a.status IN ('pending', 'confirmed') AND a.ends_at > now()`;

// Bookings, working hours and time off of one person never change at the same moment
async function lockStaff(run, id) {
  const [row] = await run('SELECT staff_id FROM staff WHERE staff_id = $1 FOR UPDATE', [id]);
  if (!row) throw new HttpError(404, 'This staff member does not exist');
}

/* ---------- Working hours ---------- */

export const findHours = (staffId) => query(`SELECT weekday, ${HOURS} FROM working_hours WHERE staff_id = $1 ORDER BY weekday, start_time`, [staffId]);

// Replaces the whole week. Appointments that are already booked stay, and are listed when they no longer fit.
export async function saveHours(staffId, hours) {
  const outside = await transaction(async (run) => {
    await lockStaff(run, staffId);
    await run('DELETE FROM working_hours WHERE staff_id = $1', [staffId]);
    for (const { weekday, start, end } of hours) {
      await run('INSERT INTO working_hours (staff_id, weekday, start_time, end_time) VALUES ($1, $2, $3, $4)', [staffId, weekday, start, end]);
    }
    return (await run(`${OPEN} ORDER BY a.starts_at`, [staffId])).filter((a) => {
      const date = a.start.slice(0, 10);
      const [from, to] = [minutesInto(date, a.starts_at), minutesInto(date, a.ends_at)];
      return !hours.some((h) => h.weekday === weekdayOf(date) && minutesOf(h.start) <= from && minutesOf(h.end) >= to);
    });
  });
  return { hours: await findHours(staffId), outside: outside.map(describe) };
}

/* ---------- Time off ---------- */

const TIME_OFF = `SELECT time_off_id, ${LOCAL('starts_at')} AS start, ${LOCAL('ends_at')} AS end, reason FROM time_off`;

export const findTimeOff = (staffId) => query(`${TIME_OFF} WHERE staff_id = $1 AND ends_at > now() ORDER BY starts_at`, [staffId]);

export async function addTimeOff(staffId, { start_date, start_time, end_date, end_time, reason }) {
  const [from, to] = [toInstant(start_date, start_time), toInstant(end_date, end_time)];
  if (to <= from) throw new HttpError(400, 'The end must be later than the start', { end_date: 'Choose an end after the start' });
  if (to <= new Date()) throw new HttpError(400, 'This time has already passed', { end_date: 'Choose a day from today' });
  return transaction(async (run) => {
    await lockStaff(run, staffId);
    const overlaps = await run(`${OPEN} AND a.starts_at < $3 AND a.ends_at > $2 ORDER BY a.starts_at`, [staffId, from, to]);
    if (overlaps.length) {
      throw new HttpError(409, `Move or cancel these appointments first. ${overlaps.map(describe).join('; ')}`);
    }
    const [{ time_off_id }] = await run('INSERT INTO time_off (staff_id, starts_at, ends_at, reason) VALUES ($1, $2, $3, $4) RETURNING time_off_id', [staffId, from, to, reason]);
    return (await run(`${TIME_OFF} WHERE time_off_id = $1`, [time_off_id]))[0];
  });
}

export async function removeTimeOff(staffId, id) {
  const [row] = await query('DELETE FROM time_off WHERE staff_id = $1 AND time_off_id = $2 RETURNING time_off_id', [staffId, id]);
  return row;
}

/* ---------- Free times ---------- */

// The working and busy periods of several people on one day, in minutes after midnight.
// `except` is an appointment that is being moved, so its own time counts as free.
async function dayOf(run, staffIds, date, except = 0) {
  const [from, to] = [toInstant(date, '00:00'), toInstant(addDays(date, 1), '00:00')];
  const hours = await run(`SELECT staff_id, ${HOURS} FROM working_hours WHERE staff_id = ANY($1) AND weekday = $2 ORDER BY start_time`, [staffIds, weekdayOf(date)]);
  const busy = await run(
    `SELECT staff_id, starts_at, ends_at FROM appointments
     WHERE staff_id = ANY($1) AND status IN ('pending', 'confirmed', 'completed') AND starts_at < $3 AND ends_at > $2 AND appointment_id <> $4
     UNION ALL
     SELECT staff_id, starts_at, ends_at FROM time_off WHERE staff_id = ANY($1) AND starts_at < $3 AND ends_at > $2
     ORDER BY starts_at`,
    [staffIds, from, to, except],
  );
  const inDay = (instant) => Math.min(DAY_MINUTES, Math.max(0, minutesInto(date, instant)));
  return new Map(staffIds.map((id) => [id, {
    working: hours.filter((h) => h.staff_id === id).map((h) => [minutesOf(h.start), minutesOf(h.end)]),
    busy: busy.filter((b) => b.staff_id === id).map((b) => [inDay(b.starts_at), inDay(b.ends_at)]),
  }]));
}

// Everyone who can perform the service, with their free start times on this day.
// `run` is the query function of a transaction, when a booking checks the times just before saving.
export async function findFreeTimes({ serviceId, length, date, staffId = null, role, except }, run = query) {
  const staff = await run(
    `SELECT s.staff_id, s.full_name FROM staff s JOIN staff_services x ON x.staff_id = s.staff_id
     WHERE x.service_id = $1 AND s.is_active AND ($2::int IS NULL OR s.staff_id = $2) ORDER BY s.full_name`,
    [serviceId, staffId],
  );
  const days = await dayOf(run, staff.map((s) => s.staff_id), date, except);
  const [earliest, latest] = bookingWindow(role).map((moment) => minutesInto(date, moment));
  return staff.map((person) => {
    const day = days.get(person.staff_id);
    const show = (periods) => periods.map(([from, to]) => ({ start: timeOf(from), end: to === DAY_MINUTES ? '24:00' : timeOf(Math.ceil(to)) }));
    return { ...person, working: show(day.working), busy: show(day.busy), times: freeTimes({ ...day, length, earliest, latest }).map(timeOf) };
  });
}

/* ---------- Schedule ---------- */

// Working hours and time off of the staff members for each day from `from` to `to`
export async function findScheduleFrame(from, to, staffId) {
  const staff = await query('SELECT staff_id, full_name FROM staff WHERE is_active AND ($1::int IS NULL OR staff_id = $1) ORDER BY full_name', [staffId]);
  const days = [];
  for (let date = from; date <= to; date = addDays(date, 1)) days.push(date);
  const hours = await query(`SELECT staff_id, weekday, ${HOURS} FROM working_hours WHERE staff_id = ANY($1)`, [staff.map((s) => s.staff_id)]);
  const off = await query(
    `SELECT staff_id, reason, ${LOCAL('starts_at')} AS start, ${LOCAL('ends_at')} AS end FROM time_off WHERE staff_id = ANY($1) AND starts_at < $3 AND ends_at > $2`,
    [staff.map((s) => s.staff_id), toInstant(from, '00:00'), toInstant(addDays(to, 1), '00:00')],
  );
  return {
    days,
    staff: staff.map((s) => ({
      ...s,
      hours: hours.filter((h) => h.staff_id === s.staff_id).map(({ staff_id, ...h }) => h),
      time_off: off.filter((o) => o.staff_id === s.staff_id).map(({ staff_id, ...o }) => o),
    })),
  };
}
