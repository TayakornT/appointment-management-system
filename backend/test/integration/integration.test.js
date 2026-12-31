// Integration tests: the modules, the login, the permissions and the database working together.
// The real backend and the real database are used. Everything is deleted at the end.
import { after, before, beforeEach } from 'node:test';
import { pool, query, transaction } from '../../src/config/database.js';
import { addDays, today } from '../../src/rules/time.js';
import { clear, cookieOf, cookies, email, insert, made, mark, password, person, send, service, start, status, stop, workday } from '../helper.js';
import { testCase } from '../testCase.js';

before(start);
after(stop);
beforeEach(clear);

const book = (who, changes) => send(who, 'POST', '/appointments', { service_id: made.cut, staff_id: made.ann, date: workday, start: '14:00', ...changes });
const change = (who, id, state, reason) => send(who, 'PUT', `/appointments/${id}/status`, { status: state, reason });
const freeAt = async (time, staff = made.ann) => {
  const { body } = await send('other', 'GET', `/free-times?service_id=${made.cut}&date=${workday}`);
  return body.staff.find((s) => s.staff_id === staff)?.times.includes(time) ? 'free' : 'not free';
};
const row = async (sql, values) => (await query(sql, values))[0];
const count = async (sql, values) => (await row(`SELECT COUNT(*)::int AS n FROM ${sql}`, values)).n;

/* ---------- 1. Modules ---------- */

testCase('MOD-01', 'Services and Booking: a new service can be booked at once, with its own price and length', [201, 990, '14:00 to 15:30'], async () => {
  const { service_id } = (await send('admin', 'POST', '/services', service('Spa', { price: 990, length_minutes: 90 }))).body;
  const res = await book('customer', { service_id });
  return [res.status, res.body.price, `${res.body.start} to ${res.body.end}`];
});
testCase('MOD-02', 'Services and Booking: a hidden service can no longer be booked', [200, 400], async () => {
  const { service_id } = (await send('admin', 'POST', '/services', service('Hidden'))).body;
  return [await status(send('admin', 'PUT', `/services/${service_id}`, service('Hidden', { is_active: false }))), await status(book('customer', { service_id }))];
});
testCase('MOD-03', 'Staff and Booking: a person who no longer does a service is no longer offered', ['offered', 'not offered'], async () => {
  const { service_id } = (await send('admin', 'POST', '/services', service('Shave'))).body;
  const offered = async () => ((await send('customer', 'GET', `/free-times?service_id=${service_id}&date=${workday}`)).body.staff.some((s) => s.staff_id === made.bob) ? 'offered' : 'not offered');
  const first = await offered();
  await send('admin', 'PUT', `/services/${service_id}`, service('Shave', { staff_ids: [made.ann] }));
  return [first, await offered()];
});
testCase('MOD-04', 'Scheduling and Booking: time off removes free times, and deleting it brings them back', ['free', 'not free', 'free'], async () => {
  const first = await freeAt('16:00');
  const { time_off_id } = (await send('admin', 'POST', `/staff/${made.ann}/time-off`, { start_date: workday, start_time: '15:30', end_date: workday, end_time: '17:00' })).body;
  const during = await freeAt('16:00');
  await send('admin', 'DELETE', `/staff/${made.ann}/time-off/${time_off_id}`);
  return [first, during, await freeAt('16:00')];
});
testCase('MOD-05', 'Booking and Scheduling: a booking appears in the schedule of the right staff member only', [1, 0], async () => {
  await book('customer');
  const seen = async (who) => (await send(who, 'GET', `/schedule?from=${workday}&to=${workday}`)).body.appointments.length;
  return [await seen('ann'), await seen('bob')];
});
testCase('MOD-06', 'Booking status and Scheduling: a cancelled time is free for others', ['not free', 200, 'free'], async () => {
  const { appointment_id } = (await book('customer')).body;
  return [await freeAt('14:00'), await status(change('customer', appointment_id, 'cancelled')), await freeAt('14:00')];
});
testCase('MOD-07', 'Booking status and Reports: completing an appointment adds its price to the dashboard', ['confirmed 1, value 0', 'completed 1, value 350'], async () => {
  const id = await insert({ hours: -26 });
  const numbers = async () => (await send('ann', 'GET', `/reports/dashboard?from=${addDays(today(), -3)}&to=${today()}`)).body;
  const first = await numbers();
  await change('ann', id, 'completed');
  const second = await numbers();
  return [`confirmed ${first.by_status.confirmed}, value ${first.completed_value}`, `completed ${second.by_status.completed}, value ${second.completed_value}`];
});
testCase('MOD-08', 'Customers and Accounts: a phone customer is connected to the account made later', [200, 1, 404, 409], async () => {
  const { customer_id } = (await send('admin', 'POST', '/customers', { full_name: `Phone ${mark}`, phone: '081 555 0166' })).body;
  await book('admin', { customer_id });
  const connected = await status(send('admin', 'POST', `/customers/${customer_id}/connect`, { customer_id: made.customer }));
  const own = (await send('customer', 'GET', '/appointments')).body.total;
  const old = await status(send('admin', 'GET', `/customers/${customer_id}`));
  return [connected, own, old, await status(send('admin', 'POST', `/customers/${made.customer}/connect`, { customer_id: made.other }))]; // two accounts are never joined
});
testCase('MOD-09', 'Customers and Booking: the list shows only the appointments of the chosen customer', [1, `Dan ${mark}`], async () => {
  await book('customer');
  await book('other', { start: '16:00' });
  const { body } = await send('admin', 'GET', `/appointments?customer_id=${made.other}`);
  return [body.total, body.appointments[0].customer_name];
});

/* ---------- 2. Authentication ---------- */

const account = (name) => ({ full_name: `Person ${name}`, email: email(name), phone: '081 555 0111', password });

testCase('AUTH-01', 'Registration creates an account, a customer record and a login', [201, 'customer', 1, 200], async () => {
  const res = await send(null, 'POST', '/auth/register', account('auth1'));
  cookies.auth1 = cookieOf(res);
  return [res.status, res.body.user.role, await count('customers WHERE customer_id = $1', [res.body.user.customer_id]), await status(send('auth1', 'GET', '/appointments'))];
});
testCase('AUTH-02', 'A refused registration leaves nothing behind in any table', [409, 0], async () => {
  const res = await send(null, 'POST', '/auth/register', { ...account('auth1'), full_name: `Copy ${mark}` });
  return [res.status, await count('customers WHERE full_name = $1', [`Copy ${mark}`])];
});
testCase('AUTH-03', 'Login: right password, wrong password, unknown email', [200, 401, 401], async () => {
  const login = (address, secret) => status(send(null, 'POST', '/auth/login', { email: email(address), password: secret }));
  return [await login('auth1', password), await login('auth1', 'a wrong password'), await login('nobody', password)];
});
testCase('AUTH-04', 'Six wrong passwords in a row: the sixth must wait', [401, 401, 401, 401, 401, 429], async () => {
  const results = [];
  for (let i = 0; i < 6; i++) results.push(await status(send(null, 'POST', '/auth/login', { email: email('guess'), password: 'a wrong password' })));
  return results;
});
testCase('AUTH-05', 'After logging out, the old login no longer works', [200, 204, 401], async () => {
  const open = () => status(send('auth1', 'GET', '/appointments'));
  return [await open(), await status(send('auth1', 'POST', '/auth/logout')), await open()];
});
testCase('AUTH-06', 'An expired login no longer works', [200, 401], async () => {
  const res = await send(null, 'POST', '/auth/login', { email: email('auth1'), password });
  cookies.auth1 = cookieOf(res);
  const first = await status(send('auth1', 'GET', '/appointments'));
  await query("UPDATE sessions SET expires_at = now() - interval '1 second' WHERE user_id = $1", [res.body.user.user_id]);
  return [first, await status(send('auth1', 'GET', '/appointments'))];
});
testCase('AUTH-07', 'A new password ends the logins on other devices, but not this one', [204, 200, 401], async () => {
  for (const device of ['phone', 'laptop']) cookies[device] = cookieOf(await send(null, 'POST', '/auth/login', { email: email('auth1'), password }));
  const changed = await status(send('phone', 'PUT', '/me/password', { current_password: password, password: 'seven quiet lamps' }));
  return [changed, await status(send('phone', 'GET', '/appointments')), await status(send('laptop', 'GET', '/appointments'))];
});
testCase('AUTH-08', 'A customer who is made not active is logged out and cannot log in', [200, 401, 403], async () => {
  const id = (await send('phone', 'GET', '/me')).body.user.customer_id;
  const changed = await status(send('admin', 'PUT', `/customers/${id}`, { full_name: 'Person auth1', phone: '081 555 0111', is_active: false }));
  return [changed, await status(send('phone', 'GET', '/appointments')), await status(send(null, 'POST', '/auth/login', { email: email('auth1'), password: 'seven quiet lamps' }))];
});

/* ---------- 3. Authorization ---------- */

// The status for a visitor, a customer, a staff member and an administrator
const each = async (method, path, body) => {
  const result = [];
  for (const [name, who] of [['visitor', null], ['customer', 'customer'], ['staff', 'ann'], ['administrator', 'admin']]) result.push(`${name} ${await status(send(who, method, path, body))}`);
  return result;
};
testCase('ROLE-01', 'See the services', ['visitor 200', 'customer 200', 'staff 200', 'administrator 200'], () => each('GET', '/services'));
testCase('ROLE-02', 'See the customers', ['visitor 401', 'customer 403', 'staff 403', 'administrator 200'], () => each('GET', '/customers'));
testCase('ROLE-03', 'See the schedule', ['visitor 401', 'customer 403', 'staff 200', 'administrator 200'], () => each('GET', '/schedule'));
testCase('ROLE-04', 'See free times', ['visitor 401', 'customer 200', 'staff 403', 'administrator 200'], () => each('GET', `/free-times?service_id=${made.cut}&date=${workday}`));
testCase('ROLE-05', 'Add a category (an empty form, so nothing is saved)', ['visitor 401', 'customer 403', 'staff 403', 'administrator 400'], () => each('POST', '/categories', {}));
testCase('ROLE-06', 'Download the report', ['visitor 401', 'customer 403', 'staff 403', 'administrator 200'], () => each('GET', '/reports/appointments.csv'));
testCase('ROLE-07', 'Open an appointment of the customer Cat with Ann: only the people it belongs to', ['Cat 200', 'Dan 404', 'Ann 200', 'Bob 404', 'administrator 200'], async () => {
  const { appointment_id } = (await book('customer')).body;
  const result = [];
  for (const [name, who] of [['Cat', 'customer'], ['Dan', 'other'], ['Ann', 'ann'], ['Bob', 'bob'], ['administrator', 'admin']]) result.push(`${name} ${await status(send(who, 'GET', `/appointments/${appointment_id}`))}`);
  return result;
});
testCase('ROLE-08', 'A customer sends the ID of another customer with a booking: it is ignored', [201, 'own record'], async () => {
  const res = await book('customer', { customer_id: made.other });
  return [res.status, res.body.customer_id === made.customer ? 'own record' : 'other record'];
});
testCase('ROLE-09', 'Somebody registers and asks for the administrator role: it is ignored', [201, 'customer'], async () => {
  const res = await send(null, 'POST', '/auth/register', { ...account('sneaky'), role: 'administrator' });
  return [res.status, res.body.user.role];
});
testCase('ROLE-10', 'An administrator becomes staff: the old rights stop with the next request', [200, 200, 403], async () => {
  const { staff_id } = (await send('admin', 'POST', '/staff', person('Eve', { role: 'administrator' }))).body;
  cookies.eve = cookieOf(await send(null, 'POST', '/auth/login', { email: email('eve'), password }));
  const first = await status(send('eve', 'GET', '/customers'));
  return [first, await status(send('admin', 'PUT', `/staff/${staff_id}`, person('Eve', { password: '' }))), await status(send('eve', 'GET', '/customers'))];
});

/* ---------- 4. Database ---------- */

testCase('DB-01', 'Create: a booking is saved with the right customer, staff member, service, price and time', ['Cat', 'Ann', 'Haircut', '350.00', `${workday} 14:00`, 'pending'], async () => {
  const { appointment_id } = (await book('customer')).body;
  const a = await row(
    `SELECT c.full_name AS customer, s.full_name AS staff, v.service_name, a.price, a.status, to_char(a.starts_at AT TIME ZONE 'Asia/Bangkok', 'YYYY-MM-DD HH24:MI') AS start
     FROM appointments a JOIN customers c USING (customer_id) JOIN staff s USING (staff_id) JOIN services v USING (service_id) WHERE appointment_id = $1`, [appointment_id],
  );
  return [a.customer, a.staff, a.service_name].map((name) => name.replace(` ${mark}`, '')).concat(a.price, a.start, a.status);
});
testCase('DB-02', 'Update: a move changes the time in the database, and the old time is in the history', [`${workday} 16:00`, `Moved from ${workday} 14:00 with Ann`], async () => {
  const { appointment_id } = (await book('customer')).body;
  await send('customer', 'PUT', `/appointments/${appointment_id}/time`, { staff_id: made.ann, date: workday, start: '16:00' });
  const a = await row("SELECT to_char(starts_at AT TIME ZONE 'Asia/Bangkok', 'YYYY-MM-DD HH24:MI') AS start FROM appointments WHERE appointment_id = $1", [appointment_id]);
  const h = await row('SELECT reason FROM status_history WHERE appointment_id = $1 ORDER BY history_id DESC LIMIT 1', [appointment_id]);
  return [a.start, h.reason.replace(` ${mark}`, '')];
});
testCase('DB-03', 'Every status change is one row in the history, with the person and the reason', ['pending by Cat', 'confirmed by Ann', 'cancelled by Cat: Ill'], async () => {
  const { appointment_id: id } = (await book('customer')).body;
  await change('ann', id, 'confirmed');
  await change('customer', id, 'cancelled', 'Ill');
  const rows = await query(
    `SELECT h.new_status, h.reason, COALESCE(c.full_name, s.full_name) AS name FROM status_history h
     LEFT JOIN customers c ON c.user_id = h.changed_by LEFT JOIN staff s ON s.user_id = h.changed_by WHERE h.appointment_id = $1 ORDER BY h.history_id`, [id],
  );
  return rows.map((h) => `${h.new_status} by ${h.name.replace(` ${mark}`, '')}${h.reason ? `: ${h.reason}` : ''}`);
});
testCase('DB-04', 'Delete: an appointment and its history disappear together', [204, 0, 0], async () => {
  const { appointment_id: id } = (await book('customer')).body;
  return [await status(send('admin', 'DELETE', `/appointments/${id}`)), await count('appointments WHERE appointment_id = $1', [id]), await count('status_history WHERE appointment_id = $1', [id])];
});
testCase('DB-05', 'Two bookings for one time: the database keeps only one', [[201, 409], 1], async () => {
  const results = await Promise.all([status(book('customer')), status(book('other'))]);
  return [results.sort(), await count('appointments WHERE staff_id = $1', [made.ann])];
});
testCase('DB-06', 'An error in the middle of a change undoes all of it, for an error in the SQL and an error in the application', [400, 0, 0], async () => {
  const res = await send('admin', 'POST', '/services', service('Half', { staff_ids: [made.ann, 999999999] })); // the service itself would be fine
  await transaction(async (run) => {
    await run('INSERT INTO service_categories (category_name) VALUES ($1)', [`Half ${mark}`]);
    throw new Error('A rule was broken after the first change');
  }).catch(() => {});
  return [res.status, await count('services WHERE service_name = $1', [`Half ${mark}`]), await count('service_categories WHERE category_name = $1', [`Half ${mark}`])];
});
testCase('DB-07', 'A staff member with appointments cannot be deleted', [409, 1], async () => {
  await book('customer');
  return [await status(send('admin', 'DELETE', `/staff/${made.ann}`)), await count('staff WHERE staff_id = $1', [made.ann])];
});
testCase('DB-08', 'Passwords: only hashes are stored', ['scrypt', 0], async () => {
  const u = await row('SELECT password_hash FROM users WHERE email = $1', [email('cat')]);
  return [u.password_hash.split('$')[0], await count('users u WHERE u::text LIKE $1', [`%${password}%`])];
});
testCase('DB-09', 'The whole database: no overlapping appointments, and every appointment has a history that ends with its status', [0, 0], async () => {
  await book('customer'); // through the application, so that its history exists
  const overlaps = await count(`appointments a JOIN appointments b ON a.staff_id = b.staff_id AND a.appointment_id < b.appointment_id AND a.starts_at < b.ends_at AND b.starts_at < a.ends_at
    WHERE a.status IN ('pending', 'confirmed', 'completed') AND b.status IN ('pending', 'confirmed', 'completed')`);
  const wrong = await count('appointments a WHERE a.status IS DISTINCT FROM (SELECT new_status FROM status_history h WHERE h.appointment_id = a.appointment_id ORDER BY history_id DESC LIMIT 1)');
  return [overlaps, wrong];
});
testCase('DB-10', 'The backend cannot delete tables', 'permission denied', () => pool.query('DROP TABLE appointments').then(() => 'deleted', (error) => (/must be owner|permission denied/.test(error.message) ? 'permission denied' : error.message)));
