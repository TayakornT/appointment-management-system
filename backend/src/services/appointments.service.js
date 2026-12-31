// Booking, moving, searching and deleting appointments, and changing their status.
import { contains, query, transaction } from '../config/database.js';
import { CUSTOMER, STAFF } from '../middleware/allow.js';
import { HttpError } from '../middleware/httpError.js';
import { actionsFor, MOST_UPCOMING, whyNot } from '../rules/booking.js';
import { pageOf } from '../rules/pages.js';
import { addDays, toInstant, ZONE } from '../rules/time.js';
import { findFreeTimes } from './scheduling.service.js';

const LOCAL = (column, format) => `to_char(${column} AT TIME ZONE '${ZONE}', '${format}')`;
const FROM = `
  FROM appointments a
  JOIN customers c ON c.customer_id = a.customer_id
  JOIN staff t ON t.staff_id = a.staff_id
  JOIN services v ON v.service_id = a.service_id`;
const SELECT = `
  SELECT a.appointment_id, a.booking_number, a.status, a.price::float8 AS price, a.starts_at, a.created_at,
         ${LOCAL('a.starts_at', 'YYYY-MM-DD')} AS date, ${LOCAL('a.starts_at', 'HH24:MI')} AS start, ${LOCAL('a.ends_at', 'HH24:MI')} AS end,
         (EXTRACT(EPOCH FROM a.ends_at - a.starts_at) / 60)::int AS length_minutes,
         a.customer_id, c.full_name AS customer_name, c.phone AS customer_phone, a.staff_id, t.full_name AS staff_name, a.service_id, v.service_name
  ${FROM}`;

// Customers and staff members can only reach their own appointments. The ID comes from the login.
const scope = (user) => ({ [CUSTOMER]: ['a.customer_id', user.customer_id], [STAFF]: ['a.staff_id', user.staff_id] })[user.role];

// `actions` tells the page which buttons to show. The same rules are checked again for every change.
const withActions = (user) => (row) => ({ ...row, actions: actionsFor(row, user.role) });

export async function findAll(user, { search, from, to, status, service_id, staff_id, customer_id, when, order, page, size }) {
  const values = [];
  const where = [];
  const add = (condition, value) => { values.push(value); where.push(condition.replaceAll('?', `$${values.length}`)); };
  const own = scope(user);
  if (own) add(`${own[0]} = ?`, own[1]);
  if (search) add('(c.full_name ILIKE ? OR c.phone ILIKE ? OR a.booking_number ILIKE ?)', contains(search));
  if (from) add('a.starts_at >= ?', toInstant(from, '00:00'));
  if (to) add('a.starts_at < ?', toInstant(addDays(to, 1), '00:00'));
  if (status.length) add('a.status = ANY(?)', status);
  if (service_id) add('a.service_id = ?', service_id);
  if (staff_id) add('a.staff_id = ?', staff_id);
  if (customer_id) add('a.customer_id = ?', customer_id);
  const coming = "(a.status IN ('pending', 'confirmed') AND a.ends_at > now())";
  if (when) where.push(when === 'coming' ? coming : `NOT ${coming}`);

  const filter = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const sort = { newest: 'a.appointment_id DESC', time: 'a.starts_at, a.appointment_id', latest: 'a.starts_at DESC, a.appointment_id' }[order];
  const [{ total }] = await query(`SELECT COUNT(*)::int AS total ${FROM} ${filter}`, values);
  const at = pageOf(total, page, size);
  const rows = await query(`${SELECT} ${filter} ORDER BY ${sort} LIMIT $${values.length + 1} OFFSET $${values.length + 2}`, [...values, size, at.skip]);
  return { appointments: rows.map(withActions(user)), total, page: at.page, pages: at.pages };
}

// Somebody else's appointment looks the same as one that does not exist
export async function findById(user, id, run = query) {
  const own = scope(user);
  const [row] = await run(`${SELECT} WHERE a.appointment_id = $1 ${own ? `AND ${own[0]} = $2` : ''}`, own ? [id, own[1]] : [id]);
  if (!row) throw new HttpError(404, 'This appointment does not exist');
  return withActions(user)(row);
}

export const findHistory = (id) => query(
  `SELECT h.old_status, h.new_status, h.reason, ${LOCAL('h.changed_at', 'YYYY-MM-DD HH24:MI')} AS changed_at, COALESCE(c.full_name, s.full_name) AS changed_by
   FROM status_history h
   LEFT JOIN customers c ON c.user_id = h.changed_by
   LEFT JOIN staff s ON s.user_id = h.changed_by
   WHERE h.appointment_id = $1 ORDER BY h.history_id`,
  [id],
);

const remember = (run, id, user, from, to, reason = null) => run(
  'INSERT INTO status_history (appointment_id, changed_by, old_status, new_status, reason) VALUES ($1, $2, $3, $4, $5)',
  [id, user.user_id, from, to, reason],
);

// Finds who can take this time. The staff rows are locked first, so two bookings for the same
// person wait for each other. Without a chosen person, the one with the least work that day is used (FR-21).
async function chooseStaff(run, { service_id, length, date, start, staff_id, role, except }) {
  await run(
    `SELECT staff_id FROM staff WHERE is_active AND ($2::int IS NULL OR staff_id = $2)
       AND staff_id IN (SELECT staff_id FROM staff_services WHERE service_id = $1) ORDER BY staff_id FOR UPDATE`,
    [service_id, staff_id],
  );
  const people = await findFreeTimes({ serviceId: service_id, length, date, staffId: staff_id, role, except }, run);
  if (!people.length) throw new HttpError(400, 'This staff member does not perform this service', { staff_id: 'Choose a staff member who performs this service' });
  const free = people.filter((p) => p.times.includes(start)).sort((a, b) => a.busy.length - b.busy.length);
  if (!free.length) throw new HttpError(409, 'This time is not free. Choose another time.');
  return free[0].staff_id;
}

// Online customers cannot be in two places at once (BR-10), or fill the calendar alone (BR-11).
// The customer row is locked before, so two bookings of one customer wait for each other.
async function checkCustomer(run, customerId, { startsAt, length, except = 0 }) {
  const [found] = await run(
    `SELECT COUNT(*)::int AS upcoming, COUNT(*) FILTER (WHERE starts_at < $2::timestamptz + make_interval(mins => $3) AND ends_at > $2)::int AS overlapping
     FROM appointments WHERE customer_id = $1 AND status IN ('pending', 'confirmed') AND ends_at > now() AND appointment_id <> $4`,
    [customerId, startsAt, length, except],
  );
  if (found.overlapping) throw new HttpError(409, 'You already have an appointment at this time. Choose another time.');
  if (!except && found.upcoming >= MOST_UPCOMING) throw new HttpError(409, `You can have ${MOST_UPCOMING} upcoming appointments online. Please call the salon to book more.`);
}

const lockCustomer = (run, id) => run('SELECT 1 FROM customers WHERE customer_id = $1 FOR UPDATE', [id]);

export async function book(user, { service_id, staff_id, date, start, customer_id, price }) {
  const customer = user.role === CUSTOMER ? user.customer_id : customer_id; // customers can only book for themselves
  if (!customer) throw new HttpError(400, 'Some fields need attention', { customer_id: 'Choose a customer' });
  const id = await transaction(async (run) => {
    const [service] = await run('SELECT length_minutes, price FROM services WHERE service_id = $1 AND is_active FOR SHARE', [service_id]);
    if (!service) throw new HttpError(400, 'This service cannot be booked', { service_id: 'Choose a service from the list' });
    // The page sends the price that it showed, so that nobody books at a price they have not seen
    if (price !== null && price !== Number(service.price)) throw new HttpError(409, `The price is now ${Number(service.price).toLocaleString('en-US')} baht. Check it and book again.`);
    const [person] = await run('SELECT 1 FROM customers WHERE customer_id = $1 AND is_active FOR UPDATE', [customer]);
    if (!person) throw new HttpError(400, 'This customer does not exist or is not active', { customer_id: 'Choose an active customer' });

    const startsAt = toInstant(date, start);
    if (user.role === CUSTOMER) await checkCustomer(run, customer, { startsAt, length: service.length_minutes });
    const staff = await chooseStaff(run, { service_id, length: service.length_minutes, date, start, staff_id, role: user.role });
    const status = user.role === CUSTOMER ? 'pending' : 'confirmed';
    const [row] = await run(
      `INSERT INTO appointments (customer_id, staff_id, service_id, starts_at, ends_at, price, status)
       VALUES ($1, $2, $3, $4, $4::timestamptz + make_interval(mins => $5), $6, $7) RETURNING appointment_id`,
      [customer, staff, service_id, startsAt, service.length_minutes, service.price, status],
    );
    await remember(run, row.appointment_id, user, null, status);
    return row.appointment_id;
  });
  return findById(user, id);
}

// Locks the appointment and checks that this user may do this now
async function openFor(run, user, id, action) {
  await run('SELECT 1 FROM appointments WHERE appointment_id = $1 FOR UPDATE', [id]);
  const appointment = await findById(user, id, run);
  const problem = whyNot(action, appointment, user.role);
  if (problem) throw new HttpError(409, problem);
  return appointment;
}

// The length and price stay the same (BR-07). A confirmed appointment that a customer moves must be confirmed again.
export async function move(user, id, { staff_id, date, start }) {
  await transaction(async (run) => {
    if (user.role === CUSTOMER) await lockCustomer(run, user.customer_id);
    const old = await openFor(run, user, id, 'move');
    if (old.date === date && old.start === start && (!staff_id || staff_id === old.staff_id)) throw new HttpError(409, 'The appointment is already at this time. Choose another time.');
    if (user.role === CUSTOMER) await checkCustomer(run, user.customer_id, { startsAt: toInstant(date, start), length: old.length_minutes, except: id });
    const staff = await chooseStaff(run, { service_id: old.service_id, length: old.length_minutes, date, start, staff_id, role: user.role, except: id });
    const status = user.role === CUSTOMER ? 'pending' : old.status;
    await run(
      'UPDATE appointments SET staff_id = $1, starts_at = $2, ends_at = $2::timestamptz + make_interval(mins => $3), status = $4 WHERE appointment_id = $5',
      [staff, toInstant(date, start), old.length_minutes, status, id],
    );
    await remember(run, id, user, old.status, status, `Moved from ${old.date} ${old.start} with ${old.staff_name}`);
  });
  return findById(user, id);
}

export async function changeStatus(user, id, { status, reason }) {
  await transaction(async (run) => {
    const old = await openFor(run, user, id, status);
    await run('UPDATE appointments SET status = $1 WHERE appointment_id = $2', [status, id]);
    await remember(run, id, user, old.status, status, reason);
  });
  return findById(user, id);
}

export async function remove(id) {
  const [row] = await query('DELETE FROM appointments WHERE appointment_id = $1 RETURNING appointment_id', [id]);
  return row;
}

// Free times for a new booking, or for moving an existing appointment
export async function freeTimesFor(user, { service_id, appointment_id, date }) {
  if (appointment_id) {
    const a = await findById(user, appointment_id);
    return findFreeTimes({ serviceId: a.service_id, length: a.length_minutes, date, role: user.role, except: a.appointment_id });
  }
  const [service] = await query('SELECT length_minutes FROM services WHERE service_id = $1 AND is_active', [service_id]);
  if (!service) throw new HttpError(404, 'This service cannot be booked');
  return findFreeTimes({ serviceId: service_id, length: service.length_minutes, date, role: user.role });
}
