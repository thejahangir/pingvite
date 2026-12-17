import { useEffect, useState } from 'react';

/** useState that survives leaving the page and reloading, until the tab closes. */
export function useSessionState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = sessionStorage.getItem(key);
      return saved ? (JSON.parse(saved) as T) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Without storage the value simply lasts as long as the page.
    }
  }, [key, value]);
  return [value, setValue] as const;
}
