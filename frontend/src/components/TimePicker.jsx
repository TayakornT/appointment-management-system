// Chooses a day, a staff member and a free start time. The backend calculates the free times.
// The ruler draws the day to scale, so that free time is visible at once.
import { useCallback, useState } from 'react';
import { api } from '../api.js';
import { addDays, clock, dayMonth, dayName, dayNumber, minutes, today } from '../dates.js';
import { useLoad } from '../hooks/useLoad.js';
import { ErrorMessage, Loading } from './Shared.jsx';

// `value` is { date, staff_id, start }. staff_id is empty for "any available staff member".
export default function TimePicker({ serviceId, appointmentId, length, value, onChange, lastDay }) {
  const [first, setFirst] = useState(value.date);
  const { data, error, loading, reload } = useLoad(useCallback(
    (signal) => api.get('/free-times', appointmentId ? { appointment_id: appointmentId, date: value.date } : { service_id: serviceId, date: value.date }, signal),
    [serviceId, appointmentId, value.date],
  ));
  const choose = (change) => onChange({ ...value, start: '', ...change });
  const showWeek = (date) => {
    const start = date < today() ? today() : date;
    setFirst(start);
    choose({ date: start });
  };

  return (
    <>
      <section className="step">
        <div className="top small"><h2>Day</h2>
          <div className="row">
            <button type="button" className="btn" disabled={first <= today()} onClick={() => showWeek(addDays(first, -7))}>Earlier</button>
            <button type="button" className="btn" disabled={addDays(first, 7) > lastDay} onClick={() => showWeek(addDays(first, 7))}>Later</button>
          </div>
        </div>
        <div className="days">
          {Array.from({ length: 7 }, (_, i) => addDays(first, i)).map((date) => (
            <button type="button" key={date} aria-pressed={date === value.date} disabled={date > lastDay} onClick={() => choose({ date })} aria-label={`${dayName(date)} ${dayMonth(date)}`}>
              {dayName(date)}<b>{dayNumber(date)}</b>{dayMonth(date).split(' ')[1]}
            </button>
          ))}
        </div>
      </section>
      <section className="step" aria-live="polite">
        <h2>Time</h2>
        {loading && !data ? <Loading>Looking for free times...</Loading> : error ? <ErrorMessage error={error} onRetry={reload} /> : <Times data={data} length={length} value={value} choose={choose} />}
      </section>
    </>
  );
}

function Times({ data, length, value, choose }) {
  const working = data.staff.filter((s) => s.working.length);
  const person = data.staff.find((s) => String(s.staff_id) === String(value.staff_id));
  const people = value.staff_id ? data.staff.filter((s) => s === person) : data.staff;
  const times = [...new Set(people.flatMap((s) => s.times))].sort();
  const select = (
    <label className="staff-choice">Staff member
      <select value={value.staff_id} onChange={(e) => choose({ staff_id: e.target.value })}>
        <option value="">Any available staff member</option>
        {data.staff.map((s) => <option key={s.staff_id} value={s.staff_id}>{s.full_name}</option>)}
      </select>
    </label>
  );
  if (!data.staff.length) return <p>Nobody performs this service at the moment. Please call the salon.</p>;
  if (!working.length) return <>{select}<p>The staff for this service do not work on this day. Choose another day.</p></>;

  const open = Math.floor(Math.min(...working.flatMap((s) => s.working.map((w) => minutes(w.start)))) / 60) * 60;
  const close = Math.ceil(Math.max(...working.flatMap((s) => s.working.map((w) => minutes(w.end)))) / 60) * 60;
  const place = (from, to) => {
    const [a, b] = [Math.max(from, open), Math.min(to, close)];
    return { left: `${((a - open) / (close - open)) * 100}%`, width: `${(Math.max(0, b - a) / (close - open)) * 100}%` };
  };
  const hours = Array.from({ length: (close - open) / 60 + 1 }, (_, i) => open + i * 60);
  const picked = (s) => value.start && (value.staff_id ? s === person : s === working.find((x) => x.times.includes(value.start)));

  return (
    <>
      <div className="ruler" aria-hidden="true">
        <span /><div className="hours">{hours.map((h) => <span key={h} style={{ left: `${((h - open) / (close - open)) * 100}%` }}>{clock(h)}</span>)}</div>
        {working.map((s) => (
          <div className="line" key={s.staff_id}>
            <b>{s.full_name}</b>
            <div className="track">
              {s.working.map((w) => <div key={w.start} className="works" style={place(minutes(w.start), minutes(w.end))} />)}
              {s.busy.map((b, i) => <div key={i} className="busy" style={place(minutes(b.start), minutes(b.end))} />)}
              {picked(s) && <div className="pick" style={place(minutes(value.start), minutes(value.start) + length)}><span>{value.start}</span></div>}
            </div>
          </div>
        ))}
      </div>
      <div className="key" aria-hidden="true"><span><i className="works" />Working and free</span><span><i className="busy" />Not available</span>{value.start && <span><i className="pick" />Your choice</span>}</div>
      {select}
      <h3>Start time</h3>
      {times.length
        ? <div className="times">{times.map((t) => <button type="button" key={t} aria-pressed={t === value.start} onClick={() => choose({ start: t })}>{t}</button>)}</div>
        : <p>No free time on this day. Choose another day or staff member.</p>}
    </>
  );
}
