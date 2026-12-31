// Checks the public site: connection, https, security settings, database and login.
// test_deployment.command starts it. The administrator's password is only kept in memory and never printed.
const site = process.env.SITE;
const { TEST_EMAIL: email, TEST_PASSWORD: password } = process.env;
const results = [];

async function check(title, expected, work) {
  let actual;
  try {
    actual = await work();
  } catch (error) {
    actual = `Stopped: ${error.cause?.code ?? error.message}`;
  }
  const passed = JSON.stringify(actual) === JSON.stringify(expected);
  results.push(passed);
  const show = (value) => (Array.isArray(value) ? value.join(', ') : String(value));
  console.log(`  ${passed ? 'PASS' : 'FAIL'}  DEP-${String(results.length).padStart(2, '0')}  ${title}\n        Expected: ${show(expected)}\n        Actual:   ${show(actual)}`);
}

let cookie = '';
const api = (method, address, body, headers = {}) => fetch(`${site}/api${address}`, {
  method, headers: { Origin: site, ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers }, body: body && JSON.stringify(body),
});
const status = async (request) => (await request).status;

console.log(`DEPLOYMENT CHECK, ${new Date().toLocaleString('en-GB')}\n${site}\n\nWaiting for the site. A free service that sleeps needs about a minute...\n`);
for (let i = 0; i < 12; i++) {
  if (await fetch(`${site}/api/health`, { signal: AbortSignal.timeout(20000) }).then((res) => res.ok, () => false)) break;
  await new Promise((ready) => { setTimeout(ready, 5000); });
}

console.log('Connection\n');
await check('The page opens with a valid https certificate', [200, 'Salon Chaba'], async () => { const res = await fetch(site); return [res.status, (await res.text()).match(/<title>(.*?)<\/title>/)?.[1]]; });
await check('An address with http leads to https', 'https:', async () => new URL((await fetch(site.replace('https:', 'http:'))).url).protocol);
await check('The backend answers and reaches the database', ['ok', 'ok'], async () => { const body = await (await api('GET', '/health')).json(); return [body.backend, body.database]; });
await check('Visitors see services from the database', 'yes', async () => ((await (await api('GET', '/services')).json()).length > 0 ? 'yes' : 'no services'));

console.log('\nSecurity\n');
await check('Security headers: only https, only own scripts, not inside other websites', ['yes', 'yes', 'DENY'], async () => {
  const { headers } = await fetch(site);
  return [headers.get('strict-transport-security') ? 'yes' : 'no', headers.get('content-security-policy')?.includes("default-src 'self'") ? 'yes' : 'no', headers.get('x-frame-options')];
});
await check('Private addresses without a login', [401, 401, 401, 401], () => Promise.all(['/customers', '/staff', '/appointments', '/reports/appointments.csv'].map((address) => status(api('GET', address)))));
await check('Files with settings and source code', [404, 404, 404, 404], () => Promise.all(['/.env', '/backend/.env', '/render.yaml', '/backend/src/server.js'].map((address) => status(fetch(site + address)))));
await check('Database address or passwords in the files of the page', 'none', async () => {
  const files = [...(await (await fetch(site)).text()).matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);
  if (!files.length) throw new Error('The page did not load');
  const text = (await Promise.all(files.map(async (file) => (await fetch(site + file)).text()))).join();
  return /postgres(ql)?:\/\/|DATABASE_URL|DB_APP_PASSWORD/.test(text) ? 'found' : 'none';
});
await check('A change that comes from another website', 403, () => status(api('POST', '/auth/login', { email: 'nobody@example.com', password: 'a wrong password' }, { Origin: 'https://other.example' })));
await check('A login with a wrong password', 401, () => status(api('POST', '/auth/login', { email: `nobody${Date.now()}@example.com`, password: 'a wrong password' })));

console.log('\nLogin and database\n');
await check('The administrator logs in, with a cookie that needs https', [200, 'administrator', 'HttpOnly', 'Secure', 'SameSite=Strict'], async () => {
  const res = await api('POST', '/auth/login', { email, password });
  const parts = (res.headers.get('set-cookie') ?? '').split('; ');
  cookie = parts[0];
  return [res.status, (await res.json()).user?.role, ...['HttpOnly', 'Secure', 'SameSite=Strict'].filter((part) => parts.includes(part))];
});
await check('A record is created, read, changed and deleted in the database', [201, 200, 'changed', 204, 404], async () => {
  const name = `Check ${Date.now()}`;
  const made = await api('POST', '/categories', { category_name: name });
  const address = `/categories/${(await made.json()).category_id}`;
  const read = await status(api('GET', address));
  await api('PUT', address, { category_name: `${name} B` });
  const changed = (await (await api('GET', address)).json()).category_name === `${name} B` ? 'changed' : 'not changed';
  return [made.status, read, changed, await status(api('DELETE', address)), await status(api('GET', address))];
});
await check('The dashboard and the CSV report work', [200, 200], () => Promise.all([status(api('GET', '/reports/dashboard')), status(api('GET', '/reports/appointments.csv'))]));
await check('After logging out, the old login is refused', [204, 401], async () => [await status(api('POST', '/auth/logout')), await status(api('GET', '/customers'))]);

const passed = results.filter(Boolean).length;
console.log(`\n${passed} of ${results.length} checks passed.`);
process.exitCode = passed === results.length ? 0 : 1;
