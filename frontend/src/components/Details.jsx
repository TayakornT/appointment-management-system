// One appointment with its history and buttons, for staff members and administrators.
import { useCallback, useEffect, useRef } from 'react';
import { api } from '../api.js';
import { baht, dayMonth, shortDate, STATUS } from '../dates.js';
import { useLoad } from '../hooks/useLoad.js';
import Changes from './Changes.jsx';
import { ErrorMessage, Loading, Status } from './Shared.jsx';

export default function Details({ id, admin, onChanged, onClose }) {
  const { data: a, error, reload } = useLoad(useCallback((signal) => api.get(`/appointments/${id}`, {}, signal), [id]));
  // On a phone, the details are below the list
  const box = useRef(null);
  useEffect(() => { if (a) box.current?.scrollIntoView({ block: 'nearest' }); }, [Boolean(a)]);
  if (error) return <aside className="detail"><ErrorMessage error={error} onRetry={reload} /></aside>;
  if (!a) return <aside className="detail"><Loading /></aside>;
  return (
    <aside className="detail" aria-label="Appointment" ref={box}>
      <h2>{a.customer_name}</h2>
      <Status value={a.status} />
      <dl>
        <dt>Service</dt><dd>{a.service_name}</dd>
        <dt>Time</dt><dd>{shortDate(a.date)}<br />{a.start} to {a.end}</dd>
        {admin && <><dt>Staff</dt><dd>{a.staff_name}</dd></>}
        <dt>Phone</dt><dd><a href={`tel:${a.customer_phone.replace(/[^+\d]/g, '')}`}>{a.customer_phone}</a></dd>
        <dt>Price</dt><dd>{baht(a.price)}</dd>
        <dt>Booking</dt><dd>{a.booking_number}</dd>
      </dl>
      <Changes appointment={a} admin={admin} onChanged={(message) => { reload(); onChanged(message); }} />
      <details><summary>History</summary>
        <ul>{a.history.map((h, i) => <li key={i}>{dayMonth(h.changed_at.slice(0, 10))}, {h.changed_at.slice(11)}: {STATUS[h.new_status]}{h.changed_by && ` by ${h.changed_by}`}{h.reason && `. ${h.reason}`}</li>)}</ul>
      </details>
      <button type="button" className="btn" onClick={onClose}>Close</button>
    </aside>
  );
}
