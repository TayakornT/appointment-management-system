// One page for each kind of record that administrators manage: a list with search, and a form.
// kinds.jsx describes the columns and fields of each kind.
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { useLoad } from '../hooks/useLoad.js';
import { useSearch } from '../hooks/useSearch.js';
import { Confirm } from './Changes.jsx';
import { ErrorMessage, Loading, Pager } from './Shared.jsx';

export default function Manager({ kind, onNotice }) {
  const { text, setText, search } = useSearch();
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null); // a record, or {} for a new one
  const [version, setVersion] = useState(0); // a new number after every save gives a fresh form
  const list = useLoad(useCallback((signal) => api.get(kind.path, { search: kind.search ? search : '', page: kind.paged ? page : '' }, signal), [kind, search, page]));
  const extra = useLoad(useCallback((signal) => (kind.extra ? kind.extra(signal) : Promise.resolve({})), [kind]));
  useEffect(() => setPage(1), [search]);
  // On a phone, the form is above the list
  const side = useRef(null);
  useEffect(() => { if (editing) side.current?.scrollIntoView({ block: 'nearest' }); }, [editing]);

  if (extra.error) return <ErrorMessage error={extra.error} onRetry={extra.reload} />;
  if ((!list.data && !list.error) || !extra.data) return <Loading />;
  const rows = (kind.paged ? list.data?.[kind.paged] : list.data) ?? [];
  const id = editing?.[kind.id];
  const done = (message, record) => { onNotice(message); setEditing(record ?? null); setVersion(version + 1); list.reload(); extra.reload(); };

  return (
    <div className={editing ? 'split' : ''}>
      <div>
        <div className="row end gap">
          {kind.search && <label className="grow">Search<input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={kind.search} maxLength="100" /></label>}
          <button type="button" className="btn main" onClick={() => setEditing({})}>New {kind.name}</button>
        </div>
        <ErrorMessage error={list.error} onRetry={list.reload} />
        {!rows.length ? !list.error && <p>{search ? `No ${kind.name} matches the search.` : `No ${kind.plural} yet. Add the first one.`}</p> : (
          <table className="cards">
            <thead><tr>{kind.columns.map((c) => <th key={c.title} className={c.number ? 'n' : ''}>{c.title}</th>)}</tr></thead>
            <tbody>{rows.map((row) => (
              <tr key={row[kind.id]} className={row[kind.id] === id ? 'sel' : ''}>
                {kind.columns.map((c, i) => <td key={c.title} className={[c.number && 'n', c.phone].filter(Boolean).join(' ')}>{i === 0 ? <button type="button" className="link" onClick={() => setEditing(row)}>{c.value(row)}</button> : c.value(row)}</td>)}
              </tr>
            ))}</tbody>
          </table>
        )}
        {kind.paged && list.data && <Pager {...list.data} onPage={setPage} />}
      </div>
      {editing && (
        <div className="side" ref={side} key={`${id ?? 'new'}-${version}`}>
          <RecordForm kind={kind} record={editing} extra={extra.data} onCancel={() => setEditing(null)} onDone={done} />
          {id && kind.below?.(editing, onNotice, done)}
        </div>
      )}
    </div>
  );
}

function RecordForm({ kind, record, extra, onCancel, onDone }) {
  const id = record[kind.id];
  const [values, setValues] = useState(() => kind.values(record));
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);

  async function run(work, message) {
    setBusy(true);
    setError(null);
    try {
      const saved = await work();
      onDone(message, saved);
    } catch (problem) {
      setError(problem);
    }
    setBusy(false);
  }
  const name = kind.columns[0].value(record);
  const save = (e) => {
    e.preventDefault();
    run(() => (id ? api.put(`${kind.path}/${id}`, values) : api.post(kind.path, values)), 'The changes were saved.');
  };
  // The shared settings of a text field, and of a checkbox
  const field = (key) => ({ name: key, error, value: values[key] ?? '', onChange: (e) => setValues({ ...values, [key]: e.target.value }) });
  const check = (key) => ({ checked: values[key], onChange: (e) => setValues({ ...values, [key]: e.target.checked }) });
  const list = (key, item) => ({ checked: values[key].includes(item), onChange: (e) => setValues({ ...values, [key]: e.target.checked ? [...values[key], item] : values[key].filter((x) => x !== item) }) });

  return (
    <form className="form" onSubmit={save} noValidate>
      <h2>{id ? `Edit ${name}` : `New ${kind.name}`}</h2>
      <ErrorMessage error={error} />
      {kind.fields({ field, check, list, extra, isNew: !id })}
      {error?.fields.is_active && <span className="field-error">{error.fields.is_active}</span>}
      <div className="row">
        <button className="btn main" disabled={busy}>{busy ? 'Saving...' : id ? 'Save changes' : `Add ${kind.name}`}</button>
        <button type="button" className="btn" onClick={onCancel}>Close</button>
        {id && <button type="button" className="btn" disabled={busy} onClick={() => setAsking(true)}>Delete</button>}
      </div>
      {asking && <Confirm title={`Delete ${name}?`} yes="Delete" busy={busy} onClose={() => setAsking(false)} onYes={() => { setAsking(false); run(async () => { await api.remove(`${kind.path}/${id}`); }, `${name} was deleted.`); }}>This cannot be undone. {kind.inUse}</Confirm>}
    </form>
  );
}
