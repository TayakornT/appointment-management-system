// Numbers and charts for a period. Staff members get only their own numbers from the backend.
import { useCallback, useState } from 'react';
import { api, withOptions } from '../api.js';
import { addDays, dayMonth, shortDate, today } from '../dates.js';
import { useLoad } from '../hooks/useLoad.js';
import { DateInput, ErrorMessage, Loading } from './Shared.jsx';

const PARTS = [['completed', 'Completed'], ['confirmed', 'Confirmed'], ['pending', 'Pending'], ['cancelled', 'Cancelled'], ['no_show', 'No-show']];

function periods() {
  const now = today();
  const month = `${now.slice(0, 7)}-01`;
  const before = addDays(month, -1);
  return { 'Last 30 days': [addDays(now, -29), now], 'Next 14 days': [now, addDays(now, 13)], 'This month': [month, addDays(`${addDays(month, 31).slice(0, 7)}-01`, -1)], 'Last month': [`${before.slice(0, 7)}-01`, before] };
}

export default function Dashboard({ admin }) {
  const [period, setPeriod] = useState(periods()['Last 30 days']);
  const [from, to] = period;
  const { data, error, reload } = useLoad(useCallback((signal) => api.get('/reports/dashboard', { from, to }, signal), [from, to]));
  const chosen = Object.entries(periods()).find(([, [a, b]]) => a === from && b === to)?.[0] ?? '';
  return (
    <>
      {data && (
        <div className="todaybar">
          <div><b>{data.today} {data.today === 1 ? 'appointment' : 'appointments'} today</b>{shortDate(today())}</div>
          <div><b>{data.waiting} waiting for an answer</b>{data.waiting ? 'Confirm or cancel them before they start' : 'Every booking is answered'}</div>
          <a className="btn" href={admin ? '#/appointments/pending' : '#/schedule'}>{admin ? 'Answer bookings' : 'See my schedule'}</a>
        </div>
      )}
      <div className="top">
        <div><h2 className="period">{shortDate(from)} to {shortDate(to)}</h2>{data && <p className="sub">{data.total} appointments</p>}</div>
        <div className="row end">
          <label>Period<select value={chosen} onChange={(e) => setPeriod(periods()[e.target.value])}>{!chosen && <option value="">Own period</option>}{Object.keys(periods()).map((name) => <option key={name}>{name}</option>)}</select></label>
          <label>From<DateInput value={from} onChange={(day) => setPeriod([day, to < day ? day : to])} /></label>
          <label>To<DateInput value={to} onChange={(day) => setPeriod([from > day ? day : from, day])} /></label>
          {admin && <a className="btn" href={withOptions('/api/reports/appointments.csv', { from, to })} download>Download CSV</a>}
        </div>
      </div>
      {error ? <ErrorMessage error={error} onRetry={reload} /> : !data ? <Loading /> : data.total ? <Charts data={data} admin={admin} /> : <p>No appointments in this period. Choose another one.</p>}
    </>
  );
}

function Charts({ data, admin }) {
  const parts = PARTS.map(([key, name]) => ({ key, name, count: data.by_status[key] })).filter((p) => p.count);
  return (
    <>
      <div className="figs">
        <section><h3>Value of completed appointments</h3><p className="big">{Math.round(data.completed_value).toLocaleString('en-US')}</p><p className="sub">baht</p></section>
        <section>
          <h3>Appointments by status</h3>
          <div className="seg" aria-hidden="true">{parts.map((p) => <i key={p.key} className={`s-${p.key}`} style={{ flex: p.count }} title={`${p.name}: ${p.count}`} />)}</div>
          <ul className="legend">{parts.map((p) => <li key={p.key}><i className={`s-${p.key}`} aria-hidden="true" />{p.name}: {p.count}</li>)}</ul>
        </section>
      </div>
      <Days days={data.by_day} />
      <div className="pair">
        <Bars title="By service" rows={data.by_service} />
        {admin && <Bars title="By staff member" rows={data.by_staff} />}
      </div>
    </>
  );
}

// One column for each day, or for each week when the period is long
function Days({ days }) {
  const weekly = days.length > 45;
  const columns = weekly
    ? Array.from({ length: Math.ceil(days.length / 7) }, (_, i) => days.slice(i * 7, i * 7 + 7)).map((w) => ({ date: w[0].date, name: `${shortDate(w[0].date)} to ${shortDate(w.at(-1).date)}`, count: w.reduce((n, d) => n + d.count, 0) }))
    : days.map((d) => ({ ...d, name: shortDate(d.date) }));
  const most = Math.max(...columns.map((c) => c.count), 1);
  const step = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find((s) => s * 4 >= most) ?? most;
  const top = Math.ceil(most / step) * step;
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);
  const every = Math.ceil(columns.length / 7);
  return (
    <section>
      <h3>Appointments per {weekly ? 'week' : 'day'}</h3>
      <div className="cols" role="img" aria-label={`Column chart. The most is ${most} in one ${weekly ? 'week' : 'day'}. The numbers are in the table below.`}>
        {ticks.map((t) => <u key={t} style={{ bottom: `${(t / top) * 100}%` }}><span>{t}</span></u>)}
        {columns.map((c) => <div key={c.date} data-tip={`${c.name}: ${c.count}`}><i style={{ height: `${(c.count / top) * 100}%` }} /></div>)}
      </div>
      <div className="xs" aria-hidden="true">{columns.map((c, i) => <span key={c.date}>{i % every === 0 ? dayMonth(c.date) : ''}</span>)}</div>
      <details><summary>Show as a table</summary><table className="short"><thead><tr><th>{weekly ? 'Week' : 'Day'}</th><th className="n">Appointments</th></tr></thead><tbody>{columns.map((c) => <tr key={c.date}><td>{c.name}</td><td className="n">{c.count}</td></tr>)}</tbody></table></details>
    </section>
  );
}

function Bars({ title, rows }) {
  const most = Math.max(...rows.map((r) => r.count), 1);
  return (
    <section><h3>{title}</h3>
      <dl className="hb">{rows.map((r) => <div key={r.name}><dt>{r.name}</dt><dd><i style={{ width: `${(r.count / most) * 80}%` }} />{r.count}</dd></div>)}</dl>
    </section>
  );
}
