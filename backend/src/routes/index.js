// All addresses under /api, and which roles may use them.
import { Router } from 'express';
import { query } from '../config/database.js';
import * as appointments from '../controllers/appointments.controller.js';
import * as auth from '../controllers/auth.controller.js';
import { records } from '../controllers/records.controller.js';
import { ADMIN, allow, CUSTOMER, STAFF } from '../middleware/allow.js';
import { HttpError } from '../middleware/httpError.js';
import { limitHashing } from '../middleware/limitHashing.js';
import { requireLogin } from '../middleware/requireLogin.js';
import { readSessionCookie } from '../middleware/sessionCookie.js';
import * as rules from '../middleware/validate.js';
import { readOptions, readPeriod } from '../rules/options.js';
import { findUserBySession } from '../services/auth.service.js';
import * as customers from '../services/customers.service.js';
import * as reports from '../services/reports.service.js';
import * as scheduling from '../services/scheduling.service.js';
import * as services from '../services/services.service.js';
import * as staff from '../services/staff.service.js';

const { validateBody, validateId } = rules;
const router = Router();
const limit = limitHashing();

// Adds the five addresses of one kind of record. Only administrators can change them.
function crud(path, list, handlers, createRules, updateRules = createRules) {
  if (list) router.get(path, allow(ADMIN), list);
  router.get(`${path}/:id`, allow(ADMIN), validateId, handlers.get);
  router.post(path, allow(ADMIN), validateBody(createRules), handlers.create);
  router.put(`${path}/:id`, allow(ADMIN), validateId, validateBody(updateRules), handlers.update);
  router.delete(`${path}/:id`, allow(ADMIN), validateId, handlers.remove);
}

/* ---------- Open to everyone ---------- */

router.get('/health', async (req, res) => {
  await query('SELECT 1');
  res.json({ backend: 'ok', database: 'ok' });
});
router.post('/auth/register', limit, validateBody(rules.registerRules), auth.register);
router.post('/auth/login', limit, validateBody(rules.loginRules), auth.login);
router.post('/auth/logout', auth.logout);
router.get('/me', auth.me);

// Visitors see the active services. Administrators also see the hidden ones.
router.get('/services', async (req, res) => {
  const token = readSessionCookie(req);
  const user = token && (await findUserBySession(token));
  res.json(await services.findAll({ ...readOptions(req.query, 'search', 'category_id'), all: user?.role === ADMIN }));
});

/* ---------- Everything below needs a login ---------- */

router.use(requireLogin);
router.put('/me', validateBody(rules.profileRules), auth.updateMe);
router.put('/me/password', limit, validateBody(rules.newPasswordRules), auth.changePassword);

// Appointments: the services check that customers and staff members reach only their own
router.get('/free-times', allow(CUSTOMER, ADMIN), appointments.freeTimes);
router.get('/schedule', allow(STAFF, ADMIN), appointments.schedule);
router.get('/appointments', appointments.list);
router.post('/appointments', allow(CUSTOMER, ADMIN), validateBody(rules.bookingRules), appointments.book);
router.get('/appointments/:id', validateId, appointments.get);
router.put('/appointments/:id/time', allow(CUSTOMER, ADMIN), validateId, validateBody(rules.moveRules), appointments.move);
router.put('/appointments/:id/status', validateId, validateBody(rules.statusRules), appointments.changeStatus);
router.delete('/appointments/:id', allow(ADMIN), validateId, appointments.remove);

// Working hours and time off
const ownOrAdmin = (req, res, next) => {
  if (req.user.role !== ADMIN && req.user.staff_id !== Number(req.params.id)) throw new HttpError(403, 'You can only see your own working hours');
  next();
};
router.get('/staff/:id/working-hours', allow(STAFF, ADMIN), validateId, ownOrAdmin, async (req, res) => res.json(await scheduling.findHours(req.params.id)));
router.put('/staff/:id/working-hours', allow(ADMIN), validateId, validateBody(rules.hoursRules), async (req, res) => res.json(await scheduling.saveHours(req.params.id, req.body.hours)));
router.get('/staff/:id/time-off', allow(STAFF, ADMIN), validateId, ownOrAdmin, async (req, res) => res.json(await scheduling.findTimeOff(req.params.id)));
router.post('/staff/:id/time-off', allow(ADMIN), validateId, validateBody(rules.timeOffRules), async (req, res) => res.status(201).json(await scheduling.addTimeOff(req.params.id, req.body)));
router.delete('/staff/:id/time-off/:timeOffId', allow(ADMIN), validateId, async (req, res) => {
  if (!/^[0-9]{1,9}$/.test(req.params.timeOffId) || !(await scheduling.removeTimeOff(req.params.id, req.params.timeOffId))) throw new HttpError(404, 'This time off does not exist');
  res.status(204).end();
});

// Records that administrators manage
crud('/customers', async (req, res) => res.json(await customers.findAll(readOptions(req.query, 'search', 'page', 'size'))), records('customer', customers), rules.customerRules, rules.customerUpdateRules);
router.post('/customers/:id/connect', allow(ADMIN), validateId, validateBody(rules.connectRules), async (req, res) => res.json(await customers.connect(Number(req.params.id), req.body.customer_id)));
crud('/staff', async (req, res) => res.json(await staff.findAll(readOptions(req.query, 'search').search)), records('staff member', staff), rules.staffRules, rules.staffUpdateRules);
crud('/categories', async (req, res) => res.json(await services.findCategories()), records('category', {
  findById: services.findCategory, create: services.createCategory, update: services.updateCategory, remove: services.removeCategory,
}), rules.categoryRules);
crud('/services', null /* the list is open, see above */, records('service', services), rules.serviceRules);

// Reports
router.get('/reports/dashboard', allow(STAFF, ADMIN), async (req, res) => res.json(await reports.dashboard(req.user, readPeriod(req.query, 366))));
router.get('/reports/appointments.csv', allow(ADMIN), async (req, res) => {
  const period = readPeriod(req.query, 366);
  const text = await reports.appointmentsCsv(req.user, period);
  res.set('Content-Type', 'text/csv; charset=utf-8').set('Content-Disposition', `attachment; filename="appointments-${period.from}-to-${period.to}.csv"`).send(text);
});

export default router;
