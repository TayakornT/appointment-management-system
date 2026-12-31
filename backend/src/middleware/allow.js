// Lets only the listed roles through. It runs on the backend for every request, so hiding or
// showing a button in the browser makes no difference. The role is read from the database each
// time (see requireLogin), so a changed role works at once.
import { HttpError } from './httpError.js';

export const ADMIN = 'administrator';
export const STAFF = 'staff';
export const CUSTOMER = 'customer';

export const allow = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user?.role)) throw new HttpError(403, `Your role (${req.user?.role}) does not allow this`);
  next();
};
