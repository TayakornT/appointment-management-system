// Dashboard numbers and the appointment report. Every number uses the date of the appointment.
import { query } from '../config/database.js';
import { STAFF } from '../middleware/allow.js';
import { addDays, today, toInstant, ZONE } from '../rules/time.js';
import { toCsv } from '../rules/csv.js';

// Staff members get only their own numbers
const ownStaff = (user) => (user.role === STAFF ? user.staff_id : null);
const PERIOD = 'a.starts_at >= $1 AND a.starts_at < $2 AND ($3::int IS NULL OR a.staff_id = $3)';
const period = (user, from, to) => [toInstant(from, '00:00'), toInstant(addDays(to, 1), '00:00'), ownStaff(user)];

export async function dashboard(user, { from, to }) {
  const values = period(user, from, to);
  const [now, status, day, service, staff] = await Promise.all([
    query(
      `SELECT COUNT(*) FILTER (WHERE a.starts_at >= $1 AND a.starts_at < $2 AND a.status IN ('pending', 'confirmed', 'completed'))::int AS today,
              COUNT(*) FILTER (WHERE a.status = 'pending' AND a.starts_at > now())::int AS waiting
       FROM appointments a WHERE $3::int IS NULL OR a.staff_id = $3`,
      period(user, today(), today()),
    ),
    query(`SELECT a.status, COUNT(*)::int AS count, SUM(a.price)::float8 AS value FROM appointments a WHERE ${PERIOD} GROUP BY a.status`, values),
    query(`SELECT to_char(a.starts_at AT TIME ZONE '${ZONE}', 'YYYY-MM-DD') AS date, COUNT(*)::int AS count FROM appointments a WHERE ${PERIOD} GROUP BY 1 ORDER BY 1`, values),
    query(`SELECT v.service_name AS name, COUNT(*)::int AS count FROM appointments a JOIN services v ON v.service_id = a.service_id WHERE ${PERIOD} GROUP BY v.service_id ORDER BY 2 DESC, 1`, values),
    query(`SELECT t.full_name AS name, COUNT(*)::int AS count FROM appointments a JOIN staff t ON t.staff_id = a.staff_id WHERE ${PERIOD} GROUP BY t.staff_id ORDER BY 2 DESC, 1`, values),
  ]);
  const count = (name) => status.find((s) => s.status === name)?.count ?? 0;
  const counts = new Map(day.map((d) => [d.date, d.count]));
  const by_day = [];
  for (let date = from; date <= to; date = addDays(date, 1)) by_day.push({ date, count: counts.get(date) ?? 0 });
  return {
    from,
    to,
    ...now[0],
    total: status.reduce((sum, s) => sum + s.count, 0),
    completed_value: status.find((s) => s.status === 'completed')?.value ?? 0,
    by_status: Object.fromEntries(['pending', 'confirmed', 'completed', 'cancelled', 'no_show'].map((name) => [name, count(name)])),
    by_day,
    by_service: service,
    by_staff: staff,
  };
}

export async function appointmentsCsv(user, { from, to }) {
  const rows = await query(
    `SELECT a.booking_number, to_char(a.starts_at AT TIME ZONE '${ZONE}', 'YYYY-MM-DD') AS date, to_char(a.starts_at AT TIME ZONE '${ZONE}', 'HH24:MI') AS start,
            to_char(a.ends_at AT TIME ZONE '${ZONE}', 'HH24:MI') AS end, c.full_name AS customer, v.service_name, t.full_name AS staff, a.price::float8 AS price, a.status
     FROM appointments a
     JOIN customers c ON c.customer_id = a.customer_id
     JOIN services v ON v.service_id = a.service_id
     JOIN staff t ON t.staff_id = a.staff_id
     WHERE ${PERIOD} ORDER BY a.starts_at, a.appointment_id`,
    period(user, from, to),
  );
  return toCsv([['Booking', 'Date', 'Start', 'End', 'Customer', 'Service', 'Staff member', 'Price (baht)', 'Status'], ...rows.map((r) => Object.values(r))]);
}
