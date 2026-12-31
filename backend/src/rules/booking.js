// Who may do what with an appointment, and when (business rules in Phase 1, section 5).
import { ADMIN, CUSTOMER, STAFF } from '../middleware/allow.js';

const HOUR = 60 * 60 * 1000;
export const BOOK_AHEAD_HOURS = 2; // BR-05
export const BOOK_AHEAD_DAYS = 60; // BR-05
export const CHANGE_HOURS = 24; // BR-06
const ADMIN_AHEAD_DAYS = 365;
export const MOST_UPCOMING = 5; // BR-11: appointments that one customer can have online at the same time

export const ACTIVE = ['pending', 'confirmed', 'completed']; // these use the time of the staff member (BR-01)
const OPEN = ['pending', 'confirmed']; // these can still change

// First and last moment when a new or moved appointment may start
export const bookingWindow = (role, now = Date.now()) => (role === CUSTOMER
  ? [now + BOOK_AHEAD_HOURS * HOUR, now + BOOK_AHEAD_DAYS * 24 * HOUR]
  : [now, now + ADMIN_AHEAD_DAYS * 24 * HOUR]);

const tooLate = 'Changes are possible until 24 hours before the start. Please call the salon.';

// Returns nothing when the change is allowed, and otherwise the reason why it is not.
// `action` is confirmed, cancelled, completed, no_show or move.
export function whyNot(action, { status, starts_at }, role, now = Date.now()) {
  const start = new Date(starts_at).getTime();
  const started = now >= start;
  const team = role === STAFF || role === ADMIN;
  if (!OPEN.includes(status)) return 'This appointment is finished and cannot be changed.';

  switch (action) {
    case 'confirmed':
      if (!team) return 'Only the salon can confirm an appointment.';
      if (status !== 'pending') return 'This appointment is already confirmed.';
      return started ? 'The start time has passed.' : undefined;
    case 'cancelled':
      // An unanswered booking can still be closed by an administrator after its start time
      if (started) return role === ADMIN && status === 'pending' ? undefined : 'The start time has passed.';
      return role === CUSTOMER && start - now < CHANGE_HOURS * HOUR ? tooLate : undefined;
    case 'completed':
    case 'no_show':
      if (!team) return 'Only the salon can do this.';
      if (status !== 'confirmed') return 'Only a confirmed appointment can be closed this way.';
      return started ? undefined : 'This is possible after the start time.';
    case 'move':
      if (role === STAFF) return 'Only the customer or an administrator can move an appointment.';
      if (started) return 'The start time has passed.';
      return role === CUSTOMER && start - now < CHANGE_HOURS * HOUR ? tooLate : undefined;
    default:
      return 'Choose a status from the list.';
  }
}

export const actionsFor = (appointment, role, now) => ['confirmed', 'completed', 'no_show', 'move', 'cancelled'].filter((action) => !whyNot(action, appointment, role, now));
