// Tests complete user workflows in a real browser: it opens pages, clicks and types like a person.
// Four people use the application at the same time, each in a separate browser window:
// an administrator, a staff member, an online customer and a customer who first calls the salon.
// The test makes its own staff member, service and customers, and deletes them at the end.
import crypto from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = process.env.SITE || 'http://127.0.0.1:4002';
const hidden = process.argv.includes('--hidden');
const pictures = path.join(root, 'workflow_screenshots');
mkdirSync(pictures, { recursive: true });

const mark = String(Date.now()).slice(-6);
const secret = () => crypto.randomBytes(12).toString('base64url');
// test_deployment.command gives the administrator of the public site. Otherwise the demo account is used.
const admin = process.env.TEST_EMAIL ? [null, process.env.TEST_EMAIL, process.env.TEST_PASSWORD] : readFileSync(path.join(root, 'demo_accounts.txt'), 'utf8').match(/^administrator\s+(\S+)\s+(\S+)/m);
const PATIENCE = site.startsWith('https:') ? 30000 : 8000; // a free hosting service is slower
const nida = { full_name: `Nida Test ${mark}`, email: `nida.${mark}@example.com`, password: secret() };
const korn = { full_name: `Korn Test ${mark}`, email: `korn.${mark}@example.com`, phone: '081 555 0171', password: secret() };
const suda = { full_name: `Suda Test ${mark}`, email: `suda.${mark}@example.com`, phone: '081 555 0172', password: secret() };
const category = `Care ${mark}`;
const service = `Face care ${mark}`;

/* ---------- Opening the browser ---------- */

async function openBrowser() {
  const options = { headless: hidden, slowMo: hidden ? 0 : 250 };
  if (process.env.CHROME_PATH) return chromium.launch({ ...options, executablePath: process.env.CHROME_PATH });
  for (const channel of ['chrome', 'msedge']) {
    try {
      return await chromium.launch({ ...options, channel });
    } catch (error) {
      if (!/is not found|doesn't exist|ENOENT/i.test(error.message)) throw error;
    }
  }
  console.log('Google Chrome was not found. Install it from https://www.google.com/chrome and run this file again.');
  return process.exit(1);
}
const browser = await openBrowser();
const problems = []; // errors inside the pages

async function person() {
  const context = await browser.newContext({ viewport: { width: 1200, height: 800 }, locale: 'en-GB', ignoreHTTPSErrors: process.env.LOCAL_CERTIFICATE === 'true' }); // its own login
  const page = await context.newPage();
  page.setDefaultTimeout(PATIENCE);
  page.on('pageerror', (error) => problems.push(error.message));
  await page.goto(site);
  return page;
}

/* ---------- Steps and results ---------- */

let flows = 0;
const failed = [];
async function flow(title, page, work) {
  flows += 1;
  const id = `FLOW-${flows}`;
  console.log(`\n${id}  ${title}`);
  try {
    await work(async (text, step) => {
      try {
        await step();
        console.log(`  PASS  ${text}`);
      } catch (error) {
        console.log(`  FAIL  ${text}\n        ${error.message.split('\n')[0]}`);
        throw error;
      }
    });
  } catch {
    failed.push(id);
  }
  await page.screenshot({ path: path.join(pictures, `${id.toLowerCase()}.png`), fullPage: true }).catch(() => {});
}
const sees = (page, text) => page.locator('main').getByText(text).first().waitFor();
const gone = (page, text) => page.locator('main').getByText(text).first().waitFor({ state: 'detached' });
const open = async (page, name) => {
  await page.locator('nav').getByRole('link', { name, exact: true }).click();
  await page.locator('nav a[aria-current]', { hasText: name }).waitFor(); // the new page is open
};
const button = (page, name) => page.getByRole('button', { name, exact: true });
const fill = async (page, values) => { for (const [id, value] of Object.entries(values)) await page.locator(`#${id}`).fill(String(value)); };
const status = (page, text) => page.locator('.status', { hasText: text }).first().waitFor();

async function login(page, { email, password }) {
  await open(page, 'Log in');
  await fill(page, { email, password });
  await page.locator('form').getByRole('button', { name: 'Log in' }).click();
  await button(page, 'Log out').waitFor();
}
async function register(page, { full_name, email, phone, password }) {
  await open(page, 'Create an account');
  await fill(page, { full_name, email, phone, password });
  await button(page, 'Create account').click();
  await button(page, 'Log out').waitFor();
}
// Chooses the day in 9 days and the free time at `position`. Returns the time.
async function chooseTime(scope, position) {
  await scope.getByRole('button', { name: 'Later' }).click();
  await scope.locator('.days button').nth(2).click();
  const time = scope.locator('.times button').nth(position);
  const text = await time.innerText();
  await time.click();
  return text;
}

/* ---------- The workflows ---------- */

const [boss, staff, customer, caller] = [await person(), await person(), await person(), await person()];
let first;
let second;
const bookedDay = new Date(Date.now() + (7 + 9 * 24) * 3600000).toISOString().slice(0, 10); // in 9 days, in Thailand time

await flow('The administrator prepares a new staff member and a new service', boss, async (step) => {
  await step('The administrator logs in and sees the dashboard', async () => { await login(boss, { email: admin[1], password: admin[2] }); await sees(boss, /appointments? today/); });
  await step('Adds a category', async () => { await open(boss, 'Categories'); await button(boss, 'New category').click(); await fill(boss, { category_name: category }); await button(boss, 'Add category').click(); await boss.locator('table').getByText(category).waitFor(); });
  await step('Adds a staff member with a first password', async () => {
    await open(boss, 'Staff');
    await button(boss, 'New staff member').click();
    await fill(boss, nida);
    await button(boss, 'Add staff member').click();
    await boss.locator('table').getByText(nida.full_name).waitFor();
  });
  await step('Sets working hours for every day', async () => {
    for (const day of ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']) await boss.getByRole('button', { name: `Add hours on ${day}` }).click();
    await button(boss, 'Save working hours').click();
    await sees(boss, `The working hours of ${nida.full_name} were saved.`);
  });
  await step('Adds a service that this person can do', async () => {
    await open(boss, 'Services');
    await button(boss, 'New service').click();
    await fill(boss, { service_name: service, length_minutes: 60, price: 1200 });
    await boss.locator('#category_id').selectOption({ label: category });
    await boss.getByLabel(nida.full_name).check();
    await button(boss, 'Add service').click();
    await boss.locator('table').getByText(service).waitFor();
  });
  await step('A visitor sees the new service without logging in', async () => { await customer.reload(); await sees(customer, service); await sees(customer, '1,200 baht'); });
});

await flow('A customer registers and books', customer, async (step) => {
  await step('An empty form is refused, with a message for each field', async () => { await open(customer, 'Create an account'); await button(customer, 'Create account').click(); await customer.locator('.field-error').nth(3).waitFor(); });
  await step('The customer registers and is logged in', async () => { await register(customer, korn); await sees(customer, 'No appointments yet'); });
  await step('Chooses the service, a day and a free time', async () => { await open(customer, 'Book'); await customer.locator('.services button', { hasText: service }).click(); first = await chooseTime(customer.locator('main'), 0); });
  await step('Books, and gets a booking number and the status Pending', async () => { await button(customer, 'Book appointment').click(); await sees(customer, /Your booking number is A-\d+/); await status(customer, 'Pending'); await sees(customer, first); });
});

await flow('The staff member confirms the booking', staff, async (step) => {
  await step('The new staff member logs in with the first password', async () => { await login(staff, nida); });
  await step('Finds the booking in the schedule', async () => { await findInSchedule(korn.full_name); });
  await step('Confirms it', async () => { await staff.locator('.ev', { hasText: korn.full_name }).click(); await button(staff, 'Confirm').click(); await status(staff, 'Confirmed'); });
  await step('The customer sees the status Confirmed', async () => { await customer.reload(); await status(customer, 'Confirmed'); });
});

await flow('The customer moves the appointment', customer, async (step) => {
  await step('Opens the window with free times. The old time is still offered', async () => { await button(customer, 'Move').click(); await customer.locator('dialog .times button', { hasText: first }).waitFor(); });
  await step('Chooses a later time', async () => { const time = customer.locator('dialog .times button').nth(8); second = await time.innerText(); await time.click(); await button(customer, 'Move appointment').click(); await sees(customer, /was moved to/); });
  await step('The appointment is Pending again, at the new time', async () => { await status(customer, 'Pending'); await sees(customer, new RegExp(`^${second} to`)); });
  await step('The staff member sees the new time', async () => { await staff.reload(); await findInSchedule(korn.full_name); await staff.locator('.ev', { hasText: second }).waitFor(); });
});

await flow('The customer cancels, and the time is free again', customer, async (step) => {
  await step('The time is not offered while it is booked', async () => { await offered(false); });
  await step('The customer cancels with a reason', async () => { await open(customer, 'My appointments'); await button(customer, 'Cancel appointment').click(); await customer.locator('dialog textarea').fill('I am ill'); await customer.locator('dialog').getByRole('button', { name: 'Cancel appointment' }).click(); await status(customer, 'Cancelled'); });
  await step('The same time is offered again', async () => { await offered(true); });
  await step('The administrator finds the reason in the history', async () => { await open(boss, 'Appointments'); await boss.getByLabel('Search').fill(korn.full_name); await boss.locator('table').getByRole('button', { name: korn.full_name }).click(); await boss.locator('summary', { hasText: 'History' }).click(); await sees(boss, /I am ill/); });
});

await flow('A customer books by phone, and creates an account later', boss, async (step) => {
  await step('The administrator adds the caller and books', async () => {
    await boss.getByRole('link', { name: 'New appointment' }).click();
    await button(boss, 'New customer').click();
    await fill(boss, { full_name: suda.full_name, phone: suda.phone });
    await button(boss, 'Add customer').click();
    await boss.locator('.services button', { hasText: service }).click();
    await chooseTime(boss.locator('main'), 2);
    await button(boss, 'Book appointment').click();
    await sees(boss, `was made for ${suda.full_name}`);
  });
  await step('The caller creates an account. It is still empty', async () => { await register(caller, { ...suda, full_name: `${suda.full_name} Online` }); await sees(caller, 'No appointments yet'); });
  await step('The administrator connects the two records', async () => {
    await open(boss, 'Customers');
    await boss.getByLabel('Search').fill(suda.phone);
    await boss.locator('table').getByRole('button', { name: suda.full_name, exact: true }).click();
    await boss.getByLabel('Name, phone or email of the account').fill(suda.email);
    await boss.locator('.results button').click();
    await button(boss, 'Connect').click();
    await sees(boss, /now belong to the account/);
  });
  await step('The caller now sees the appointment online', async () => { await caller.reload(); await status(caller, 'Confirmed'); await sees(caller, service); });
});

await flow('Everybody reaches only their own pages', caller, async (step) => {
  await step('A customer who types the address of the customer list is refused', async () => { await caller.goto(`${site}/#/customers`); await sees(caller, 'Your account does not include this page.'); });
  await step('The backend refuses the customer too, without the page', async () => { const code = await caller.evaluate(() => fetch('/api/customers').then((res) => res.status)); if (code !== 403) throw new Error(`Status ${code}`); });
  await step('A staff member has no menu for customers or services', async () => { const menu = await staff.locator('nav').innerText(); if (/Customers|Services/.test(menu)) throw new Error(menu); });
  await step('After logging out, a protected page asks for a login', async () => { await button(caller, 'Log out').click(); await caller.goto(`${site}/#/my-appointments`); await caller.locator('#password').waitFor(); });
  await step('A wrong password is refused', async () => { await fill(caller, { email: suda.email, password: 'a wrong password' }); await caller.locator('form').getByRole('button', { name: 'Log in' }).click(); await sees(caller, 'The email or password is wrong'); });
});

await flow('The service is hidden and the staff member leaves', boss, async (step) => {
  await step('The administrator hides the service, and visitors no longer see it', async () => {
    await open(boss, 'Services');
    await boss.locator('table').getByRole('button', { name: service }).click();
    await boss.getByLabel('Customers can book this service').uncheck();
    await button(boss, 'Save changes').click();
    await boss.locator('tr', { hasText: service }).getByText('Hidden').waitFor();
    await open(customer, 'Services');
    await customer.reload();
    await customer.locator('.menu li').first().waitFor();
    if (await customer.getByText(service).count()) throw new Error('The service is still visible');
  });
  await step('The staff member cannot be made not active while appointments are coming', async () => { await leave(); await sees(boss, 'This person has upcoming appointments'); });
  await step('After the appointment is deleted, it works', async () => {
    await open(boss, 'Appointments');
    await boss.getByLabel('Search').fill(suda.full_name);
    await boss.locator('table').getByRole('button', { name: suda.full_name }).click();
    await boss.locator('.detail').getByRole('button', { name: 'Delete' }).click();
    await boss.locator('dialog').getByRole('button', { name: 'Delete' }).click();
    await sees(boss, 'was deleted.');
    await leave();
    await boss.locator('tr', { hasText: nida.full_name }).getByText('Not active').waitFor();
  });
  await step('The login of the staff member ends at once', async () => { await button(staff, 'Today').click(); await staff.locator('#password').waitFor(); });
});

await flow('Half-typed dates and long searches do not break a page', boss, async (step) => {
  // A browser reports every key in a date field, so a year is 0002 or 202712 for a moment
  const typeDate = (field, text) => field.evaluate((input, value) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, text);
  await step('Schedule: the date field stays and a complete date works', async () => {
    await open(boss, 'Schedule');
    for (const text of ['0002-01-01', '202712-01-01', bookedDay]) await typeDate(boss.getByLabel('Date'), text);
    await sees(boss, String(Number(bookedDay.slice(8))));
    if (await boss.getByLabel('Date').inputValue() !== bookedDay) throw new Error('The date was not used');
  });
  await step('Dashboard: the page stays', async () => { await open(boss, 'Dashboard'); for (const text of ['0002-01-01', '202712-01-01']) await typeDate(boss.getByLabel('To', { exact: true }), text); await sees(boss, /appointments? today/); });
  await step('Customers: a very long search keeps the search field', async () => { await open(boss, 'Customers'); await boss.getByLabel('Search').fill('x'.repeat(150)); await sees(boss, 'No customer matches the search.'); await boss.getByLabel('Search').waitFor(); });
});

async function findInSchedule(name) { await staff.getByLabel('Date').fill(bookedDay); await staff.locator('.ev', { hasText: name }).waitFor(); }
async function offered(expected) {
  await open(customer, 'Book');
  await customer.locator('.services button', { hasText: service }).click();
  await customer.getByRole('button', { name: 'Later' }).click();
  await customer.locator('.days button').nth(2).click();
  await customer.locator('.times button').first().waitFor();
  const times = await customer.locator('.times button').allInnerTexts();
  if (times.includes(second) !== expected) throw new Error(`${second} is ${expected ? 'missing' : 'still offered'}`);
}
async function leave() {
  await open(boss, 'Staff');
  await boss.locator('table').getByRole('button', { name: nida.full_name }).click();
  await boss.getByLabel('Active: can log in').uncheck();
  await button(boss, 'Save changes').click();
}

/* ---------- Deleting the test data ---------- */

const left = await boss.evaluate(async (word) => {
  const get = async (address) => (await fetch(`/api${address}`)).json();
  const remove = (address) => fetch(`/api${address}`, { method: 'DELETE' });
  const search = encodeURIComponent(word);
  for (const a of (await get(`/appointments?search=${search}&size=100`)).appointments ?? []) await remove(`/appointments/${a.appointment_id}`);
  for (const c of (await get(`/customers?search=${search}&size=100`)).customers ?? []) await remove(`/customers/${c.customer_id}`);
  for (const s of await get(`/services?search=${search}`)) await remove(`/services/${s.service_id}`);
  for (const s of await get(`/staff?search=${search}`)) await remove(`/staff/${s.staff_id}`);
  for (const c of await get('/categories')) if (c.category_name.includes(word)) await remove(`/categories/${c.category_id}`);
  return (await get(`/customers?search=${search}`)).total + (await get(`/services?search=${search}`)).length + (await get(`/staff?search=${search}`)).length;
}, mark).catch((error) => error.message);
await browser.close();

console.log(left === 0 ? '\nThe test data was deleted.' : `\nFAIL: some test data is left (${left}). Its names contain ${mark}.`);
if (problems.length) console.log(`FAIL: errors inside the pages: ${[...new Set(problems)].join('; ')}`);
console.log(`${flows - failed.length} of ${flows} workflows passed.${failed.length ? ` Failed: ${failed.join(', ')}` : ''}`);
process.exitCode = failed.length || problems.length || left !== 0 ? 1 : 0;
