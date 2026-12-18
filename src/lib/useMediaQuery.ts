import { useSyncExternalStore } from 'react';

/** True while the media query matches, e.g. '(min-width: 1024px)'. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
    () => false
  );
}

/** Desktop layout: Tailwind's lg breakpoint. Below it, the site looks like an app. */
export const useIsDesktop = () => useMediaQuery('(min-width: 1024px)');
