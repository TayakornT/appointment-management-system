// Loads data from the backend and keeps track of loading and errors.
// `load` must be wrapped in useCallback, because a new function starts a new request.
import { useCallback, useEffect, useState } from 'react';

export function useLoad(load) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState((old) => ({ ...old, error: null, loading: true }));
    load(controller.signal).then(
      (data) => !controller.signal.aborted && setState({ data, error: null, loading: false }),
      (error) => !controller.signal.aborted && setState({ data: null, error, loading: false }),
    );
    return () => controller.abort(); // cancel when a newer request replaces this one
  }, [load, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, reload };
}
