// Login and customer registration.
import { useState } from 'react';
import { api } from '../api.js';
import { ErrorMessage, Field } from './Shared.jsx';

export default function AccountForm({ signUp, notice, onLoggedIn }) {
  const [values, setValues] = useState({ full_name: '', email: '', phone: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { user } = await api.post(signUp ? '/auth/register' : '/auth/login', signUp ? values : { email: values.email, password: values.password });
      onLoggedIn(user);
    } catch (problem) {
      setError(problem);
      setBusy(false);
    }
  }
  const field = (name) => ({ name, error, value: values[name], onChange: (e) => setValues({ ...values, [name]: e.target.value }) });

  return (
    <form className="narrow" onSubmit={submit} noValidate>
      {notice && !error && <p className="message">{notice}</p>}
      <ErrorMessage error={error} />
      {signUp && <Field label="Full name" autoComplete="name" {...field('full_name')} />}
      <Field label="Email" type="email" autoComplete="username" {...field('email')} />
      {signUp && <Field label="Phone" type="tel" autoComplete="tel" hint="The salon uses it to reach you about an appointment." {...field('phone')} />}
      <Field label="Password" type={visible ? 'text' : 'password'} autoComplete={signUp ? 'new-password' : 'current-password'} hint={signUp ? 'At least 10 characters. A few unrelated words work well.' : ''} {...field('password')} />
      <label className="check"><input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} />Show password</label>
      <button className="btn main" disabled={busy}>{busy ? 'Please wait...' : signUp ? 'Create account' : 'Log in'}</button>
      <p>{signUp ? <>Already have an account? <a href="#/login">Log in</a></> : <>New here? <a href="#/register">Create an account</a></>}</p>
    </form>
  );
}
