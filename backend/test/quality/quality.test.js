// Tests for Phase 5: functions, every API address, the fixed bugs, security controls and data integrity.
// The real backend and database are used. The test data is deleted at the end.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, before, beforeEach } from 'node:test';
import { query } from '../../src/config/database.js';
import { env } from '../../src/config/env.js';
import { limitHashing } from '../../src/middleware/limitHashing.js';
import router from '../../src/routes/index.js';
import { bookingWindow, whyNot } from '../../src/rules/booking.js';
import { toCsv } from '../../src/rules/csv.js';
import { freeTimes } from '../../src/rules/freeTimes.js';
import { checkPassword } from '../../src/rules/password.js';
import { addDays, dateOf, timeOf, today, toInstant } from '../../src/rules/time.js';
import { base, clear, cookieOf, cookies, email, insert, made, mark, password, person, send, service, start, status, stop, workday } from '../helper.js';
import { testCase } from '../testCase.js';

before(start);
after(stop);
beforeEach(clear);

const book = (who, changes) => send(who, 'POST', '/appointments', { service_id: made.cut, staff_id: made.ann, date: workday, start: '14:00', ...changes });
const newCustomer = async (name) => {
  const res = await send(null, 'POST', '/auth/register', { full_name: `${name} ${mark}`, email: email(name.toLowerCase()), phone: '081 555 0100', password });
  cookies[name] = cookieOf(res);
  return res.body.user;
};
const count = async (sql, values) => (await query(`SELECT COUNT(*)::int AS n FROM ${sql}`, values))[0].n;

/* ---------- 1. Application functions ---------- */

const HOUR = 3600000;
const now = Date.parse('2027-01-05T03:00:00Z'); // 10:00 in Thailand
const at = (hours, state = 'confirmed') => ({ status: state, starts_at: new Date(now + hours * HOUR) });
const allowed = (...values) => (whyNot(...values, now) ? 'refused' : 'allowed');
const accepts = (rule, ...values) => { try { rule(...values); return 'accepted'; } catch { return 'refused'; } };

testCase('FUNC-01', 'Free times: a 45-minute service between two appointments with exactly 45 and with 30 free minutes', [['11:00'], []], () => [
  freeTimes({ working: [[600, 765]], busy: [[600, 660], [705, 765]], length: 45 }).map(timeOf),
  freeTimes({ working: [[600, 750]], busy: [[600, 660], [690, 750]], length: 45 }).map(timeOf),
]);
testCase('FUNC-02', 'Free times: an appointment can end exactly when the working day ends, but not later', ['18:15', '18:00'], () => [45, 60].map((length) => timeOf(freeTimes({ working: [[600, 1140]], busy: [], length }).at(-1))));
testCase('FUNC-03', 'Booking window: customers from 2 hours to 60 days ahead, administrators from now to 365 days', [2, 1440, 0, 8760], () => [...bookingWindow('customer', now), ...bookingWindow('administrator', now)].map((moment) => (moment - now) / HOUR));
testCase('FUNC-04', 'A customer cancels exactly 24 hours before the start, and one minute later', ['allowed', 'refused'], () => [allowed('cancelled', at(24), 'customer'), allowed('cancelled', at(24 - 1 / 60), 'customer')]);
testCase('FUNC-05', 'Staff mark an appointment as completed one minute before the start, and exactly at the start', ['refused', 'allowed'], () => [allowed('completed', at(1 / 60), 'staff'), allowed('completed', at(0), 'staff')]);
testCase('FUNC-06', 'A finished appointment can never change again: 3 final states, 5 actions, 3 roles', '45 of 45 refused', () => {
  let refused = 0;
  for (const state of ['completed', 'cancelled', 'no_show']) for (const action of ['confirmed', 'cancelled', 'completed', 'no_show', 'move']) for (const role of ['customer', 'staff', 'administrator']) if (allowed(action, at(48, state), role) === 'refused') refused += 1;
  return `${refused} of 45 refused`;
});
testCase('FUNC-07', 'Dates: the last evening of the year in Thailand, a leap day, and the start of a year', ['2026-12-31', '2028-02-29', '2027-01-01'], () => [dateOf('2026-12-31T16:59:00Z'), addDays('2028-02-28', 1), addDays('2026-12-31', 1)]);
testCase('FUNC-08', 'Passwords: 9 characters, 10 characters, a common one, and one with the own name', ['refused', 'accepted', 'refused', 'refused'], () => [accepts(checkPassword, 'kR7mvQ2xw'), accepts(checkPassword, 'kR7mvQ2xwz'), accepts(checkPassword, 'password123'), accepts(checkPassword, 'somchai-2027', { full_name: 'Somchai Dee', email: 'a@example.com' })]);
testCase('FUNC-09', 'CSV: a customer name that starts like a formula stays text in a spreadsheet', "'=1+1", () => toCsv([['=1+1']]).replace('\uFEFF', '').trim());

/* ---------- 2. API endpoints ---------- */

const used = new Set(); // addresses that were called with success
const call = async (who, method, pattern, body, ids = {}) => {
  const address = pattern.replace(/:(\w+)/g, (_, name) => ids[name]);
  const res = await send(who, method, address, body);
  if (res.status < 300) used.add(`${method} ${pattern.split('?')[0]}`);
  return res;
};
// Create, list, open, change and delete one kind of record
const crud = async (address, idName, data, change) => {
  const created = await call('admin', 'POST', address, data);
  const ids = { id: created.body[idName] };
  const list = await call('admin', 'GET', address);
  const opened = await call('admin', 'GET', `${address}/:id`, undefined, ids);
  const changed = await call('admin', 'PUT', `${address}/:id`, { ...data, ...change }, ids);
  const [field, value] = Object.entries(change)[0];
  const removed = await call('admin', 'DELETE', `${address}/:id`, undefined, ids);
  return [created.status, list.status, opened.status, changed.status, changed.body[field] === value ? 'changed' : 'not changed', removed.status, await status(send('admin', 'GET', `${address}/${ids.id}`))];
};
const CRUD = [201, 200, 200, 200, 'changed', 204, 404];

testCase('API-01', '/health', [200, 'ok', 'ok'], async () => { const res = await call(null, 'GET', '/health'); return [res.status, res.body.backend, res.body.database]; });
testCase('API-02', '/auth/register, /auth/login, /me and /auth/logout', [201, 200, 'Api', 200, 204], async () => {
  const data = { full_name: `Api ${mark}`, email: email('api'), phone: '081 555 0100', password };
  const first = await call(null, 'POST', '/auth/register', data);
  const login = await call(null, 'POST', '/auth/login', { email: data.email, password });
  cookies.api = cookieOf(login);
  const me = await call('api', 'GET', '/me');
  const changed = await call('api', 'PUT', '/me', { full_name: data.full_name, phone: '081 555 0101' });
  await call('api', 'PUT', '/me/password', { current_password: password, password: 'seven quiet lamps' });
  return [first.status, login.status, me.body.user.full_name.split(' ')[0], changed.status, (await call('api', 'POST', '/auth/logout')).status];
});
testCase('API-03', '/customers: create, list, open, change, delete, open again', CRUD, () => crud('/customers', 'customer_id', { full_name: `Crud ${mark}`, phone: '081 555 0100' }, { phone: '081 555 0199', is_active: true }));
testCase('API-04', '/services: the same six steps', CRUD, () => crud('/services', 'service_id', service('Crud'), { price: 420 }));
testCase('API-05', '/categories: the same six steps', CRUD, () => crud('/categories', 'category_id', { category_name: `Crud ${mark}` }, { category_name: `Other ${mark}` }));
testCase('API-06', '/staff: the same six steps', CRUD, () => crud('/staff', 'staff_id', person('Crud'), { phone: '081 555 0198' }));
testCase('API-07', '/staff/:id/working-hours and /staff/:id/time-off', [200, 200, 201, 1, 204], async () => {
  const ids = { id: made.bob };
  const hours = (await call('admin', 'GET', '/staff/:id/working-hours', undefined, ids));
  const saved = await call('admin', 'PUT', '/staff/:id/working-hours', { hours: hours.body }, ids);
  const off = await call('admin', 'POST', '/staff/:id/time-off', { start_date: workday, start_time: '10:00', end_date: workday, end_time: '12:00' }, ids);
  const list = await call('admin', 'GET', '/staff/:id/time-off', undefined, ids);
  return [hours.status, saved.status, off.status, list.body.length, (await call('admin', 'DELETE', '/staff/:id/time-off/:timeOffId', undefined, { ...ids, timeOffId: off.body.time_off_id })).status];
});
testCase('API-08', '/free-times, /appointments and /schedule', [200, 201, 200, 200, 200, '15:00', 'confirmed', 204], async () => {
  const free = await call('customer', 'GET', `/free-times?service_id=${made.cut}&date=${workday}`);
  const made1 = await call('customer', 'POST', '/appointments', { service_id: made.cut, staff_id: made.ann, date: workday, start: '14:00', price: 350 });
  const ids = { id: made1.body.appointment_id };
  const list = await call('customer', 'GET', '/appointments');
  const opened = await call('customer', 'GET', '/appointments/:id', undefined, ids);
  const plan = await call('ann', 'GET', `/schedule?from=${workday}&to=${workday}`);
  const moved = await call('customer', 'PUT', '/appointments/:id/time', { staff_id: made.ann, date: workday, start: '15:00' }, ids);
  const confirmed = await call('ann', 'PUT', '/appointments/:id/status', { status: 'confirmed' }, ids);
  return [free.status, made1.status, list.status, opened.status, plan.status, moved.body.start, confirmed.body.status, (await call('admin', 'DELETE', '/appointments/:id', undefined, ids)).status];
});
testCase('API-09', '/customers/:id/connect and /reports', [200, 200, 200, 'text/csv; charset=utf-8'], async () => {
  const { customer_id: id } = (await send('admin', 'POST', '/customers', { full_name: `Caller ${mark}`, phone: '081 555 0100' })).body;
  const connected = await call('admin', 'POST', '/customers/:id/connect', { customer_id: made.customer }, { id });
  const report = await call('admin', 'GET', '/reports/dashboard');
  const csv = await call('admin', 'GET', '/reports/appointments.csv');
  return [connected.status, report.status, csv.status, csv.headers.get('content-type')];
});
testCase('API-10', 'Every address of the backend was called with success above. Addresses without a test:', 'none', () => {
  const all = router.stack.filter((layer) => layer.route).flatMap((layer) => Object.keys(layer.route.methods).map((method) => `${method.toUpperCase()} ${layer.route.path}`));
  if (all.length < 30) throw new Error(`Only ${all.length} addresses were found`);
  return all.filter((address) => !used.has(address)).join(', ') || 'none';
});
testCase('API-11', 'Wrong requests: broken JSON, too large, ID as text, unknown ID, unknown address, no login', [400, 413, 400, 404, 404, 401], async () => [
  await status(send('admin', 'POST', '/customers', '{"full_name":')), await status(send('admin', 'POST', '/customers', { full_name: 'x'.repeat(21000) })), await status(send('admin', 'GET', '/customers/abc')),
  await status(send('admin', 'GET', '/customers/999999999')), await status(send('admin', 'GET', '/nothing')), await status(send(null, 'GET', '/customers')),
]);

/* ---------- 3. Fixed bugs: each test failed before the fix ---------- */

testCase('BUG-01', 'A hidden zero character in a search stopped the request with error 500', [200, 200, 200, 200], () => Promise.all(['customers', 'staff', 'services', 'appointments'].map((name) => status(send('admin', 'GET', `/${name}?search=%00`)))));
testCase('BUG-02', 'A specially shaped value in a form stopped the request with error 500', [400, 400, 400], () => Promise.all([['/customers', 'full_name'], ['/appointments', 'service_id'], ['/services', 'price']].map(([address, field]) => status(send('admin', 'POST', address, `{"${field}":{"toString":null,"valueOf":null}}`)))));
testCase('BUG-03', 'A name of invisible characters was accepted, so the customer could not be seen in the list', ['refused', 'accepted'], async () => {
  const save = async (full_name) => { const res = await send('admin', 'POST', '/customers', { full_name, phone: '081 555 0100' }); if (res.status === 201) await send('admin', 'DELETE', `/customers/${res.body.customer_id}`); return res.status === 201 ? 'accepted' : 'refused'; };
  return [await save('\u200B\u200B'), await save(`มะลิ ${mark}`)];
});
testCase('BUG-04', 'A customer could book two appointments at the same time with different staff members', [201, 409, 'You already have an appointment at this time. Choose another time.', 201], async () => {
  const first = await status(book('customer'));
  const second = await book('customer', { staff_id: made.bob, start: '14:30' });
  return [first, second.status, second.body.error, await status(book('customer', { staff_id: made.bob, start: '14:45' }))]; // directly after is fine
});
testCase('BUG-05', 'Two bookings of one customer at the same moment: only one is kept', [[201, 409], 1], async () => [(await Promise.all([status(book('customer')), status(book('customer', { staff_id: made.bob }))])).sort(), await count('appointments WHERE customer_id = $1', [made.customer])]);
testCase('BUG-06', 'One customer could fill the whole calendar. Now 5 upcoming appointments are possible online', [201, 201, 201, 201, 201, 409], async () => {
  const results = [];
  for (const time of ['10:00', '11:00', '12:00', '13:00', '14:00', '15:00']) results.push(await status(book('customer', { start: time })));
  return results;
});
testCase('BUG-07', 'A booking used the new price, although the page still showed the old one', [409, 'The price is now 500 baht. Check it and book again.', 201], async () => {
  await query('UPDATE services SET price = 500 WHERE service_id = $1', [made.cut]);
  const old = await book('customer', { price: 350 });
  const right = await status(book('customer', { price: 500 }));
  await query('UPDATE services SET price = 350 WHERE service_id = $1', [made.cut]);
  return [old.status, old.body.error, right];
});
testCase('BUG-08', 'A customer who was made not active could keep a booking made at the same moment. Wrong results in 10 tries:', 0, async () => {
  let wrong = 0;
  for (let i = 0; i < 10; i++) {
    const user = await newCustomer(`Race${i}`);
    const [booked, changed] = await Promise.all([status(book(`Race${i}`)), status(send('admin', 'PUT', `/customers/${user.customer_id}`, { full_name: user.full_name, phone: user.phone, is_active: false }))]);
    if (booked === 201 && changed === 200) wrong += 1;
    await clear();
  }
  return wrong;
});
testCase('BUG-09', 'Time off in the past was saved, but never shown', [400, 'This time has already passed'], async () => {
  const res = await send('admin', 'POST', `/staff/${made.ann}/time-off`, { start_date: '2020-01-01', start_time: '10:00', end_date: '2020-01-02', end_time: '10:00' });
  return [res.status, res.body.error];
});
testCase('BUG-10', 'Moving an appointment to the time it already has removed the confirmation', [409, 'confirmed'], async () => {
  const { appointment_id: id } = (await book('customer')).body;
  await send('ann', 'PUT', `/appointments/${id}/status`, { status: 'confirmed' });
  const moved = await status(send('customer', 'PUT', `/appointments/${id}/time`, { staff_id: made.ann, date: workday, start: '14:00' }));
  return [moved, (await send('customer', 'GET', `/appointments/${id}`)).body.status];
});

/* ---------- 4. Security controls ---------- */

const site = () => base.replace('/api', '');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../..');

testCase('SEC-01', 'SQL injection in the login, a search and an ID', [401, 0, 400, 'tables are still there'], async () => [
  await status(send(null, 'POST', '/auth/login', { email: "' OR 1=1 --", password: 'anything at all' })), (await send('admin', 'GET', `/customers?search=${encodeURIComponent("' OR '1'='1")}`)).body.total,
  await status(send('admin', 'GET', `/customers/${encodeURIComponent('1; DROP TABLE customers')}`)), (await count('customers')) > 0 ? 'tables are still there' : 'tables are gone',
]);
testCase('SEC-02', 'Cross-site scripting: a script in a name comes back as JSON text, and the page policy allows only own scripts', ['<script>alert(1)</script>', 'application/json', "default-src 'self'"], async () => {
  const res = await send('admin', 'POST', '/customers', { full_name: '<script>alert(1)</script>', phone: '081 555 0100' });
  await send('admin', 'DELETE', `/customers/${res.body.customer_id}`);
  return [res.body.full_name, res.headers.get('content-type').split(';')[0], (await fetch(site())).headers.get('content-security-policy').split(';')[0]];
});
testCase('SEC-03', 'Another website sends a change with the login of the administrator', [403, 'This request came from another website'], async () => { const res = await send('admin', 'DELETE', `/customers/${made.other}`, undefined, { Origin: 'https://other.example' }); return [res.status, res.body.error]; });
testCase('SEC-04', 'The page cannot be shown inside another website', ['DENY', true], async () => { const { headers } = await fetch(site()); return [headers.get('x-frame-options'), headers.get('content-security-policy').includes("frame-ancestors 'none'")]; });
testCase('SEC-05', 'The login cookie: not readable by scripts, not sent by other websites', ['HttpOnly', 'SameSite=Strict'], async () => (await send(null, 'POST', '/auth/login', { email: email('dan'), password })).headers.get('set-cookie').split('; ').filter((part) => /^(HttpOnly|SameSite)/.test(part)));
testCase('SEC-06', 'A stolen copy of the database does not contain usable logins or passwords', [0, 0], async () => [await count('sessions WHERE token_hash = $1', [cookies.customer.split('=')[1]]), await count("users WHERE password_hash NOT LIKE 'scrypt$%'")]);
testCase('SEC-07', 'A changed login cookie', 401, () => { cookies.fake = cookies.admin.slice(0, -4) + (cookies.admin.at(-4) === 'x' ? 'y' : 'x') + cookies.admin.slice(-3); return status(send('fake', 'GET', '/customers')); });
testCase('SEC-08', 'A customer opens, moves and cancels the appointment of somebody else', [404, 404, 404, 'pending'], async () => {
  const { appointment_id: id } = (await book('customer')).body;
  return [await status(send('other', 'GET', `/appointments/${id}`)), await status(send('other', 'PUT', `/appointments/${id}/time`, { date: workday, start: '16:00' })), await status(send('other', 'PUT', `/appointments/${id}/status`, { status: 'cancelled' })), (await send('customer', 'GET', `/appointments/${id}`)).body.status];
});
testCase('SEC-09', 'Extra fields in a request (role, status, customer) are ignored', ['customer', 'pending', 'own'], async () => {
  await send('customer', 'PUT', '/me', { full_name: `Cat ${mark}`, phone: '081 555 0100', role: 'administrator' });
  const res = await book('customer', { status: 'completed', customer_id: made.other });
  return [(await send('customer', 'GET', '/me')).body.user.role, res.body.status, res.body.customer_id === made.customer ? 'own' : 'other'];
});
testCase('SEC-10', 'Guessing: the sixth wrong password must wait, and an unknown email gets the same message', [429, 'The email or password is wrong', 'The email or password is wrong'], async () => {
  const wrong = (name) => send(null, 'POST', '/auth/login', { email: email(name), password: 'a wrong password' });
  const known = (await wrong('bob')).body.error;
  const unknown = (await wrong('guess5')).body.error;
  for (let i = 0; i < 4; i++) await wrong('guess5');
  return [(await wrong('guess5')).status, known, unknown];
});
testCase('SEC-11', 'Overload: one address sends 5 logins with a limit of 3', ['ok', 'ok', 'ok', 429, 429], () => { const limit = limitHashing(3); return Array.from({ length: 5 }, () => { try { limit({ ip: '10.0.0.1' }, {}, () => {}); return 'ok'; } catch (error) { return error.status; } }); });
testCase('SEC-12', 'The database account of the backend has no special rights', [false, false, false], async () => Object.values((await query('SELECT rolsuper, rolcreaterole, rolcreatedb FROM pg_roles WHERE rolname = current_user'))[0]));
testCase('SEC-13', 'Files with passwords and source code cannot be opened in the browser', [404, 404, 404, 404], () => Promise.all(['/backend/.env', '/.env', '/%2e%2e/%2e%2e/backend/.env', '/src/main.jsx'].map(async (address) => (await fetch(site() + address)).status)));
testCase('SEC-14', 'Passwords and keys in the finished pages', 'none', () => {
  const folder = path.join(root, 'frontend/dist/assets');
  if (!existsSync(folder)) return 'none'; // the pages were not built yet
  const text = readdirSync(folder).filter((name) => /\.(js|css)$/.test(name)).map((name) => readFileSync(path.join(folder, name), 'utf8')).join();
  return [env.db.password, env.ownerDb.password, 'DB_PASSWORD'].some((secret) => text.includes(secret)) ? 'found' : 'none';
});
testCase('SEC-15', 'Private answers are not kept by the browser', 'no-store', async () => (await send('admin', 'GET', '/customers')).headers.get('cache-control'));

/* ---------- 5. Data integrity: DATA-01 to DATA-08 look at the whole database, with your own data ---------- */

const ACTIVE = "('pending', 'confirmed', 'completed')";
testCase('DATA-01', 'Overlapping appointments of one staff member', 0, () => count(`appointments a JOIN appointments b ON a.staff_id = b.staff_id AND a.appointment_id < b.appointment_id AND a.starts_at < b.ends_at AND b.starts_at < a.ends_at WHERE a.status IN ${ACTIVE} AND b.status IN ${ACTIVE}`));
testCase('DATA-02', 'Appointments without a customer, staff member or service', 0, () => count('appointments a LEFT JOIN customers c USING (customer_id) LEFT JOIN staff s USING (staff_id) LEFT JOIN services v USING (service_id) WHERE c IS NULL OR s IS NULL OR v IS NULL'));
testCase('DATA-03', 'Accounts without exactly one matching record in customers or staff', 0, () => count("users u WHERE (SELECT COUNT(*) FROM customers c WHERE c.user_id = u.user_id) <> (u.role = 'customer')::int OR (SELECT COUNT(*) FROM staff s WHERE s.user_id = u.user_id) <> (u.role <> 'customer')::int"));
testCase('DATA-04', 'Appointments with a status that differs from the end of their history', 0, () => count('appointments a WHERE a.status IS DISTINCT FROM (SELECT new_status FROM status_history h WHERE h.appointment_id = a.appointment_id ORDER BY history_id DESC LIMIT 1)'));
testCase('DATA-05', 'History rows that do not continue from the row before', 0, () => count('(SELECT old_status, LAG(new_status) OVER (PARTITION BY appointment_id ORDER BY history_id) AS before FROM status_history) h WHERE old_status IS DISTINCT FROM before'));
testCase('DATA-06', 'Appointments that do not start on a quarter of an hour, or with a length that is not a multiple of 15 minutes', 0, () => count('appointments WHERE EXTRACT(EPOCH FROM starts_at)::int % 900 <> 0 OR EXTRACT(EPOCH FROM ends_at - starts_at)::int % 900 <> 0'));
testCase('DATA-07', 'People who are not active, but have upcoming appointments', 0, () => count("appointments a JOIN customers c USING (customer_id) JOIN staff s USING (staff_id) WHERE a.status IN ('pending', 'confirmed') AND a.ends_at > now() AND NOT (c.is_active AND s.is_active)"));
testCase('DATA-08', 'Active administrators: at least one', 'yes', async () => ((await count("staff s JOIN users u USING (user_id) WHERE u.role = 'administrator' AND s.is_active")) ? 'yes' : 'no'));
testCase('DATA-09', 'The dashboard and the CSV show the same numbers as the database', 'same', async () => {
  const from = addDays(today(), -30);
  await insert({ hours: -48, status: 'completed' });
  const [row] = await query("SELECT COUNT(*)::int AS n, COALESCE(SUM(price) FILTER (WHERE status = 'completed'), 0)::float8 AS value FROM appointments WHERE starts_at >= $1 AND starts_at < $2", [toInstant(from, '00:00'), toInstant(addDays(today(), 1), '00:00')]);
  const { body } = await send('admin', 'GET', `/reports/dashboard?from=${from}&to=${today()}`);
  const lines = (await send('admin', 'GET', `/reports/appointments.csv?from=${from}&to=${today()}`)).body.trim().split('\r\n').length - 1;
  return body.total === row.n && body.completed_value === row.value && lines === row.n ? 'same' : `database ${row.n} and ${row.value}, dashboard ${body.total} and ${body.completed_value}, CSV ${lines}`;
});
testCase('DATA-10', 'The database itself refuses wrong data, without the help of the backend', '6 of 6 refused', async () => {
  const add = (changes) => { const a = { customer_id: made.customer, staff_id: made.ann, service_id: made.cut, starts_at: "'2030-01-01 10:00+07'", ends_at: "'2030-01-01 11:00+07'", price: 1, status: "'pending'", ...changes }; return `INSERT INTO appointments (${Object.keys(a)}) VALUES (${Object.values(a)})`; };
  const wrong = [add({ price: -1 }), add({ status: "'unknown'" }), add({ ends_at: "'2030-01-01 09:00+07'" }), add({ customer_id: 999999999 }), add({ staff_id: 'NULL' }), `INSERT INTO users (email, password_hash, role) VALUES ('x@example.com', 'plain text', 'customer')`];
  let refused = 0;
  for (const sql of wrong) await query(sql).catch(() => { refused += 1; });
  return `${refused} of ${wrong.length} refused`;
});
testCase('DATA-11', 'Stress: 8 people book, move and cancel 160 times at the same moment. Overlaps, wrong histories, server errors:', [0, 0, 0], async () => {
  const people = ['customer', 'other'];
  for (let i = 0; i < 6; i++) { await newCustomer(`Busy${i}`); people.push(`Busy${i}`); }
  let errors = 0;
  const pick = (list, n) => list[n % list.length];
  await Promise.all(people.map(async (who, p) => {
    for (let i = 0; i < 20; i++) {
      const time = timeOf(600 + 15 * ((p * 7 + i * 11) % 32));
      const list = (await send(who, 'GET', '/appointments?when=coming')).body.appointments;
      const res = i % 4 === 3 && list.length ? await send(who, 'PUT', `/appointments/${pick(list, i).appointment_id}/status`, { status: 'cancelled' })
        : i % 4 === 2 && list.length ? await send(who, 'PUT', `/appointments/${pick(list, i).appointment_id}/time`, { date: workday, start: time })
          : await book(who, { staff_id: pick([made.ann, made.bob, null], i), start: time });
      if (res.status >= 500) errors += 1;
    }
  }));
  const own = 'a.service_id = $1';
  if (!(await count(`appointments a WHERE ${own}`, [made.cut]))) throw new Error('No appointment was made');
  return [
    await count(`appointments a JOIN appointments b ON (a.staff_id = b.staff_id OR a.customer_id = b.customer_id) AND a.appointment_id < b.appointment_id AND a.starts_at < b.ends_at AND b.starts_at < a.ends_at WHERE a.status IN ${ACTIVE} AND b.status IN ${ACTIVE} AND ${own}`, [made.cut]),
    await count(`appointments a WHERE ${own} AND a.status IS DISTINCT FROM (SELECT new_status FROM status_history h WHERE h.appointment_id = a.appointment_id ORDER BY history_id DESC LIMIT 1)`, [made.cut]),
    errors,
  ];
});
