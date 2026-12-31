// Requests about appointments, free times and the schedule.
import * as appointments from '../services/appointments.service.js';
import * as scheduling from '../services/scheduling.service.js';
import { CUSTOMER, STAFF } from '../middleware/allow.js';
import { HttpError } from '../middleware/httpError.js';
import { readOptions, readPeriod } from '../rules/options.js';

export async function list(req, res) {
  res.json(await appointments.findAll(req.user, readOptions(req.query, 'search', 'from', 'to', 'status', 'service_id', 'staff_id', 'customer_id', 'when', 'order', 'page', 'size')));
}

export async function get(req, res) {
  const appointment = await appointments.findById(req.user, req.params.id);
  // Customers see the status, but not which staff member changed it
  if (req.user.role !== CUSTOMER) appointment.history = await appointments.findHistory(req.params.id);
  res.json(appointment);
}

export async function book(req, res) {
  res.status(201).json(await appointments.book(req.user, req.body));
}

export async function move(req, res) {
  res.json(await appointments.move(req.user, Number(req.params.id), req.body));
}

export async function changeStatus(req, res) {
  res.json(await appointments.changeStatus(req.user, req.params.id, req.body));
}

export async function remove(req, res) {
  if (!(await appointments.remove(req.params.id))) throw new HttpError(404, 'This appointment does not exist');
  res.status(204).end();
}

export async function freeTimes(req, res) {
  const options = readOptions(req.query, 'service_id', 'appointment_id', 'date');
  if (!options.date) throw new HttpError(400, 'Some options need attention', { date: 'Choose a date' });
  if (!options.service_id && !options.appointment_id) throw new HttpError(400, 'Some options need attention', { service_id: 'Choose a service' });
  const staff = await appointments.freeTimesFor(req.user, options);
  res.json({ date: options.date, staff });
}

// The working hours, time off and appointments of at most 7 days
export async function schedule(req, res) {
  const { from, to } = readPeriod(req.query, 7, 7);
  const staffId = req.user.role === STAFF ? req.user.staff_id : readOptions(req.query, 'staff_id').staff_id;
  const [frame, found] = await Promise.all([
    scheduling.findScheduleFrame(from, to, staffId),
    appointments.findAll(req.user, { search: '', from, to, status: ['pending', 'confirmed', 'completed', 'no_show'], staff_id: staffId, order: 'time', page: 1, size: 1000 }),
  ]);
  res.json({ ...frame, appointments: found.appointments });
}
