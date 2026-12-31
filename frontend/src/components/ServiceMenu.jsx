// The services and prices. Visitors can see this page without a login.
import { useCallback, useState } from 'react';
import { api } from '../api.js';
import { baht } from '../dates.js';
import { useLoad } from '../hooks/useLoad.js';
import { ErrorMessage, Loading } from './Shared.jsx';

export default function ServiceMenu() {
  const { data, error, loading, reload } = useLoad(useCallback((signal) => api.get('/services', {}, signal), []));
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  if (loading) return <Loading />;
  if (error) return <ErrorMessage error={error} onRetry={reload} />;

  const categories = [...new Set(data.map((s) => s.category_name))];
  const shown = data.filter((s) => s.service_name.toLowerCase().includes(search.trim().toLowerCase()) && (!category || s.category_name === category));
  return (
    <>
      <div className="filters two-filters">
        <label>Search<input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Service name" /></label>
        <label>Category<select value={category} onChange={(e) => setCategory(e.target.value)}><option value="">All categories</option>{categories.map((c) => <option key={c}>{c}</option>)}</select></label>
      </div>
      {!shown.length && <p>No service matches. Try another name or category.</p>}
      {categories.filter((c) => shown.some((s) => s.category_name === c)).map((c) => (
        <section key={c} className="step">
          <h2>{c}</h2>
          <ul className="menu">
            {shown.filter((s) => s.category_name === c).map((s) => (
              <li key={s.service_id}>
                <div><h3>{s.service_name}</h3><p>{s.description}</p></div>
                <span>{s.length_minutes} min</span>
                <span className="price">{baht(s.price)}</span>
                <a className="btn" href={`#/book/${s.service_id}`} aria-label={`Book ${s.service_name}`}>Book</a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
