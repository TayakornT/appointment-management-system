// Books an appointment. Customers book for themselves, and administrators for any customer.
import { useCallback, useState } from 'react';
import { api } from '../api.js';
import { addDays, baht, clock, longDate, minutes, today } from '../dates.js';
import { go } from '../hooks/usePage.js';
import { useLoad } from '../hooks/useLoad.js';
import CustomerChoice from './CustomerChoice.jsx';
import { ErrorMessage, Loading } from './Shared.jsx';
import TimePicker from './TimePicker.jsx';

export default function Book({ firstService, admin, onBooked }) {
  const { data, error, loading, reload } = useLoad(useCallback((signal) => api.get('/services', {}, signal), []));
  const [serviceId, setServiceId] = useState(firstService);
  const [time, setTime] = useState({ date: today(), staff_id: '', start: '' });
  const [customer, setCustomer] = useState(null);
  const [problem, setProblem] = useState(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0); // loads the free times again after a refusal
  if (loading && !data) return <Loading />;
  if (error) return <ErrorMessage error={error} onRetry={reload} />;

  const services = data.filter((s) => s.is_active);
  const service = services.find((s) => s.service_id === serviceId);
  const person = service?.staff.find((s) => String(s.staff_id) === String(time.staff_id));

  async function book() {
    setBusy(true);
    setProblem(null);
    try {
      const made = await api.post('/appointments', { service_id: serviceId, staff_id: time.staff_id || null, date: time.date, start: time.start, customer_id: customer?.customer_id, price: service.price });
      onBooked(admin
        ? `Booking ${made.booking_number} was made for ${made.customer_name}.`
        : `Your booking number is ${made.booking_number}. ${made.staff_name} will confirm the appointment.`);
      go(admin ? '/appointments' : '/my-appointments');
    } catch (failure) {
      setProblem(failure);
      setBusy(false);
      if (failure.status === 409) { setTime({ ...time, start: '' }); setAttempt(attempt + 1); reload(); } // the price may be new too
    }
  }

  const missing = [admin && !customer && 'a customer', !service && 'a service', !time.start && 'a time'].filter(Boolean);
  const end = service && time.start && clock(minutes(time.start) + service.length_minutes);
  return (
    <div className="book">
      <div>
        {admin && <CustomerChoice customer={customer} onChoose={setCustomer} />}
        <section className="step">
          <h2>Service</h2>
          <div className="services">
            {services.map((s) => (
              <button type="button" key={s.service_id} aria-pressed={s === service} onClick={() => { setServiceId(s.service_id); setTime({ ...time, staff_id: '', start: '' }); }}>
                <b>{s.service_name}</b><small>{s.length_minutes} min, {baht(s.price)}</small>
              </button>
            ))}
          </div>
        </section>
        {service
          ? <TimePicker key={`${serviceId}-${attempt}`} serviceId={serviceId} length={service.length_minutes} value={time} onChange={setTime} lastDay={addDays(today(), admin ? 365 : 60)} />
          : <p>Choose a service to see the free times.</p>}
      </div>
      <aside className="sum">
        <h2>{admin ? 'New appointment' : 'Your appointment'}</h2>
        <dl>
          {admin && <><dt>Customer</dt><dd>{customer?.full_name ?? 'Not chosen yet'}</dd></>}
          <dt>Service</dt><dd>{service ? `${service.service_name}, ${service.length_minutes} minutes` : 'Not chosen yet'}</dd>
          <dt>With</dt><dd>{person?.full_name ?? 'Any available staff member'}</dd>
          <dt>When</dt><dd>{longDate(time.date)}<br />{end ? `${time.start} to ${end}` : 'No time chosen yet'}</dd>
          <dt>Price</dt><dd>{service ? baht(service.price) : 'Depends on the service'}</dd>
        </dl>
        <ErrorMessage error={problem} />
        <button type="button" className="btn main" disabled={busy || missing.length > 0} onClick={book}>{busy ? 'Booking...' : 'Book appointment'}</button>
        <p>{missing.length ? `Choose ${missing.join(' and ')} to continue.` : admin ? 'The appointment is confirmed at once.' : 'The salon confirms your booking. You can move or cancel it until 24 hours before the start.'}</p>
      </aside>
    </div>
  );
}
