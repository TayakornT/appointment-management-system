// Creates or updates the database when the backend starts.
// This is the only code that uses the database owner's account. Everything else uses a second
// account that can read and change records, but not tables, users or server settings.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { env } from './env.js';

const folder = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../database/migrations');

// Each file in database/migrations runs once, in order, and is remembered in schema_migrations
async function runNewFiles(client) {
  await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())');
  const done = new Set((await client.query('SELECT name FROM schema_migrations')).rows.map((row) => row.name));
  const files = (await fs.readdir(folder)).filter((name) => name.endsWith('.sql') && !done.has(name)).sort();
  for (const name of files) {
    await client.query('BEGIN');
    try {
      await client.query(await fs.readFile(path.join(folder, name), 'utf8'));
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name]);
      await client.query('COMMIT');
      console.log(`Database updated: ${name}`);
    } catch (error) {
      await client.query('ROLLBACK');
      throw new Error(`${name}: ${error.message}`);
    }
  }
}

async function prepareLimitedAccount(client) {
  const name = client.escapeIdentifier(env.db.user);
  const found = await client.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [env.db.user]);
  if (!found.rowCount) await client.query(`CREATE ROLE ${name}`);
  await client.query(`ALTER ROLE ${name} LOGIN PASSWORD ${client.escapeLiteral(env.db.password)}`);
  // A new account has no special rights. Hosted databases do not allow the owner to remove them, so they are checked.
  const [rights] = (await client.query('SELECT rolsuper OR rolcreatedb OR rolcreaterole AS special FROM pg_roles WHERE rolname = $1', [env.db.user])).rows;
  if (rights.special) throw new Error(`The account ${env.db.user} has special rights. Remove them first.`);
  await client.query(`GRANT USAGE ON SCHEMA public TO ${name}`);
  await client.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ${name}`);
  await client.query(`GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO ${name}`);
  await client.query(`REVOKE ALL ON schema_migrations FROM ${name}`);
}

export async function migrate() {
  const client = new pg.Client({ ...env.ownerDb, connectionTimeoutMillis: 15000 });
  await client.connect();
  try {
    await client.query('SELECT pg_advisory_lock(4002)'); // only one backend at a time
    await runNewFiles(client);
    await prepareLimitedAccount(client);
  } finally {
    await client.end(); // also releases the lock
  }
}
