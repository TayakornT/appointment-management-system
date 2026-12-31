// Customers, with or without an online account.
import { contains, query, transaction } from '../config/database.js';
import { HttpError } from '../middleware/httpError.js';
import { pageOf } from '../rules/pages.js';

const SELECT = `
  SELECT c.customer_id, c.full_name, c.phone, c.is_active, u.email,
         (SELECT COUNT(*)::int FROM appointments a WHERE a.customer_id = c.customer_id) AS appointment_count
  FROM customers c
  LEFT JOIN users u ON u.user_id = c.user_id`;

export async function findAll({ search, page, size }) {
  const where = 'WHERE c.full_name ILIKE $1 OR c.phone ILIKE $1 OR u.email ILIKE $1';
  const [{ total }] = await query(`SELECT COUNT(*)::int AS total FROM customers c LEFT JOIN users u ON u.user_id = c.user_id ${where}`, [contains(search)]);
  const at = pageOf(total, page, size);
  const customers = await query(`${SELECT} ${where} ORDER BY c.full_name, c.customer_id LIMIT $2 OFFSET $3`, [contains(search), size, at.skip]);
  return { customers, total, page: at.page, pages: at.pages };
}

export async function findById(id) {
  const [customer] = await query(`${SELECT} WHERE c.customer_id = $1`, [id]);
  return customer;
}

export async function create({ full_name, phone }) {
  const [{ customer_id }] = await query('INSERT INTO customers (full_name, phone) VALUES ($1, $2) RETURNING customer_id', [full_name, phone]);
  return findById(customer_id);
}

export async function update(id, { full_name, phone, is_active }) {
  await transaction(async (run) => {
    await run('SELECT 1 FROM customers WHERE customer_id = $1 FOR UPDATE', [id]); // no new booking while this runs
    if (!is_active) {
      const [open] = await run("SELECT 1 FROM appointments WHERE customer_id = $1 AND status IN ('pending', 'confirmed') AND ends_at > now()", [id]);
      if (open) throw new HttpError(409, 'This customer has upcoming appointments. Cancel them first.', { is_active: 'Cancel the upcoming appointments first' });
    }
    await run('UPDATE customers SET full_name = $1, phone = $2, is_active = $3 WHERE customer_id = $4', [full_name, phone, is_active, id]);
  });
  return findById(id);
}

// Connects a customer who booked by phone with the account that the same person made later.
// All appointments move to the record with the account, and the other record is deleted.
export async function connect(id, accountId) {
  await transaction(async (run) => {
    const rows = await run('SELECT customer_id, user_id FROM customers WHERE customer_id = ANY($1) ORDER BY customer_id FOR UPDATE', [[id, accountId]]);
    const [phone, account] = [id, accountId].map((x) => rows.find((row) => row.customer_id === x));
    if (!phone) throw new HttpError(404, 'This customer does not exist');
    if (phone.user_id) throw new HttpError(409, 'This customer already has an online account');
    if (!account?.user_id) throw new HttpError(400, 'Choose a customer with an online account', { customer_id: 'Choose a customer with an online account' });
    await run('UPDATE appointments SET customer_id = $1 WHERE customer_id = $2', [accountId, id]);
    await run('DELETE FROM customers WHERE customer_id = $1', [id]);
  });
  return findById(accountId);
}

// The database refuses this when the customer has appointments (BR-08). The account goes too.
export function remove(id) {
  return transaction(async (run) => {
    const [customer] = await run('DELETE FROM customers WHERE customer_id = $1 RETURNING customer_id, user_id', [id]);
    if (customer?.user_id) await run('DELETE FROM users WHERE user_id = $1', [customer.user_id]);
    return customer;
  });
}
