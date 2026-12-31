// Connects a customer who booked by phone with the online account that the same person made later.
import { useCallback, useState } from 'react';
import { api } from '../api.js';
import { useLoad } from '../hooks/useLoad.js';
import { useSearch } from '../hooks/useSearch.js';
import { Confirm } from './Changes.jsx';
import { ErrorMessage } from './Shared.jsx';

export default function ConnectAccount({ customer, onConnected }) {
  const { text, setText, search } = useSearch();
  const [chosen, setChosen] = useState(null);
  const [problem, setProblem] = useState(null);
  const { data, error } = useLoad(useCallback((signal) => (search ? api.get('/customers', { search, size: 50 }, signal) : Promise.resolve({ customers: [] })), [search]));
  const accounts = data?.customers.filter((c) => c.email) ?? [];

  async function connect() {
    setProblem(null);
    try {
      const account = await api.post(`/customers/${customer.customer_id}/connect`, { customer_id: chosen.customer_id });
      onConnected(`The appointments of ${customer.full_name} now belong to the account ${account.email}.`, account);
    } catch (failure) {
      setProblem(failure);
    }
  }
  return (
    <section className="form">
      <h2>Connect to an online account</h2>
      <p>Did this person create an account later? Then all appointments can move to it.</p>
      <label>Name, phone or email of the account<input type="search" maxLength="100" value={text} onChange={(e) => setText(e.target.value)} /></label>
      <ErrorMessage error={error} />
      {search && data && (accounts.length
        ? <ul className="results">{accounts.slice(0, 6).map((c) => <li key={c.customer_id}><button type="button" onClick={() => { setProblem(null); setChosen(c); }}><b>{c.full_name}</b> {c.email}</button></li>)}</ul>
        : <p>No online account found.</p>)}
      {chosen && (
        <Confirm title="Connect these records?" yes="Connect" error={problem} onClose={() => setChosen(null)} onYes={connect}>
          {customer.appointment_count} appointments of {customer.full_name} ({customer.phone}) move to {chosen.full_name} ({chosen.email}). That account can then see them. First make sure that both are the same person. This cannot be undone.
        </Confirm>
      )}
    </section>
  );
}
