import { useEffect, useState } from 'react';

/** How long closing takes; matches --motion-out in index.css. */
export const MOTION_OUT_MS = 150;

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Keeps a panel on the page while it animates closed.
 * Render it while `mounted` is true and give it `data-state={state}`;
 * the motion-* classes in index.css do the rest, opening included.
 */
export function usePresence(open: boolean, ms = MOTION_OUT_MS) {
  const [mounted, setMounted] = useState(open);

  useEffect(() => {
    if (open) {
      setMounted(true);
      return;
    }
    if (prefersReducedMotion()) {
      setMounted(false);
      return;
    }
    const timer = window.setTimeout(() => setMounted(false), ms);
    return () => window.clearTimeout(timer);
  }, [open, ms]);

  return { mounted: open || mounted, state: open ? 'open' : 'closed' } as const;
}

/** Closes a native dialog with its animation, then runs `after` once it has finished. */
export function closeDialogThen(dialog: HTMLDialogElement | null, after: () => void) {
  dialog?.close();
  if (prefersReducedMotion()) after();
  else window.setTimeout(after, MOTION_OUT_MS);
}
