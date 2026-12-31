// Prepares the application for a demonstration on this computer:
//   1. three demo accounts, with random passwords in demo_accounts.txt
//   2. made-up services, customers and appointments, only when the database has no services yet
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool, query, transaction } from '../src/config/database.js';
import { migrate } from '../src/config/migrate.js';
import { passwordMatches } from '../src/rules/password.js';
import { addUser, createSample } from '../src/setup/sample.js';

const listFile = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../demo_accounts.txt');
const ACCOUNTS = [
  { role: 'administrator', email: 'demo.admin@example.com', full_name: 'Demo Administrator', phone: '02 555 0100' },
  { role: 'staff', email: 'demo.staff@example.com', full_name: 'Ploy', phone: '081 555 0190' },
  { role: 'customer', email: 'demo.customer@example.com', full_name: 'Mali Srisuk', phone: '081 555 0101' },
];

/* ---------- Accounts ---------- */

async function accountsWork() {
  const text = await fs.readFile(listFile, 'utf8').catch(() => '');
  for (const { email } of ACCOUNTS) {
    const password = text.match(new RegExp(`${email.replaceAll('.', '\\.')}\\s+(\\S+)`))?.[1];
    const [user] = await query('SELECT password_hash FROM users WHERE email = $1', [email]);
    if (!password || !user || !(await passwordMatches(password, user.password_hash))) return false;
  }
  return true;
}

async function createAccounts() {
  const lines = [];
  for (const account of ACCOUNTS) {
    const password = crypto.randomBytes(12).toString('base64url');
    await transaction((run) => addUser(run, account, password));
    lines.push(`${account.role.padEnd(15)}${account.email.padEnd(28)}${password}`);
  }
  const text = `Demo accounts for this computer only. Do not submit or share this file.\n\nRole           Email                       Password\n${lines.join('\n')}\n`;
  await fs.writeFile(listFile, text, { mode: 0o600 });
  await fs.chmod(listFile, 0o600);
}

await migrate();
if (!(await accountsWork())) await createAccounts();
const created = await transaction(createSample);
if (created) console.log(`Created made-up services, customers and ${created} appointments.`);
console.log('The three demo accounts are in demo_accounts.txt');
await pool.end();
