// The name, phone number and password of the logged-in person.
import { useState } from 'react';
import { api } from '../api.js';
import { ErrorMessage, Field } from './Shared.jsx';

function useForm(empty, save) {
  const [values, setValues] = useState(empty);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await save(values, () => setValues(empty));
    } catch (problem) {
      setError(problem);
    }
    setBusy(false);
  }
  return { error, busy, submit, field: (name) => ({ name, error, value: values[name], onChange: (e) => setValues({ ...values, [name]: e.target.value }) }) };
}

export default function Profile({ user, onSaved, onNotice }) {
  const details = useForm({ full_name: user.full_name, phone: user.phone ?? '' }, async (values) => {
    onSaved((await api.put('/me', values)).user);
    onNotice('Your details were saved.');
  });
  const secret = useForm({ current_password: '', password: '' }, async (values, clear) => {
    await api.put('/me/password', values);
    clear();
    onNotice('Your password was changed. Other devices were logged out.');
  });
  return (
    <div className="pair start">
      <form onSubmit={details.submit} noValidate>
        <h2>My details</h2>
        <ErrorMessage error={details.error} />
        <Field label="Email" value={user.email} name="email" disabled readOnly />
        <Field label="Full name" autoComplete="name" {...details.field('full_name')} />
        <Field label="Phone" type="tel" autoComplete="tel" {...details.field('phone')} />
        <button className="btn main" disabled={details.busy}>Save details</button>
      </form>
      <form onSubmit={secret.submit} noValidate>
        <h2>Change password</h2>
        <ErrorMessage error={secret.error} />
        <input type="email" name="username" autoComplete="username" value={user.email} readOnly hidden />
        <Field label="Current password" type="password" autoComplete="current-password" {...secret.field('current_password')} />
        <Field label="New password" type="password" autoComplete="new-password" hint="At least 10 characters." {...secret.field('password')} />
        <button className="btn" disabled={secret.busy}>Change password</button>
      </form>
    </div>
  );
}
