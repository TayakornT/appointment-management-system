// The schedule, drawn to scale. Staff members see their own week.
// Administrators see one day of everybody, or the week of one person.
import { useCallback, useState } from 'react';
import { api } from '../api.js';
import { addDays, clock, dayMonth, dayName, longDate, minutes, monday, nowMinutes, shortDate, today, weekday } from '../dates.js';
import { useLoad } from '../hooks/useLoad.js';
import Details from './Details.jsx';
import { DateInput, ErrorMessage, Loading } from './Shared.jsx';

const HOUR = 66; // pixels for one hour

export default function Schedule({ admin, onNotice }) {
  const [date, setDate] = useState(today());
  const [staffId, setStaffId] = useState('');
  const [open, setOpen] = useState(null);
  const week = !admin || Boolean(staffId);
  const from = week ? monday(date) : date;
  const to = week ? addDays(from, 6) : date;
  const { data, error, reload } = useLoad(useCallback((signal) => api.get('/schedule', { from, to, staff_id: staffId }, signal), [from, to, staffId]));
  const people = useLoad(useCallback((signal) => (admin ? api.get('/staff', {}, signal) : Promise.resolve([])), [admin]));
  const show = (day) => { setDate(day); setOpen(null); };

  if (error) return <ErrorMessage error={error} onRetry={reload} />;
  if (!data) return <Loading />;
  // The answer for another week may still be on its way
  const columns = week
    ? data.days.map((day) => column(day, data.staff[0], data, `${dayName(day)} ${dayMonth(day)}`))
    : data.staff.map((person) => column(data.days[0], person, data, person.full_name)).filter((c) => c.hours.length || c.off.length || c.items.length);
  const points = columns.flatMap((c) => [...c.hours, ...c.items].flatMap((x) => [minutes(x.start), minutes(x.end)]));
  const first = Math.floor(Math.min(600, ...points) / 60);
  const last = Math.ceil(Math.max(1140, ...points) / 60);
  const step = week ? 7 : 1;

  return (
    <>
      <div className="top">
        <p className="sub">{week ? `${shortDate(from)} to ${shortDate(to)}` : longDate(date)}</p>
        <div className="row end">
          {admin && <label>Show<select value={staffId} onChange={(e) => { setStaffId(e.target.value); setOpen(null); }}><option value="">Everybody, one day</option>{people.data?.filter((p) => p.is_active).map((p) => <option key={p.staff_id} value={p.staff_id}>{p.full_name}, one week</option>)}</select></label>}
          <label>Date<DateInput value={date} onChange={show} /></label>
          <button type="button" className="btn" onClick={() => show(addDays(date, -step))}>Previous</button>
          <button type="button" className="btn" onClick={() => show(today())}>Today</button>
          <button type="button" className="btn" onClick={() => show(addDays(date, step))}>Next</button>
        </div>
      </div>
      {week && <div className="tabs">{data.days.map((day) => <button type="button" key={day} aria-pressed={day === date} onClick={() => setDate(day)}>{dayName(day)}<b>{day.slice(8)}</b></button>)}</div>}
      <div className={open ? 'sched open' : 'sched'}>
        <div>
          {!columns.length ? <p>Nobody works on this day.</p> : (
            <div className={week ? 'week by-day' : 'week'} style={{ '--columns': columns.length, '--height': `${(last - first) * HOUR}px` }}>
              <div />
              {columns.map((c) => <div key={c.key} className={`hd${c.day === today() ? ' today' : ''}${c.day === date ? ' shown' : ''}`}>{c.title}<small>{c.items.length ? `${c.items.length} ${c.items.length === 1 ? 'appointment' : 'appointments'}` : c.hours.length ? 'Free' : 'Off'}</small></div>)}
              <div className="axis">{Array.from({ length: last - first + 1 }, (_, i) => <span key={i} style={{ top: i * HOUR }}>{clock((first + i) * 60)}</span>)}</div>
              {columns.map((c) => <Lane key={c.key} column={c} first={first} last={last} shown={c.day === date} open={open} onOpen={setOpen} />)}
            </div>
          )}
          <div className="key"><span><i className="c-confirmed" />Confirmed</span><span><i className="c-pending" />Pending</span><span><i className="c-completed" />Completed or no-show</span><span><i className="works-not" />Not working</span></div>
        </div>
        {open && <Details key={open} id={open} admin={admin} onClose={() => setOpen(null)} onChanged={(message) => { onNotice(message); reload(); if (message.endsWith('deleted.')) setOpen(null); }} />}
      </div>
    </>
  );
}

function column(day, person, data, title) {
  const id = person?.staff_id;
  return {
    key: `${day}-${id}`,
    day,
    title,
    hours: person?.hours.filter((h) => h.weekday === weekday(day)) ?? [],
    // The part of each time off that is on this day
    off: (person?.time_off ?? []).filter((o) => o.start.slice(0, 10) <= day && o.end > `${day} 00:00`)
      .map((o) => ({ reason: o.reason, start: o.start.slice(0, 10) < day ? '00:00' : o.start.slice(11), end: o.end.slice(0, 10) > day ? '24:00' : o.end.slice(11) })),
    items: data.appointments.filter((a) => a.date === day && a.staff_id === id),
  };
}

function Lane({ column: c, first, last, shown, open, onOpen }) {
  const place = (start, end) => {
    const [a, b] = [Math.max(minutes(start), first * 60), Math.min(minutes(end), last * 60)];
    return { top: ((a / 60) - first) * HOUR, height: Math.max(0, (b - a) / 60) * HOUR };
  };
  const now = nowMinutes();
  return (
    <div className={`lane${shown ? ' shown' : ''}`}>
      {c.hours.map((h) => <div key={h.start} className="on" style={place(h.start, h.end)} />)}
      {c.off.map((o, i) => <div key={i} className="off" style={place(o.start, o.end)}><span>{o.reason || 'Time off'}</span></div>)}
      {c.day === today() && now >= first * 60 && now <= last * 60 && <div className="now" style={{ top: (now / 60 - first) * HOUR }} title={`Now, ${clock(now)}`} />}
      {c.items.map((a) => {
        const { top, height } = place(a.start, a.end);
        return (
          <button type="button" key={a.appointment_id} className={`ev ${a.status}${a.length_minutes < 60 ? ' short' : ''}`} aria-pressed={open === a.appointment_id} style={{ top, height: height - 2 }} onClick={() => onOpen(a.appointment_id)} aria-label={`${a.start} ${a.customer_name}, ${a.service_name}, ${a.status.replace('_', '-')}`}>
            <b>{a.customer_name}</b>{a.length_minutes >= 45 && <span>{a.start} {a.service_name}</span>}
          </button>
        );
      })}
    </div>
  );
}
