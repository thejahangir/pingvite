import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

const STORAGE_KEY = 'pingvite_scroll_v1';

function readPositions(): Record<string, number> {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '{}');
  } catch {
    return {};
  }
}

/** True after a reload, or on coming back from another site. */
function isReturnVisit(): boolean {
  const [entry] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  return entry?.type === 'reload' || entry?.type === 'back_forward';
}

/** New pages open at the top; Back and Forward return to where the visitor was. */
export const ScrollManager: React.FC = () => {
  const location = useLocation();
  const navigationType = useNavigationType();
  const positions = useRef<Record<string, number> | null>(null);
  positions.current ??= readPositions();

  const page = location.pathname + location.search;
  const entry = `${location.key} ${location.pathname}${location.hash}`;
  const current = useRef({ page, entry });

  useLayoutEffect(() => {
    const previous = current.current;
    current.current = { page, entry };
    // The first load is handled below.
    if (previous.entry === entry) return;

    // An overlay with its own history entry, such as the stories, leaves the page in place.
    const keepScroll = Boolean((location.state as { keepScroll?: boolean } | null)?.keepScroll);
    if (navigationType === 'PUSH' && !keepScroll) {
      window.scrollTo({ top: 0, behavior: 'instant' });
    } else if (navigationType === 'POP' && previous.page !== page) {
      window.scrollTo({ top: positions.current?.[entry] ?? 0, behavior: 'instant' });
    }
    // REPLACE is a filter change, which stays in place.
    positions.current![entry] = window.scrollY;
  }, [page, entry, navigationType, location.state]);

  useEffect(() => {
    window.history.scrollRestoration = 'manual';
    const remember = () => {
      positions.current![current.current.entry] = window.scrollY;
    };
    const save = () => {
      try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(positions.current));
      } catch {
        // Without storage, only positions from before a reload are lost.
      }
    };
    const saved = positions.current![current.current.entry];
    if (saved && isReturnVisit()) window.scrollTo({ top: saved, behavior: 'instant' });
    remember();
    window.addEventListener('scroll', remember, { passive: true });
    window.addEventListener('pagehide', save);
    return () => {
      window.removeEventListener('scroll', remember);
      window.removeEventListener('pagehide', save);
    };
  }, []);

  return null;
};
