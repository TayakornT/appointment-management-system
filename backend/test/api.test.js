// Tests the API with the real database.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { query } from '../src/config/database.js';
import { addDays, today } from '../src/rules/time.js';
import { base, clear, cookieOf, cookies, email, insert, made, mark, password, person, send, service, start, status, stop, sunday, workday } from './helper.js';

before(start);
after(stop);
beforeEach(clear);

const book = (who, changes) => send(who, 'POST', '/appointments', { service_id: made.cut, staff_id: made.ann, date: workday, start: '14:00', ...changes });
const timesOf = async (who, options) => {
  const res = await send(who, 'GET', `/free-times?${new URLSearchParams({ service_id: made.cut, date: workday, ...options })}`);
  return Object.fromEntries(res.body.staff.map((s) => [s.staff_id, s.times]));
};

test('Accounts: register, log in, profile, password and log out', async () => {
  const data = { full_name: 'New Person', email: email('new').toUpperCase(), phone: '081 555 0111', password };
  const res = await send(null, 'POST', '/auth/register', { ...data, role: 'administrator' });
  assert.deepEqual([res.status, res.body.user.role, res.body.user.email], [201, 'customer', email('new')]);
  assert.match(res.headers.get('set-cookie'), /HttpOnly.*SameSite=Strict/i);
  assert.equal(await status(send(null, 'POST', '/auth/register', data)), 409);
  assert.equal(await status(send(null, 'POST', '/auth/login', { email: email('new'), password: 'a wrong password' })), 401);

  cookies.new = cookieOf(res);
  assert.equal((await send('new', 'PUT', '/me', { full_name: 'Other Name', phone: '081 555 0112' })).body.user.full_name, 'Other Name');
  assert.equal(await status(send('new', 'PUT', '/me/password', { current_password: 'a wrong password', password: `Green-${mark}-chairs` })), 403);
  assert.equal(await status(send('new', 'PUT', '/me/password', { current_password: password, password: `Green-${mark}-chairs` })), 204);
  assert.equal(await status(send(null, 'POST', '/auth/login', { email: email('new'), password })), 401);
  assert.equal(await status(send('new', 'POST', '/auth/logout')), 204);
  assert.equal((await send('new', 'GET', '/me')).body.user, null);
  const [row] = await query('SELECT * FROM users WHERE email = $1', [email('new')]);
  assert.match(row.password_hash, /^scrypt\$/);
});

test('Permissions: every address refuses the roles that may not use it', async () => {
  const table = { // address: roles that get past the permission check
    'GET /customers': 'admin', 'POST /customers': 'admin', 'PUT /customers/1': 'admin', 'DELETE /customers/999999999': 'admin',
    'GET /staff': 'admin', 'POST /staff': 'admin', 'PUT /staff/1': 'admin', 'DELETE /staff/999999999': 'admin',
    'POST /services': 'admin', 'PUT /services/1': 'admin', 'DELETE /services/999999999': 'admin',
    'GET /categories': 'admin', 'POST /categories': 'admin', 'PUT /categories/1': 'admin', 'DELETE /categories/999999999': 'admin',
    'PUT /staff/1/working-hours': 'admin', 'POST /staff/1/time-off': 'admin', 'DELETE /staff/1/time-off/999999999': 'admin',
    'GET /free-times': 'admin customer', 'GET /schedule': 'admin ann', 'GET /appointments': 'admin ann customer', 'POST /appointments': 'admin customer',
    'PUT /appointments/999999999/time': 'admin customer', 'PUT /appointments/999999999/status': 'admin ann customer', 'DELETE /appointments/999999999': 'admin',
    'GET /reports/dashboard': 'admin ann', 'GET /reports/appointments.csv': 'admin',
  };
  for (const [line, allowed] of Object.entries(table)) {
    const [method, path] = line.split(' ');
    const body = ['POST', 'PUT'].includes(method) ? {} : undefined; // empty, so nothing is ever changed
    assert.equal(await status(send(null, method, path, body)), 401, `without a login: ${line}`);
    for (const role of ['admin', 'ann', 'customer']) {
      const code = await status(send(role, method, path, body));
      if (allowed.split(' ').includes(role)) assert.notEqual(code, 403, `${role} may use ${line}`);
      else assert.equal(code, 403, `${role} may not use ${line}`);
    }
  }
  assert.equal(await status(send('ann', 'GET', `/staff/${made.bob}/working-hours`)), 403);
  assert.equal(await status(send('ann', 'GET', `/staff/${made.ann}/working-hours`)), 200);
  assert.equal(await status(send('admin', 'POST', '/customers', {}, { Origin: 'https://other.example' })), 403);
});

test('CRUD: customers, with search and pages', async () => {
  const created = await send('admin', 'POST', '/customers', { full_name: `Walk In ${mark}`, phone: '081 555 0199' });
  assert.deepEqual([created.status, created.body.email, created.body.is_active], [201, null, true]);
  const path = `/customers/${created.body.customer_id}`;
  assert.equal((await send('admin', 'GET', path)).body.phone, '081 555 0199');
  assert.equal((await send('admin', 'PUT', path, { full_name: `Walk Out ${mark}`, phone: '081 555 0199', is_active: false })).body.is_active, false);
  const found = (await send('admin', 'GET', `/customers?search=${mark}&size=1&page=2`)).body;
  assert.deepEqual([found.customers.length, found.page, found.pages === found.total], [1, 2, true]);
  assert.equal(await status(send('admin', 'DELETE', path)), 204);
  assert.equal(await status(send('admin', 'GET', path)), 404);
  assert.deepEqual(Object.keys((await send('admin', 'POST', '/customers', { phone: 'x' })).body.fields), ['full_name', 'phone']);
});

test('CRUD: services and categories', async () => {
  const created = await send('admin', 'POST', '/services', service('Perm', { length_minutes: 90, price: 1200.5 }));
  assert.deepEqual([created.status, created.body.price, created.body.staff.length], [201, 1200.5, 2]);
  const path = `/services/${created.body.service_id}`;
  assert.equal(await status(send('admin', 'POST', '/services', service('PERM'))), 409);
  const hidden = await send('admin', 'PUT', path, service('Perm', { is_active: false, staff_ids: [made.bob] }));
  assert.deepEqual([hidden.body.is_active, hidden.body.staff.map((s) => s.staff_id)], [false, [made.bob]]);
  const names = async (who) => (await send(who, 'GET', `/services?search=${mark}`)).body.map((s) => s.service_name);
  assert.ok((await names('admin')).includes(`Perm ${mark}`));
  assert.ok(!(await names('customer')).includes(`Perm ${mark}`) && !(await names(null)).includes(`Perm ${mark}`)); // BR: only active services
  assert.equal(await status(send('admin', 'DELETE', path)), 204);
  const bad = (await send('admin', 'POST', '/services', service('Bad', { length_minutes: 50, price: -1, category_id: '' }))).body.fields;
  assert.deepEqual(Object.keys(bad), ['category_id', 'length_minutes', 'price']);
  assert.equal(await status(send('admin', 'DELETE', `/categories/${made.category}`)), 409); // has services
  const category = await send('admin', 'POST', '/categories', { category_name: `Nails ${mark}` });
  assert.equal((await send('admin', 'PUT', `/categories/${category.body.category_id}`, { category_name: `Feet ${mark}` })).body.category_name, `Feet ${mark}`);
  assert.equal(await status(send('admin', 'DELETE', `/categories/${category.body.category_id}`)), 204);
});

test('CRUD: staff members, and the role works at once', async () => {
  const created = await send('admin', 'POST', '/staff', person('Eve', { role: 'administrator' }));
  assert.equal(created.status, 201);
  const path = `/staff/${created.body.staff_id}`;
  cookies.eve = cookieOf(await send(null, 'POST', '/auth/login', { email: email('eve'), password }));
  assert.equal(await status(send('eve', 'GET', '/customers')), 200);
  assert.equal((await send('admin', 'PUT', path, person('Eve', { password: '', service_ids: [made.cut] }))).body.role, 'staff');
  assert.equal(await status(send('eve', 'GET', '/customers')), 403);
  assert.equal((await send('admin', 'PUT', path, person('Eve', { password: '', is_active: false }))).body.is_active, false);
  assert.equal((await send('eve', 'GET', '/me')).body.user, null); // the login stops working
  assert.equal(await status(send(null, 'POST', '/auth/login', { email: email('eve'), password })), 403);
  assert.equal(await status(send('admin', 'DELETE', path)), 204);
  assert.equal(await status(send('admin', 'POST', '/staff', person('Ann'))), 409);
});

test('Booking: a customer books a free time, and the time is used', async () => {
  const res = await book('customer', { customer_id: made.other }); // the other customer's ID is ignored
  assert.equal(res.status, 201);
  assert.match(res.body.booking_number, /^A-\d+$/);
  assert.deepEqual([res.body.customer_id, res.body.status, res.body.date, res.body.start, res.body.end, res.body.price], [made.customer, 'pending', workday, '14:00', '14:45', 350]);
  const times = await timesOf('other');
  assert.ok(!times[made.ann].includes('13:30') && !times[made.ann].includes('14:30') && times[made.ann].includes('13:15') && times[made.ann].includes('14:45'));
  assert.ok(times[made.bob].includes('14:00'));
  assert.equal(await status(book('other', { start: '14:30' })), 409);
  assert.equal(await status(book('other', { start: '14:45' })), 201); // directly after
});

test('Booking: rules for time, service and staff', async () => {
  assert.equal(await status(book('customer', { date: sunday })), 409); // day off
  assert.equal(await status(book('customer', { start: '18:30' })), 409); // would end after 19:00
  assert.equal(await status(book('customer', { start: '14:10' })), 400);
  assert.equal(await status(book('customer', { date: addDays(today(), -1) })), 409);
  assert.equal(await status(book('customer', { date: addDays(today(), 61) })), 409); // more than 60 days ahead
  assert.equal(await status(book('customer', { service_id: made.color, staff_id: made.bob })), 400); // Bob does not do this
  assert.equal(await status(book('customer', { service_id: 999999999 })), 400);
  assert.deepEqual((await book('admin')).body.fields, { customer_id: 'Choose a customer' });
  const byPhone = await book('admin', { customer_id: made.other });
  assert.deepEqual([byPhone.status, byPhone.body.status], [201, 'confirmed']);
});

test('Booking: ten customers at the same moment, and only one gets the time', async () => {
  const results = await Promise.all(Array.from({ length: 10 }, (_, i) => book(i % 2 ? 'customer' : 'other')));
  assert.deepEqual(results.map((r) => r.status).sort(), [201, ...Array(9).fill(409)]);
  // The database refuses a double booking too, even without the backend rules
  await assert.rejects(query(
    `INSERT INTO appointments (customer_id, staff_id, service_id, starts_at, ends_at, price, status)
     SELECT customer_id, staff_id, service_id, starts_at + interval '15 minutes', ends_at + interval '15 minutes', price, status FROM appointments WHERE staff_id = $1`, [made.ann],
  ), /no_double_booking/);
});

test('Booking: any available staff member', async () => {
  const first = await book('customer', { staff_id: null });
  const second = await book('other', { staff_id: null });
  assert.deepEqual([first.body.staff_id, second.body.staff_id].sort(), [made.ann, made.bob].sort());
  assert.equal(await status(book('customer', { staff_id: null })), 409);
});

test('Moving: to a free time, and a confirmed appointment must be confirmed again', async () => {
  const { appointment_id: id } = (await book('customer')).body;
  await send('ann', 'PUT', `/appointments/${id}/status`, { status: 'confirmed' });
  await query('UPDATE services SET price = 999, length_minutes = 60 WHERE service_id = $1', [made.cut]); // later changes to the service
  assert.ok((await timesOf('customer', { appointment_id: id }))[made.ann].includes('14:15')); // its own time counts as free
  const moved = await send('customer', 'PUT', `/appointments/${id}/time`, { staff_id: made.ann, date: workday, start: '14:15' });
  assert.deepEqual([moved.status, moved.body.start, moved.body.end, moved.body.status, moved.body.price], [200, '14:15', '15:00', 'pending', 350]); // BR-07
  await query('UPDATE services SET price = 350, length_minutes = 45 WHERE service_id = $1', [made.cut]);
  assert.equal(await status(send('other', 'PUT', `/appointments/${id}/time`, { date: workday, start: '16:00' })), 404);
  const soon = await insert({ hours: 23 });
  const late = await send('customer', 'PUT', `/appointments/${soon}/time`, { date: workday, start: '16:00' });
  assert.deepEqual([late.status, /call the salon/.test(late.body.error)], [409, true]);
});

test('Status: each role changes only what the rules allow, and the history remembers it', async () => {
  const { appointment_id: id } = (await book('customer')).body;
  const change = (who, state, target = id) => send(who, 'PUT', `/appointments/${target}/status`, { status: state, reason: 'Test' });
  assert.equal(await status(change('customer', 'confirmed')), 409);
  assert.equal(await status(change('bob', 'confirmed')), 404); // not his appointment
  assert.equal((await change('ann', 'confirmed')).body.status, 'confirmed');
  assert.equal(await status(change('ann', 'completed')), 409); // not started yet
  assert.equal(await status(change('ann', 'pending')), 400);
  assert.equal(await status(change('other', 'cancelled')), 404);
  assert.equal((await change('customer', 'cancelled')).body.status, 'cancelled');
  assert.equal(await status(change('admin', 'confirmed')), 409); // final
  assert.ok((await timesOf('other'))[made.ann].includes('14:00')); // free again
  const { history } = (await send('admin', 'GET', `/appointments/${id}`)).body;
  assert.deepEqual(history.map((h) => [h.new_status, h.changed_by]), [['pending', `Cat ${mark}`], ['confirmed', `Ann ${mark}`], ['cancelled', `Cat ${mark}`]]);
  const started = await insert({ hours: -0.5 });
  assert.equal(await status(change('customer', 'completed', started)), 409);
  assert.equal((await change('ann', 'no_show', started)).body.status, 'no_show');
});

test('Lists: own appointments only, search, filters and pages', async () => {
  await book('customer');
  await book('other', { staff_id: made.bob, start: '10:00' });
  await insert({ hours: -48, status: 'completed' });
  const list = async (who, options) => (await send(who, 'GET', `/appointments?${new URLSearchParams(options)}`)).body;
  assert.deepEqual([(await list('customer')).total, (await list('ann')).total, (await list('bob')).total], [2, 2, 1]);
  assert.equal((await list('customer', { staff_id: made.bob })).total, 0);
  assert.deepEqual([(await list('customer', { when: 'coming' })).total, (await list('customer', { when: 'past' })).total], [1, 1]);
  assert.equal((await list('admin', { search: `Dan ${mark}` })).appointments[0].customer_name, `Dan ${mark}`);
  assert.equal((await list('admin', { search: mark, status: 'pending', from: workday, to: workday, service_id: made.cut })).total, 2);
  const page = await list('admin', { search: mark, size: 2, page: 2 });
  assert.deepEqual([page.appointments.length, page.pages], [1, 2]);
  assert.equal((await list('admin', { search: "' OR 1=1 --" })).total, 0);
  assert.deepEqual(Object.keys((await list('admin', { page: 0, status: 'x', order: 'x', from: '2026-02-30' })).fields).sort(), ['from', 'order', 'page', 'status']);
});

test('Scheduling: working hours, time off and the schedule', async () => {
  await book('customer');
  const hours = await send('admin', 'PUT', `/staff/${made.ann}/working-hours`, { hours: [{ weekday: 7, start: '10:00', end: '12:00' }] });
  assert.equal(hours.body.outside.length, 1); // the booked appointment no longer fits, and is reported
  const week = [1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, start: '10:00', end: '19:00' }));
  await send('admin', 'PUT', `/staff/${made.ann}/working-hours`, { hours: week });
  assert.equal(await status(send('admin', 'PUT', `/staff/${made.ann}/working-hours`, { hours: [...week, { weekday: 1, start: '18:00', end: '20:00' }] })), 400);

  const off = (from, to) => send('admin', 'POST', `/staff/${made.ann}/time-off`, { start_date: workday, start_time: from, end_date: workday, end_time: to, reason: 'Dentist' });
  const refused = await off('14:30', '16:00');
  assert.deepEqual([refused.status, refused.body.error.includes(`Cat ${mark}`)], [409, true]);
  const added = await off('15:00', '16:00');
  assert.equal(added.status, 201);
  assert.ok(!(await timesOf('other'))[made.ann].includes('15:30'));
  const plan = (await send('ann', 'GET', `/schedule?from=${workday}&to=${workday}&staff_id=${made.bob}`)).body; // Bob's ID is ignored
  assert.deepEqual([plan.staff.map((s) => s.staff_id), plan.appointments.length, plan.staff[0].time_off.length], [[made.ann], 1, 1]);
  assert.equal(await status(send('admin', 'DELETE', `/staff/${made.ann}/time-off/${added.body.time_off_id}`)), 204);
});

test('BR-08: records with appointments are kept, and people with upcoming ones stay active', async () => {
  const { appointment_id: id } = (await book('customer')).body;
  for (const path of [`/services/${made.cut}`, `/staff/${made.ann}`, `/customers/${made.customer}`]) assert.equal(await status(send('admin', 'DELETE', path)), 409, path);
  assert.equal(await status(send('admin', 'PUT', `/staff/${made.ann}`, person('Ann', { password: '', is_active: false }))), 409);
  assert.equal(await status(send('admin', 'PUT', `/customers/${made.customer}`, { full_name: `Cat ${mark}`, phone: '081 555 0100', is_active: false })), 409);
  assert.equal(await status(send('admin', 'DELETE', `/appointments/${id}`)), 204); // entered by mistake
});

test('Reports: the numbers match, staff see their own, and the CSV opens in a spreadsheet', async () => {
  await insert({ hours: -48, status: 'completed' });
  await insert({ hours: -47, status: 'cancelled' });
  await insert({ hours: -46, status: 'completed', staff: made.bob });
  const period = `from=${addDays(today(), -5)}&to=${today()}`;
  const own = (await send('ann', 'GET', `/reports/dashboard?${period}`)).body;
  assert.deepEqual([own.total, own.completed_value, own.by_status.completed, own.by_status.cancelled, own.by_day.length], [2, 350, 1, 1, 6]);
  assert.deepEqual(own.by_staff, [{ name: `Ann ${mark}`, count: 2 }]);
  const all = (await send('admin', 'GET', `/reports/dashboard?${period}`)).body;
  const sum = (list) => list.reduce((n, x) => n + x.count, 0);
  assert.deepEqual([sum(all.by_day), sum(all.by_service), sum(all.by_staff), Object.values(all.by_status).reduce((a, b) => a + b)], Array(4).fill(all.total));
  const csv = await send('admin', 'GET', `/reports/appointments.csv?${period}`);
  assert.equal(csv.body.trim().split('\r\n').length, all.total + 1);
  assert.equal(await status(send('admin', 'GET', '/reports/dashboard?from=2020-01-01&to=2026-01-01')), 400);
});

test('Errors: clear answers without technical details', async () => {
  assert.equal(await status(send('admin', 'GET', '/customers/abc')), 400);
  assert.equal(await status(send('admin', 'POST', '/customers', '{"full_name":')), 400);
  assert.deepEqual((await send('admin', 'GET', '/nothing')).body.error, 'There is nothing at GET /api/nothing');
  assert.equal(await status(send('admin', 'POST', '/customers', { full_name: 'x'.repeat(21000) })), 413);
  assert.equal((await fetch(`${base.replace('/api', '')}/backend/.env`)).status, 404);
});
