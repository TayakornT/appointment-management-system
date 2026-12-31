// A customer's own appointments.
import { useCallback, useState } from 'react';
import { api } from '../api.js';
import { baht, dayName, dayNumber, monthYear, shortDate } from '../dates.js';
import { useLoad } from '../hooks/useLoad.js';
import Changes from './Changes.jsx';
import { ErrorMessage, Loading, Pager, Status } from './Shared.jsx';

export default function MyAppointments({ onNotice }) {
  const [page, setPage] = useState(1);
  const coming = useLoad(useCallback((signal) => api.get('/appointments', { when: 'coming', order: 'time', size: 100 }, signal), []));
  const past = useLoad(useCallback((signal) => api.get('/appointments', { when: 'past', order: 'latest', page }, signal), [page]));
  const changed = (message) => { onNotice(message); coming.reload(); past.reload(); };

  if (coming.error) return <ErrorMessage error={coming.error} onRetry={coming.reload} />;
  if (!coming.data || !past.data) return past.error ? <ErrorMessage error={past.error} onRetry={past.reload} /> : <Loading />;
  return (
    <>
      <section className="step">
        <h2>Coming up</h2>
        {!coming.data.total && <p>No appointments yet. <a href="#/book">Book your first one</a>.</p>}
        {coming.data.appointments.map((a) => (
          <article className="appt" key={a.appointment_id}>
            <div className="date">{dayName(a.date)}<b>{dayNumber(a.date)}</b>{monthYear(a.date)}</div>
            <div>
              <h3>{a.service_name} with {a.staff_name}</h3>
              <p className="sub">{a.start} to {a.end}, {baht(a.price)}. Booking {a.booking_number}</p>
              {a.actions.length ? <Changes appointment={a} onChanged={changed} /> : <p className="note">Changes are possible until 24 hours before the start. To change this one, please call the salon.</p>}
            </div>
            <Status value={a.status} />
          </article>
        ))}
      </section>
      <section>
        <h2>Past appointments</h2>
        {!past.data.total ? <p>Finished and cancelled appointments appear here.</p> : (
          <table className="cards">
            <thead><tr><th>Date</th><th>Service</th><th>With</th><th className="n">Price</th><th>Status</th></tr></thead>
            <tbody>{past.data.appointments.map((a) => <tr key={a.appointment_id}><td>{shortDate(a.date)}, {a.start}</td><td>{a.service_name}</td><td className="hide">{a.staff_name}</td><td className="n hide">{baht(a.price)}</td><td className="end"><Status value={a.status} /></td></tr>)}</tbody>
          </table>
        )}
        <Pager {...past.data} onPage={setPage} />
      </section>
    </>
  );
}
