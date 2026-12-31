// Made-up services, staff members, customers and appointments, for demonstrations.
import crypto from 'node:crypto';
import { freeTimes } from '../rules/freeTimes.js';
import { hashPassword } from '../rules/password.js';
import { addDays, timeOf, today, toInstant, weekdayOf } from '../rules/time.js';

export async function addUser(run, { role, email, full_name, phone }, password) {
  const [user] = await run(
    `INSERT INTO users (email, password_hash, role) VALUES ($1, $2, $3)
     ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, role = EXCLUDED.role RETURNING user_id`,
    [email, await hashPassword(password), role],
  );
  const table = role === 'customer' ? 'customers' : 'staff';
  await run(`INSERT INTO ${table} (user_id, full_name, phone) VALUES ($1, $2, $3) ON CONFLICT (user_id) DO UPDATE SET is_active = true`, [user.user_id, full_name, phone]);
}

const SERVICES = [
  ['Hair', 'Haircut', 45, 350, 'Wash, cut and blow-dry.'], ['Hair', 'Blow-dry', 30, 250, 'Wash and styling.'],
  ['Hair', 'Hair color', 120, 1800, 'One color, with a care treatment after it.'], ['Hair', 'Hair treatment', 60, 900, 'Deep care for dry or colored hair.'],
  ['Nails', 'Manicure', 45, 400, 'Shape, care and polish.'], ['Nails', 'Gel nails', 90, 750, 'Gel polish that stays for about three weeks.'],
];
const CUSTOMERS = ['Somchai Dee', 'Kanda Boonmee', 'Pim Suksan', 'Anan Chai', 'Fon Rattana', 'Lek Thong', 'Nok Wongsa', 'Dao Intira', 'Aom Saelim', 'Boss Meesuk', 'Jane Prasert',
  'Tan Yodrak', 'Fah Limsong', 'May Kaewta', 'Ice Panya', 'Golf Jaidee', 'Ann Sirikul', 'Bee Charoen', 'Win Thepsiri', 'Noon Arunrat', 'Oat Kittisak', 'Praew Naree', 'Toon Somsri', 'Mint Wattana'];
const WORK = { Ploy: [['Haircut', 'Blow-dry', 'Hair color', 'Hair treatment'], [2, 3, 4, 5, 6]], Nan: [['Haircut', 'Blow-dry', 'Hair color', 'Hair treatment'], [3, 4, 5, 6, 7]], Beam: [['Manicure', 'Gel nails'], [2, 4, 5, 6, 7]] };

// The same "random" numbers every time, so that the sample always looks alike
let seed = 7;
const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const pick = (list) => list[Math.floor(random() * list.length)];

// Returns the number of appointments, or 0 when there are services already
export async function createSample(run) {
  if ((await run('SELECT 1 FROM services LIMIT 1')).length) return 0;
  const id = {};
  for (const name of ['Hair', 'Nails']) id[name] = (await run('INSERT INTO service_categories (category_name) VALUES ($1) RETURNING category_id', [name]))[0].category_id;
  for (const [category, name, length, price, text] of SERVICES) {
    id[name] = (await run('INSERT INTO services (category_id, service_name, length_minutes, price, description) VALUES ($1, $2, $3, $4, $5) RETURNING service_id', [id[category], name, length, price, text]))[0].service_id;
  }
  // Nobody knows these passwords. An administrator can set new ones on the Staff page.
  for (const name of Object.keys(WORK)) {
    if (!(await run('SELECT 1 FROM staff WHERE full_name = $1', [name])).length) await addUser(run, { role: 'staff', email: `${name.toLowerCase()}@example.com`, full_name: name, phone: '081 555 0191' }, crypto.randomBytes(18).toString('base64url'));
  }
  for (const [name, [services, days]] of Object.entries(WORK)) {
    const [{ staff_id }] = await run('SELECT staff_id FROM staff WHERE full_name = $1 ORDER BY staff_id LIMIT 1', [name]);
    id[name] = staff_id;
    for (const service of services) await run('INSERT INTO staff_services VALUES ($1, $2)', [staff_id, id[service]]);
    for (const day of days) await run("INSERT INTO working_hours (staff_id, weekday, start_time, end_time) VALUES ($1, $2, '10:00', '19:00')", [staff_id, day]);
  }
  const customers = [];
  for (const [i, name] of CUSTOMERS.entries()) {
    customers.push((await run('INSERT INTO customers (full_name, phone) VALUES ($1, $2) RETURNING customer_id', [name, `081 555 0${102 + i}`]))[0].customer_id);
  }
  // Mali is the customer of the demo accounts. Without them, she is a customer without an online account.
  const [found] = await run("SELECT customer_id FROM customers WHERE full_name = 'Mali Srisuk'");
  const mali = found?.customer_id ?? (await run("INSERT INTO customers (full_name, phone) VALUES ('Mali Srisuk', '081 555 0101') RETURNING customer_id"))[0].customer_id;

  // Appointments from 45 days ago until 14 days ahead
  const now = Date.now();
  const planned = [];
  for (let n = -45; n <= 14; n++) {
    const date = addDays(today(), n);
    const seen = new Set(); // nobody has two appointments on one day
    for (const [name, [services, days]] of Object.entries(WORK)) {
      if (!days.includes(weekdayOf(date))) continue;
      const busy = [];
      for (let i = 0; i < (n > 5 ? 2 : 6); i++) {
        const chosen = pick(services);
        const service = SERVICES.find((s) => s[1] === chosen);
        const times = freeTimes({ working: [[600, 1140]], busy, length: service[2] });
        if (!times.length || random() < 0.25) continue;
        const start = pick(times);
        busy.push([start, start + service[2]]);
        const startsAt = toInstant(date, timeOf(start));
        const dice = random();
        const past = startsAt.getTime() + service[2] * 60000 < now;
        const status = past ? (dice < 0.87 ? 'completed' : dice < 0.96 ? 'cancelled' : 'no_show') : startsAt < now || dice < 0.75 ? 'confirmed' : 'pending';
        const mine = n % 4 === 0 && !seen.has(mali); // some appointments for the demo customer
        const customer = mine ? mali : pick(customers.filter((c) => !seen.has(c)));
        seen.add(customer);
        const booked = new Date(Math.min(now - 60000 * (15 - n), startsAt.getTime() - (1 + Math.floor(random() * 6)) * 86400000));
        planned.push({ service, startsAt, status, booked, staff: id[name], customer });
      }
    }
  }
  planned.sort((a, b) => a.booked - b.booked); // booking numbers follow the order of booking
  for (const a of planned) {
    const [row] = await run(
      `INSERT INTO appointments (customer_id, staff_id, service_id, starts_at, ends_at, price, status, created_at)
       VALUES ($1, $2, $3, $4, $4::timestamptz + make_interval(mins => $5), $6, $7, $8) RETURNING appointment_id`,
      [a.customer, a.staff, id[a.service[1]], a.startsAt, a.service[2], a.service[3], a.status, a.booked],
    );
    await run("INSERT INTO status_history (appointment_id, new_status, changed_at) VALUES ($1, 'pending', $2)", [row.appointment_id, a.booked]);
    if (a.status !== 'pending') await run("INSERT INTO status_history (appointment_id, old_status, new_status, reason) VALUES ($1, 'pending', $2, 'Sample data')", [row.appointment_id, a.status]);
  }
  return planned.length;
}
