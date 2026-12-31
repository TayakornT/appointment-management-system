// Finds a customer by name or phone, or adds a new one, when an administrator books.
import { useCallback, useState } from 'react';
import { api } from '../api.js';
import { useLoad } from '../hooks/useLoad.js';
import { useSearch } from '../hooks/useSearch.js';
import { ErrorMessage, Field } from './Shared.jsx';

export default function CustomerChoice({ customer, onChoose }) {
  const { text, setText, search } = useSearch();
  const [adding, setAdding] = useState(false);
  const { data, error } = useLoad(useCallback((signal) => api.get('/customers', { search, size: 20 }, signal), [search]));
  const found = data?.customers.filter((c) => c.is_active) ?? [];

  if (customer) {
    return <section className="step"><h2>Customer</h2><div className="chosen"><span><b>{customer.full_name}</b> {customer.phone}</span><button type="button" className="btn" onClick={() => onChoose(null)}>Choose another</button></div></section>;
  }
  return (
    <section className="step">
      <h2>Customer</h2>
      {adding ? <NewCustomer onSaved={onChoose} onCancel={() => setAdding(false)} /> : (
        <>
          <div className="row end">
            <label className="grow">Name or phone<input type="search" maxLength="100" value={text} onChange={(e) => setText(e.target.value)} /></label>
            <button type="button" className="btn" onClick={() => setAdding(true)}>New customer</button>
          </div>
          <ErrorMessage error={error} />
          {search && <ul className="results">{found.slice(0, 6).map((c) => <li key={c.customer_id}><button type="button" onClick={() => onChoose(c)}><b>{c.full_name}</b> {c.phone}</button></li>)}{data && !found.length && <li>No customer found. Add a new one.</li>}</ul>}
        </>
      )}
    </section>
  );
}

function NewCustomer({ onSaved, onCancel }) {
  const [values, setValues] = useState({ full_name: '', phone: '' });
  const [error, setError] = useState(null);
  async function save(e) {
    e.preventDefault();
    try {
      onSaved(await api.post('/customers', values));
    } catch (problem) {
      setError(problem);
    }
  }
  const field = (name) => ({ name, error, value: values[name], onChange: (e) => setValues({ ...values, [name]: e.target.value }) });
  return (
    <form onSubmit={save} noValidate>
      <div className="two"><Field label="Full name" {...field('full_name')} /><Field label="Phone" type="tel" {...field('phone')} /></div>
      {error && !Object.keys(error.fields).length && <ErrorMessage error={error} />}
      <div className="row"><button className="btn main">Add customer</button><button type="button" className="btn" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}
