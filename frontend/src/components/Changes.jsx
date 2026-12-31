// The buttons that change an appointment, with their windows.
// The backend says which buttons are allowed now (`actions`), and checks the rules again.
import { useState } from 'react';
import { api } from '../api.js';
import { addDays, shortDate, today } from '../dates.js';
import { Dialog, ErrorMessage } from './Shared.jsx';
import TimePicker from './TimePicker.jsx';

const TEXT = { confirmed: 'Confirm', completed: 'Mark as completed', no_show: 'Mark as no-show', move: 'Move', cancelled: 'Cancel appointment' };
const DONE = { confirmed: 'confirmed', completed: 'marked as completed', no_show: 'marked as a no-show', cancelled: 'cancelled' };

export default function Changes({ appointment: a, admin, onChanged }) {
  const [open, setOpen] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function run(work, message) {
    setBusy(true);
    setError(null);
    try {
      await work();
      setOpen('');
      onChanged(message);
    } catch (problem) {
      setError(problem);
    }
    setBusy(false);
  }
  const change = (status, reason) => run(() => api.put(`/appointments/${a.appointment_id}/status`, { status, reason }), `Booking ${a.booking_number} was ${DONE[status]}.`);
  const start = (action) => { setError(null); if (['move', 'cancelled'].includes(action)) setOpen(action); else change(action); };

  if (!a.actions.length && !admin) return null;
  return (
    <>
      {!open && <ErrorMessage error={error} />}
      <div className="row changes">
        {a.actions.map((action, i) => <button type="button" key={action} className={`btn${i === 0 && !['move', 'cancelled'].includes(action) ? ' main' : ''}`} disabled={busy} onClick={() => start(action)}>{TEXT[action]}</button>)}
        {admin && <button type="button" className="btn" disabled={busy} onClick={() => setOpen('delete')}>Delete</button>}
      </div>
      {open === 'cancelled' && (
        <Confirm title="Cancel this appointment?" yes="Cancel appointment" no="Keep appointment" askReason busy={busy} error={error} onClose={() => setOpen('')} onYes={(reason) => change('cancelled', reason)}>
          {a.service_name}, {shortDate(a.date)}, {a.start}. The time becomes free for other customers.
        </Confirm>
      )}
      {open === 'delete' && (
        <Confirm title="Delete this appointment?" yes="Delete" no="Keep appointment" busy={busy} error={error} onClose={() => setOpen('')} onYes={() => run(() => api.remove(`/appointments/${a.appointment_id}`), `Booking ${a.booking_number} was deleted.`)}>
          Delete only appointments that were entered by mistake. This cannot be undone, and the appointment disappears from the reports. To keep the record, cancel it instead.
        </Confirm>
      )}
      {open === 'move' && <Move appointment={a} admin={admin} busy={busy} error={error} onClose={() => setOpen('')} onMove={(time) => run(() => api.put(`/appointments/${a.appointment_id}/time`, time), `Booking ${a.booking_number} was moved to ${shortDate(time.date)}, ${time.start}.`)} />}
    </>
  );
}

export function Confirm({ title, yes, no = 'Cancel', askReason, busy, error, onClose, onYes, children }) {
  const [reason, setReason] = useState('');
  return (
    <Dialog title={title} onClose={onClose}>
      <p>{children}</p>
      {askReason && <label>Reason (optional)<textarea rows="2" maxLength="300" value={reason} onChange={(e) => setReason(e.target.value)} /></label>}
      <ErrorMessage error={error} />
      <div className="row"><button type="button" className="btn main" disabled={busy} onClick={() => onYes(reason)}>{yes}</button><button type="button" className="btn" onClick={onClose}>{no}</button></div>
    </Dialog>
  );
}

function Move({ appointment: a, admin, busy, error, onClose, onMove }) {
  const [time, setTime] = useState({ date: a.date < today() ? today() : a.date, staff_id: String(a.staff_id), start: '' });
  return (
    <Dialog title={`Move ${a.service_name}`} onClose={onClose} wide>
      <p className="gap">Now: {shortDate(a.date)}, {a.start} with {a.staff_name}.{!admin && ' The salon confirms the new time.'}</p>
      <TimePicker appointmentId={a.appointment_id} length={a.length_minutes} value={time} onChange={setTime} lastDay={addDays(today(), admin ? 365 : 60)} />
      <ErrorMessage error={error} />
      <div className="row"><button type="button" className="btn main" disabled={busy || !time.start} onClick={() => onMove({ ...time, staff_id: time.staff_id || null })}>Move appointment</button><button type="button" className="btn" onClick={onClose}>Keep the old time</button></div>
    </Dialog>
  );
}
