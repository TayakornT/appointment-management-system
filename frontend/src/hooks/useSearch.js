// Search text that changes at once in the box, but starts a request only when the typing pauses.
import { useEffect, useState } from 'react';

export function useSearch() {
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setSearch(text.trim()), 250);
    return () => clearTimeout(timer);
  }, [text]);
  return { text, setText, search };
}
