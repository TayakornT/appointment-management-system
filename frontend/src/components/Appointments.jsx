// All appointments, with search, filters and pages, for administrators.
import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { shortDate, STATUS } from '../dates.js';
import { useLoad } from '../hooks/useLoad.js';
import { useSearch } from '../hooks/useSearch.js';
import Details from './Details.jsx';
import { DateInput, ErrorMessage, Loading, Pager, Status } from './Shared.jsx';

const EMPTY = { from: '', to: '', status: '', service_id: '', staff_id: '', customer_id: '', order: 'newest' };

// Other pages link here with a filter: /appointments/pending, or /appointments/c12 for customer 12
const firstFilters = (start) => ({ ...EMPTY, ...(start === 'pending' && { status: 'pending', order: 'time' }), ...(/^c\d+$/.test(start ?? '') && { customer_id: start.slice(1), order: 'latest' }) });

export default function Appointments({ start, onNotice }) {
  const { text, setText, search } = useSearch();
  const [filters, setFilters] = useState(() => firstFilters(start));
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);
  const { data, error, loading, reload } = useLoad(useCallback((signal) => api.get('/appointments', { search, ...filters, page }, signal), [search, filters, page]));
  const lists = useLoad(useCallback((signal) => Promise.all([api.get('/services', {}, signal), api.get('/staff', {}, signal)]), []));
  const [services = [], staff = []] = lists.data ?? [];
  useEffect(() => setPage(1), [search]);
  const change = (e) => { setFilters({ ...filters, [e.target.name]: e.target.value }); setPage(1); };
  const setDay = (days) => { setFilters({ ...filters, ...days }); setPage(1); };
  const filtered = search || Object.keys(EMPTY).some((name) => name !== 'order' && filters[name]);

  return (
    <>
      <div className="filters">
        <label className="full">Search<input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Name, phone or booking number" maxLength="100" /></label>
        <label>From<DateInput optional value={filters.from} onChange={(day) => setDay({ from: day, to: filters.to && filters.to < day ? day : filters.to })} /></label>
        <label>To<DateInput optional value={filters.to} onChange={(day) => setDay({ to: day, from: day && filters.from > day ? day : filters.from })} /></label>
        <label>Status<select name="status" value={filters.status} onChange={change}><option value="">All</option><option value="pending,confirmed">Pending or confirmed</option>{Object.entries(STATUS).map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select></label>
        <label>Service<select name="service_id" value={filters.service_id} onChange={change}><option value="">All</option>{services.map((s) => <option key={s.service_id} value={s.service_id}>{s.service_name}</option>)}</select></label>
        <label>Staff<select name="staff_id" value={filters.staff_id} onChange={change}><option value="">All</option>{staff.map((s) => <option key={s.staff_id} value={s.staff_id}>{s.full_name}</option>)}</select></label>
        <label>Order<select name="order" value={filters.order} onChange={change}><option value="newest">Newest first</option><option value="time">Earliest time</option><option value="latest">Latest time</option></select></label>
      </div>
      {error && <ErrorMessage error={error} onRetry={reload} />}
      {!data && loading && <Loading />}
      {data && (
        <div className={open ? 'sched open' : 'sched'} aria-busy={loading}>
          <div>
            <div className="top small"><p><b>{data.total} {data.total === 1 ? 'appointment' : 'appointments'}</b> found{filters.customer_id && ` for ${data.appointments[0]?.customer_name ?? 'this customer'}`}</p>{filtered && <button type="button" className="btn" onClick={() => { setText(''); setFilters(EMPTY); setPage(1); }}>Clear filters</button>}</div>
            {!data.total ? <p>{filtered ? 'Change or clear the filters to see more.' : 'New bookings appear here.'}</p> : (
              <table className="cards">
                <thead><tr><th>Booking</th><th>Time</th><th>Customer</th><th>Service</th><th>Staff</th><th>Status</th></tr></thead>
                <tbody>{data.appointments.map((a) => (
                  <tr key={a.appointment_id} className={open === a.appointment_id ? 'sel' : ''}>
                    <td className="hide">{a.booking_number}</td><td>{shortDate(a.date)}, {a.start}</td>
                    <td><button type="button" className="link" onClick={() => setOpen(a.appointment_id)}>{a.customer_name}</button></td>
                    <td className="right">{a.service_name}</td><td className="hide">{a.staff_name}</td><td className="end"><Status value={a.status} /></td>
                  </tr>
                ))}</tbody>
              </table>
            )}
            <Pager {...data} onPage={setPage} />
          </div>
          {open && <Details key={open} id={open} admin onClose={() => setOpen(null)} onChanged={(message) => { onNotice(message); reload(); if (message.endsWith('deleted.')) setOpen(null); }} />}
        </div>
      )}
    </>
  );
}
