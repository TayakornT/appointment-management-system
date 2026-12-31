// Each page has its own address after the #, so it can be bookmarked and refreshed.
import { useSyncExternalStore } from 'react';

function subscribe(listener) {
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
}

export const go = (address) => { window.location.hash = address; };

// "#/book/12" becomes { name: 'book', id: 12 }
export function usePage() {
  const address = useSyncExternalStore(subscribe, () => window.location.hash.slice(1));
  const [, name = '', rest] = address.match(/^\/([a-z-]*)(?:\/([a-z0-9]+))?$/) ?? [null, address ? 'missing' : ''];
  return { name, rest, id: /^\d+$/.test(rest ?? '') ? Number(rest) : undefined };
}
