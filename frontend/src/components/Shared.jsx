// Small parts that many pages use.
import { Component, useEffect, useRef, useState } from 'react';
import { isDay, STATUS } from '../dates.js';

export const Loading = ({ children = 'Loading...' }) => <p className="loading" role="status">{children}</p>;

export function ErrorMessage({ error, onRetry }) {
  if (!error) return null;
  return (
    <div className="message error" role="alert">
      <span>{error.message}</span>
      {onRetry && <button type="button" className="btn" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export const Success = ({ children }) => (children ? <p className="message" role="status">{children}</p> : null);

export const Status = ({ value }) => <span className={`status ${value}`}>{STATUS[value]}</span>;

// A label with an input, select or textarea, and the message of the backend below it
export function Field({ label, name, error, as: Input = 'input', hint, children, ...input }) {
  const message = error?.fields[name];
  return (
    <label>{label}
      <Input id={name} name={name} aria-invalid={Boolean(message)} aria-describedby={`${name}-note`} {...input}>{children}</Input>
      <span className={message ? 'field-error' : 'hint'} id={`${name}-note`}>{message ?? hint}</span>
    </label>
  );
}

export function Pager({ page, pages, onPage }) {
  if (pages < 2) return null;
  return (
    <div className="pager">
      <span>Page {page} of {pages}</span>
      <div className="row">
        <button type="button" className="btn" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
        <button type="button" className="btn" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
      </div>
    </div>
  );
}

// A window over the page. The browser keeps the keyboard inside it, and Escape closes it.
export function Dialog({ title, onClose, children, wide }) {
  const box = useRef(null);
  useEffect(() => {
    const dialog = box.current;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={box} className={wide ? 'wide' : ''} onCancel={(e) => { e.preventDefault(); onClose(); }} aria-label={title}>
      <h2>{title}</h2>
      {children}
    </dialog>
  );
}

// A date field that shows everything that is typed, but reports only complete dates
export function DateInput({ value, onChange, optional, ...input }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const change = (e) => {
    setText(e.target.value);
    if (isDay(e.target.value) || (optional && !e.target.value)) onChange(e.target.value);
  };
  return <input type="date" min="2000-01-01" max="2099-12-31" {...input} value={text} onChange={change} onBlur={() => setText(value)} />;
}

// Shows a message instead of an empty page when a page has a mistake
export class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return <div className="message error" role="alert"><span>This page has a problem. Your saved data is not affected.</span><button type="button" className="btn" onClick={() => window.location.reload()}>Load the page again</button></div>;
  }
}
