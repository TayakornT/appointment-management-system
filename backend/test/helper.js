// Starts the application for a test file, with its own people, services and working hours.
// Everything has a random mark in its name and is deleted at the end.
import app from '../src/app.js';
import { pool, query } from '../src/config/database.js';
import { migrate } from '../src/config/migrate.js';
import { addDays, today, toInstant, weekdayOf } from '../src/rules/time.js';

let server;
export let base = '';
export const mark = String(Date.now()).slice(-8);
export const email = (name) => `${name}.${mark}@example.com`;
const secret = Math.random().toString(36).slice(2, 10); // a new password for every run
export const password = `Blue-${secret}-lamps`;
export const cookies = {};
export const made = {};

// A working day at least 7 days ahead. The test staff works every day except Sunday.
export const workday = (() => { let d = addDays(today(), 7); while (weekdayOf(d) === 7) d = addDays(d, 1); return d; })();
export const sunday = (() => { let d = addDays(today(), 7); while (weekdayOf(d) !== 7) d = addDays(d, 1); return d; })();

// Sends a request as one of the roles, or without a login when `who` is null
export async function send(who, method, path, body, headers = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(cookies[who] ? { Cookie: cookies[who] } : {}), ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  const text = await res.text();
  const json = res.headers.get('content-type')?.includes('json');
  return { status: res.status, body: text ? (json ? JSON.parse(text) : text) : null, headers: res.headers };
}
export const cookieOf = (res) => res.headers.get('set-cookie')?.split(';')[0];
export const status = async (request) => (await request).status;

export const service = (name, changes) => ({ service_name: `${name} ${mark}`, category_id: made.category, length_minutes: 45, price: 350, description: null, is_active: true, staff_ids: [made.ann, made.bob], ...changes });
export const person = (name, changes) => ({ full_name: `${name} ${mark}`, phone: null, email: email(name.toLowerCase()), password, role: 'staff', is_active: true, service_ids: [], ...changes });

// Puts an appointment directly into the database, for example one that has already started
export async function insert({ hours, length = 45, status: state = 'confirmed', staff = made.ann, customer = made.customer }) {
  const [row] = await query(
    `INSERT INTO appointments (customer_id, staff_id, service_id, starts_at, ends_at, price, status)
     VALUES ($1, $2, $3, now() + make_interval(mins => $4), now() + make_interval(mins => $5), 350, $6) RETURNING appointment_id`,
    [customer, staff, made.cut, Math.round(hours * 60), Math.round(hours * 60) + length, state],
  );
  return row.appointment_id;
}
export const clear = () => query('DELETE FROM appointments WHERE service_id IN (SELECT service_id FROM services WHERE service_name LIKE $1)', [`%${mark}`]);
export const at = (date, time) => toInstant(date, time).toISOString();

export async function start() {
  console.log = () => {}; // hide the request log
  await migrate();
  await new Promise((ready) => { server = app.listen(0, '127.0.0.1', ready); });
  base = `http://127.0.0.1:${server.address().port}/api`;

  // The first administrator is a customer who gets the role directly in the database
  const register = async (name) => {
    const res = await send(null, 'POST', '/auth/register', { full_name: `${name} ${mark}`, email: email(name.toLowerCase()), phone: '081 555 0100', password });
    if (res.status !== 201) throw new Error(JSON.stringify(res.body));
    return [cookieOf(res), res.body.user];
  };
  const [adminCookie, admin] = await register('Admin');
  await query('DELETE FROM customers WHERE user_id = $1', [admin.user_id]);
  await query("UPDATE users SET role = 'administrator' WHERE user_id = $1", [admin.user_id]);
  [{ staff_id: made.admin }] = await query('INSERT INTO staff (user_id, full_name) VALUES ($1, $2) RETURNING staff_id', [admin.user_id, `Admin ${mark}`]);
  cookies.admin = adminCookie;
  for (const [key, name] of [['customer', 'Cat'], ['other', 'Dan']]) {
    const [cookie, user] = await register(name);
    cookies[key] = cookie;
    made[key] = user.customer_id;
  }

  const add = async (path, body, id) => {
    const res = await send('admin', 'POST', path, body);
    if (res.status !== 201) throw new Error(JSON.stringify(res.body));
    return res.body[id];
  };
  made.category = await add('/categories', { category_name: `Hair ${mark}` }, 'category_id');
  for (const [key, name] of [['ann', 'Ann'], ['bob', 'Bob']]) {
    made[key] = await add('/staff', person(name), 'staff_id');
    cookies[key] = cookieOf(await send(null, 'POST', '/auth/login', { email: email(key), password }));
    await send('admin', 'PUT', `/staff/${made[key]}/working-hours`, { hours: [1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, start: '10:00', end: '19:00' })) });
  }
  made.cut = await add('/services', service('Haircut'), 'service_id');
  made.color = await add('/services', service('Color', { length_minutes: 120, price: 1800, staff_ids: [made.ann] }), 'service_id');
}

export async function stop() {
  const like = `%${mark}%`;
  await clear();
  await query('DELETE FROM services WHERE service_name LIKE $1', [like]);
  await query('DELETE FROM service_categories WHERE category_name LIKE $1', [like]);
  await query('DELETE FROM customers WHERE full_name LIKE $1 OR user_id IN (SELECT user_id FROM users WHERE email LIKE $1)', [like]);
  await query('DELETE FROM staff WHERE user_id IN (SELECT user_id FROM users WHERE email LIKE $1)', [like]);
  await query('DELETE FROM users WHERE email LIKE $1', [like]);
  server.close();
  await pool.end();
}
