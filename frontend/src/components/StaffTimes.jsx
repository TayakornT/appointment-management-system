// Weekly working hours and time off of one staff member.
import { useCallback, useState } from 'react';
import { api } from '../api.js';
import { clock, shortDate, WEEKDAYS } from '../dates.js';
import { useLoad } from '../hooks/useLoad.js';
import { ErrorMessage, Field, Loading } from './Shared.jsx';

const QUARTERS = Array.from({ length: 96 }, (_, i) => clock(i * 15));
const TimeSelect = (props) => <select {...props}>{QUARTERS.map((t) => <option key={t}>{t}</option>)}</select>;

export default function StaffTimes({ staffId, name, onNotice }) {
  const hours = useLoad(useCallback((signal) => api.get(`/staff/${staffId}/working-hours`, {}, signal), [staffId]));
  if (hours.error) return <ErrorMessage error={hours.error} onRetry={hours.reload} />;
  if (!hours.data) return <Loading />;
  return <><Hours staffId={staffId} name={name} first={hours.data} onNotice={onNotice} /><TimeOff staffId={staffId} name={name} onNotice={onNotice} /></>;
}

function Hours({ staffId, name, first, onNotice }) {
  const [rows, setRows] = useState(first);
  const [error, setError] = useState(null);
  const [outside, setOutside] = useState([]);
  const change = (row, values) => setRows(rows.map((r) => (r === row ? { ...r, ...values } : r)));
  async function save(e) {
    e.preventDefault();
    setError(null);
    try {
      const saved = await api.put(`/staff/${staffId}/working-hours`, { hours: rows });
      setRows(saved.hours);
      setOutside(saved.outside);
      onNotice(`The working hours of ${name} were saved.`);
    } catch (problem) {
      setError(problem);
    }
  }
  return (
    <form className="form" onSubmit={save}>
      <h2>Working hours</h2>
      <div className="hours-form">
        {WEEKDAYS.map((day, i) => {
          const own = rows.filter((r) => r.weekday === i + 1);
          return (
            <div key={day}>
              <b>{day}</b>
              <div>
                {!own.length && <span className="sub">Day off</span>}
                {own.map((r, n) => (
                  <div className="row" key={n}>
                    <TimeSelect aria-label={`${day}, start`} value={r.start} onChange={(e) => change(r, { start: e.target.value })} />
                    <TimeSelect aria-label={`${day}, end`} value={r.end} onChange={(e) => change(r, { end: e.target.value })} />
                    <button type="button" className="link" onClick={() => setRows(rows.filter((x) => x !== r))} aria-label={`Remove ${day}, ${r.start} to ${r.end}`}>Remove</button>
                  </div>
                ))}
                <button type="button" className="link" onClick={() => setRows([...rows, { weekday: i + 1, start: own.at(-1)?.end ?? '10:00', end: own.length ? '20:00' : '19:00' }])} aria-label={`Add hours on ${day}`}>Add hours</button>
              </div>
            </div>
          );
        })}
      </div>
      {error && <ErrorMessage error={error.fields.hours ? { message: error.fields.hours } : error} />}
      {outside.length > 0 && <div className="message"><span>Saved, but these appointments are now outside the working hours. Move or cancel them: {outside.join('; ')}</span></div>}
      <div className="row"><button className="btn main">Save working hours</button></div>
    </form>
  );
}

function TimeOff({ staffId, name, onNotice }) {
  const { data, error, reload } = useLoad(useCallback((signal) => api.get(`/staff/${staffId}/time-off`, {}, signal), [staffId]));
  const empty = { start_date: '', start_time: '00:00', end_date: '', end_time: '23:45', reason: '' };
  const [values, setValues] = useState(empty);
  const [problem, setProblem] = useState(null);
  async function run(work, message) {
    setProblem(null);
    try {
      await work();
      setValues(empty);
      onNotice(message);
      reload();
    } catch (failure) {
      setProblem(failure);
    }
  }
  const field = (key) => ({ name: key, error: problem, value: values[key], onChange: (e) => setValues({ ...values, [key]: e.target.value }) });
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); run(() => api.post(`/staff/${staffId}/time-off`, values), `Time off for ${name} was added.`); }} noValidate>
      <h2>Time off</h2>
      <ErrorMessage error={error} onRetry={reload} />
      {data?.length ? (
        <ul className="plain">{data.map((o) => <li key={o.time_off_id}><span>{shortDate(o.start.slice(0, 10))}, {o.start.slice(11)} to {shortDate(o.end.slice(0, 10))}, {o.end.slice(11)}{o.reason && `. ${o.reason}`}</span><button type="button" className="link" onClick={() => run(() => api.remove(`/staff/${staffId}/time-off/${o.time_off_id}`), 'The time off was removed.')}>Remove</button></li>)}</ul>
      ) : <p className="sub">No time off planned.</p>}
      <div className="two"><Field label="First day" type="date" {...field('start_date')} /><Field label="From" as={TimeSelect} {...field('start_time')} /></div>
      <div className="two"><Field label="Last day" type="date" min={values.start_date || undefined} {...field('end_date')} /><Field label="Until" as={TimeSelect} {...field('end_time')} /></div>
      <Field label="Reason (optional)" {...field('reason')} />
      <ErrorMessage error={problem} />
      <div className="row"><button className="btn">Add time off</button></div>
    </form>
  );
}
