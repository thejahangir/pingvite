import { useSyncExternalStore } from 'react';

/**
 * A list of event slugs kept in this browser, shared by every component that
 * reads it and kept in step across tabs.
 */
export function createLocalList(key: string, max: number) {
  const listeners = new Set<() => void>();
  let cache: string[] | null = null;

  const read = (): string[] => {
    if (cache) return cache;
    try {
      const parsed = JSON.parse(localStorage.getItem(key) ?? '[]');
      cache = Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
    } catch {
      cache = [];
    }
    return cache!;
  };

  const write = (next: string[]) => {
    cache = next.slice(0, max);
    try {
      localStorage.setItem(key, JSON.stringify(cache));
    } catch {
      // Without storage the list lasts until the page closes.
    }
    listeners.forEach((l) => l());
  };

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    const onStorage = (e: StorageEvent) => {
      if (e.key !== key) return;
      cache = null;
      listener();
    };
    window.addEventListener('storage', onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener('storage', onStorage);
    };
  };

  return {
    use: () => useSyncExternalStore(subscribe, read, () => [] as string[]),
    /** Puts the slug first, removing any earlier copy. */
    add: (slug: string) => write([slug, ...read().filter((s) => s !== slug)]),
    remove: (slug: string) => write(read().filter((s) => s !== slug)),
    toggle: (slug: string) =>
      read().includes(slug) ? write(read().filter((s) => s !== slug)) : write([slug, ...read()]),
    clear: () => write([]),
  };
}

/** Events the visitor saved with the heart. */
export const savedEvents = createLocalList('pingvite_saved_v1', 100);

/** Event pages the visitor opened, newest first. */
export const recentEvents = createLocalList('pingvite_recent_v1', 12);
