// Staff members and administrators, with their accounts.
import { contains, query, transaction } from '../config/database.js';
import { HttpError } from '../middleware/httpError.js';
import { hashPassword } from '../rules/password.js';

const SELECT = `
  SELECT s.staff_id, s.full_name, s.phone, s.is_active, u.email, u.role,
         COALESCE((SELECT json_agg(json_build_object('service_id', v.service_id, 'service_name', v.service_name) ORDER BY v.service_name)
                   FROM staff_services x JOIN services v ON v.service_id = x.service_id WHERE x.staff_id = s.staff_id), '[]') AS services
  FROM staff s
  JOIN users u ON u.user_id = s.user_id`;

export const findAll = (search) => query(`${SELECT} WHERE s.full_name ILIKE $1 OR u.email ILIKE $1 ORDER BY s.is_active DESC, s.full_name`, [contains(search)]);

export async function findById(id) {
  const [person] = await query(`${SELECT} WHERE s.staff_id = $1`, [id]);
  return person;
}

// Runs a change that could affect administrators. It is undone when no active administrator would be left.
function keepAnAdministrator(change) {
  return transaction(async (run) => {
    await run('SELECT pg_advisory_xact_lock(4003)'); // one such change at a time
    const result = await change(run);
    const [{ admins }] = await run("SELECT COUNT(*)::int AS admins FROM staff s JOIN users u ON u.user_id = s.user_id WHERE u.role = 'administrator' AND s.is_active");
    if (!admins) throw new HttpError(409, 'There must be at least one active administrator');
    return result;
  });
}

async function saveServices(run, staffId, serviceIds) {
  await run('DELETE FROM staff_services WHERE staff_id = $1', [staffId]);
  await run('INSERT INTO staff_services (staff_id, service_id) SELECT $1, unnest($2::int[])', [staffId, serviceIds ?? []]);
}

export async function create(p) {
  const hash = await hashPassword(p.password);
  const id = await transaction(async (run) => {
    const [user] = await run('INSERT INTO users (email, password_hash, role) VALUES ($1, $2, $3) RETURNING user_id', [p.email, hash, p.role]);
    const [row] = await run('INSERT INTO staff (user_id, full_name, phone, is_active) VALUES ($1, $2, $3, $4) RETURNING staff_id', [user.user_id, p.full_name, p.phone, p.is_active]);
    await saveServices(run, row.staff_id, p.service_ids);
    return row.staff_id;
  });
  return findById(id);
}

// The password stays the same when it is left empty. A new password ends the person's sessions.
export async function update(id, p) {
  const hash = p.password && (await hashPassword(p.password));
  await keepAnAdministrator(async (run) => {
    const [row] = await run('SELECT user_id FROM staff WHERE staff_id = $1 FOR UPDATE', [id]); // no new booking while this runs
    if (!row) return;
    if (!p.is_active) {
      const [open] = await run("SELECT 1 FROM appointments WHERE staff_id = $1 AND status IN ('pending', 'confirmed') AND ends_at > now()", [id]);
      if (open) throw new HttpError(409, 'This person has upcoming appointments. Move or cancel them first.', { is_active: 'Move or cancel the upcoming appointments first' });
    }
    await run('UPDATE staff SET full_name = $1, phone = $2, is_active = $3 WHERE staff_id = $4', [p.full_name, p.phone, p.is_active, id]);
    await run('UPDATE users SET email = $1, role = $2 WHERE user_id = $3', [p.email, p.role, row.user_id]);
    await saveServices(run, id, p.service_ids);
    if (hash) await run('UPDATE users SET password_hash = $1 WHERE user_id = $2', [hash, row.user_id]);
    if (hash) await run('DELETE FROM sessions WHERE user_id = $1', [row.user_id]);
  });
  return findById(id);
}

// The database refuses this when the person has appointments (BR-08)
export function remove(id) {
  return keepAnAdministrator(async (run) => {
    const [row] = await run('DELETE FROM staff WHERE staff_id = $1 RETURNING staff_id, user_id', [id]);
    if (row) await run('DELETE FROM users WHERE user_id = $1', [row.user_id]);
    return row;
  });
}
