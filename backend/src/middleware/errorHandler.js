// Turns every error into a JSON response. Technical details go to the terminal only.
import { HttpError } from './httpError.js';

// Unique rules in the database, and the form field that each one belongs to
const UNIQUE = {
  uq_users_email: ['email', 'An account with this email already exists'],
  uq_categories_name: ['category_name', 'This category already exists'],
  uq_services_name: ['service_name', 'A service with this name already exists'],
};

// Foreign keys, and the field that refers to a missing record
const FOREIGN = {
  services_category_id_fkey: ['category_id', 'This category does not exist'],
  staff_services_staff_id_fkey: ['staff_ids', 'One of these staff members does not exist'],
  staff_services_service_id_fkey: ['service_ids', 'One of these services does not exist'],
};

const OFFLINE = ['ECONNREFUSED', 'ECONNRESET', 'ENOTFOUND', 'ETIMEDOUT', '57P01', '57P03', '28P01'];

function translate(error, req) {
  if (error instanceof HttpError) return error;
  if (error.type === 'entity.parse.failed') return new HttpError(400, 'The request is not valid JSON');
  if (error.type === 'entity.too.large') return new HttpError(413, 'The request is too large');

  // Two bookings at the same moment: the database accepts only the first one (FR-17)
  if (error.constraint === 'no_double_booking') return new HttpError(409, 'Somebody else just took this time. Choose another time.');
  if (error.code === '23505' && UNIQUE[error.constraint]) {
    const [field, message] = UNIQUE[error.constraint];
    return new HttpError(409, message, { [field]: message });
  }
  if (error.code === '23503' || error.code === '23001') {
    if (req.method === 'DELETE') return new HttpError(409, 'Other records still use this one, so it cannot be deleted.');
    const [field, message] = FOREIGN[error.constraint] ?? [];
    if (field) return new HttpError(400, message, { [field]: message });
  }
  // Two changes that wait for each other: PostgreSQL stops one of them, and nothing of it is saved
  if (['40P01', '40001'].includes(error.code)) return new HttpError(409, 'Somebody else changed this at the same moment. Try again.');
  if (OFFLINE.includes(error.code) || /connection t(imeout|erminated)|timeout exceeded/i.test(error.message)) {
    return new HttpError(503, 'The database is not available. Check that PostgreSQL is running.');
  }
  // Errors raised by Express itself, such as a badly formed address
  if (error.status >= 400 && error.status < 500) return new HttpError(error.status, 'The request is not valid');
  return new HttpError(500, 'Something went wrong on the server');
}

export function notFound(req, res, next) {
  next(new HttpError(404, `There is nothing at ${req.method} ${req.originalUrl.split('?')[0]}`));
}

// Express recognizes an error handler by its four parameters
export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  const safe = translate(error, req);
  if (safe.status >= 500) console.error(error);
  res.status(safe.status).json({ error: safe.message, fields: safe.fields });
}
