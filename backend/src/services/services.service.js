// The services of the salon and their categories.
import { contains, query, transaction } from '../config/database.js';

const SELECT = `
  SELECT s.service_id, s.service_name, s.description, s.length_minutes, s.price::float8 AS price, s.is_active, s.category_id, c.category_name,
         COALESCE((SELECT json_agg(json_build_object('staff_id', t.staff_id, 'full_name', t.full_name) ORDER BY t.full_name)
                   FROM staff_services x JOIN staff t ON t.staff_id = x.staff_id WHERE x.service_id = s.service_id AND t.is_active), '[]') AS staff,
         EXISTS (SELECT 1 FROM appointments a WHERE a.service_id = s.service_id) AS in_use
  FROM services s
  JOIN service_categories c ON c.category_id = s.category_id`;

// `all` includes the hidden services, for administrators
export function findAll({ search, category_id, all }) {
  return query(
    `${SELECT} WHERE s.service_name ILIKE $1 AND ($2::int IS NULL OR s.category_id = $2) AND ($3 OR s.is_active)
     ORDER BY c.category_name, s.service_name`,
    [contains(search), category_id, all],
  );
}

export async function findById(id) {
  const [service] = await query(`${SELECT} WHERE s.service_id = $1`, [id]);
  return service;
}

// Inactive staff members are not in the form, so their services are kept as they are
async function saveStaff(run, serviceId, staffIds) {
  await run('DELETE FROM staff_services x USING staff t WHERE t.staff_id = x.staff_id AND t.is_active AND x.service_id = $1', [serviceId]);
  await run('INSERT INTO staff_services (staff_id, service_id) SELECT unnest($2::int[]), $1 ON CONFLICT DO NOTHING', [serviceId, staffIds ?? []]);
}

export async function create(s) {
  const id = await transaction(async (run) => {
    const [row] = await run(
      `INSERT INTO services (category_id, service_name, description, length_minutes, price, is_active) VALUES ($1, $2, $3, $4, $5, $6) RETURNING service_id`,
      [s.category_id, s.service_name, s.description, s.length_minutes, s.price, s.is_active],
    );
    await saveStaff(run, row.service_id, s.staff_ids);
    return row.service_id;
  });
  return findById(id);
}

export async function update(id, s) {
  await transaction(async (run) => {
    const [row] = await run(
      `UPDATE services SET category_id = $1, service_name = $2, description = $3, length_minutes = $4, price = $5, is_active = $6 WHERE service_id = $7 RETURNING service_id`,
      [s.category_id, s.service_name, s.description, s.length_minutes, s.price, s.is_active, id],
    );
    if (row) await saveStaff(run, id, s.staff_ids);
  });
  return findById(id);
}

export async function remove(id) {
  const [row] = await query('DELETE FROM services WHERE service_id = $1 RETURNING service_id', [id]);
  return row;
}

/* ---------- Categories ---------- */

const CATEGORY = 'SELECT c.category_id, c.category_name, (SELECT COUNT(*)::int FROM services s WHERE s.category_id = c.category_id) AS service_count FROM service_categories c';

export const findCategories = () => query(`${CATEGORY} ORDER BY c.category_name`);

export async function findCategory(id) {
  const [category] = await query(`${CATEGORY} WHERE c.category_id = $1`, [id]);
  return category;
}

export async function createCategory({ category_name }) {
  const [row] = await query('INSERT INTO service_categories (category_name) VALUES ($1) RETURNING category_id', [category_name]);
  return findCategory(row.category_id);
}

export async function updateCategory(id, { category_name }) {
  await query('UPDATE service_categories SET category_name = $1 WHERE category_id = $2', [category_name, id]);
  return findCategory(id);
}

export async function removeCategory(id) {
  const [row] = await query('DELETE FROM service_categories WHERE category_id = $1 RETURNING category_id', [id]);
  return row;
}
