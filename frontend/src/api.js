// Sends every request to the backend, and turns failures into errors that the pages can show.
// The browser adds the login cookie by itself. This code cannot read it.

export class ApiError extends Error {
  constructor(message, status, fields = {}) {
    super(message);
    this.status = status;
    this.fields = fields; // messages for single form fields
  }
}

// App.jsx sets this, to show the login page when a login has ended
let onLoginNeeded = () => {};
export const whenLoginNeeded = (action) => { onLoginNeeded = action; };

async function send(method, path, { body, signal } = {}) {
  let res;
  let text;
  try {
    res = await fetch(`/api${path}`, { method, signal, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body && JSON.stringify(body) });
    text = await res.text();
  } catch (error) {
    if (error.name === 'AbortError') throw error; // a newer request replaced this one
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0);
  }
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // Not JSON: the reply did not come from the backend
  }
  if (res.ok) return data;
  if (res.status === 401 && !path.startsWith('/auth/')) onLoginNeeded();
  throw new ApiError(data?.error ?? 'The server did not answer correctly. Try again.', res.status, data?.fields);
}

// Puts the options in the address, and leaves out the empty ones
export const withOptions = (path, options) => {
  const used = Object.entries(options).filter(([, value]) => value !== '' && value !== null && value !== undefined);
  return used.length ? `${path}?${new URLSearchParams(used)}` : path;
};

export const api = {
  get: (path, options = {}, signal) => send('GET', withOptions(path, options), { signal }),
  post: (path, body) => send('POST', path, { body }),
  put: (path, body) => send('PUT', path, { body }),
  remove: (path) => send('DELETE', path),
};
