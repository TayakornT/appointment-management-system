// Database configuration: one pool of PostgreSQL connections, shared by all services.
import pg from 'pg';
import { env } from './env.js';

// Keep DATE columns as "YYYY-MM-DD" text, so that time zones cannot change the day
pg.types.setTypeParser(pg.types.builtins.DATE, (value) => value);

export const pool = new pg.Pool({ ...env.db, max: 10, connectionTimeoutMillis: 15000 });

// Without this, losing an idle connection would stop the whole backend
pool.on('error', (error) => console.error('Lost a database connection:', error.message));

// $1, $2... are placeholders. The values travel separately from the SQL, which prevents SQL injection.
export async function query(sql, values = []) {
  const result = await pool.query(sql, values);
  return result.rows;
}

// Runs several changes that must all succeed. An error undoes all of them.
export async function transaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(async (sql, values = []) => (await client.query(sql, values)).rows);
    await client.query('COMMIT');
    client.release();
    return result;
  } catch (error) {
    const broken = await client.query('ROLLBACK').then(() => undefined, (problem) => problem);
    client.release(broken); // a broken connection is closed, not reused
    throw error;
  }
}

// Search text for ILIKE, with % and _ treated as ordinary characters
export const contains = (text) => `%${text.replace(/[\\%_]/g, '\\$&')}%`;
