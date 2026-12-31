// Prepares a new production database: the first administrator, and sample data if it is wanted.
// Nothing happens when an administrator exists, so the settings can be deleted after the first start.
import { env } from '../config/env.js';
import { query, transaction } from '../config/database.js';
import { checkEmail } from '../rules/email.js';
import { checkPassword, hashPassword } from '../rules/password.js';
import { createSample } from './sample.js';

export async function firstStart() {
  const [{ ready }] = await query("SELECT EXISTS (SELECT 1 FROM users WHERE role = 'administrator') AS ready");
  if (!ready && env.firstAdmin.email && env.firstAdmin.password) {
    const full_name = 'Administrator';
    let email;
    try {
      email = checkEmail(env.firstAdmin.email);
      checkPassword(env.firstAdmin.password, { full_name, email });
    } catch (message) {
      throw new Error(`ADMIN_EMAIL or ADMIN_PASSWORD cannot be used. ${message}`);
    }
    const hash = await hashPassword(env.firstAdmin.password);
    await transaction(async (run) => {
      const [user] = await run("INSERT INTO users (email, password_hash, role) VALUES ($1, $2, 'administrator') RETURNING user_id", [email, hash]);
      await run('INSERT INTO staff (user_id, full_name) VALUES ($1, $2)', [user.user_id, full_name]);
    });
    console.log('The first administrator was created.');
  }
  if (env.production && !ready && !env.firstAdmin.email) console.log('There is no administrator yet. Set ADMIN_EMAIL and ADMIN_PASSWORD, and start again.');
  if (env.sampleData) {
    const created = await transaction(createSample);
    if (created) console.log(`Created made-up services, customers and ${created} appointments.`);
  }
}
