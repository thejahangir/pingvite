import React, { createContext, useContext, useMemo, useState } from 'react';
import { useSessionState } from '../lib/useSessionState';
import { MAX_PING_EVENTS } from '../types/pingvite';

interface PingContextValue {
  /** Slugs of the events picked so far. */
  picks: string[];
  isFull: boolean;
  togglePick: (slug: string) => void;
  setPicks: (slugs: string[]) => void;
  isSharing: boolean;
  setIsSharing: (open: boolean) => void;
}

const PingContext = createContext<PingContextValue | null>(null);

/** Holds the events a visitor is about to send to friends. */
export const PingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [picks, setPicks] = useSessionState<string[]>('pingvite_picks_v1', []);
  const [isSharing, setIsSharing] = useState(false);

  const value = useMemo<PingContextValue>(
    () => ({
      picks,
      isFull: picks.length >= MAX_PING_EVENTS,
      togglePick: (slug) =>
        setPicks((prev) => {
          if (prev.includes(slug)) return prev.filter((s) => s !== slug);
          return prev.length < MAX_PING_EVENTS ? [...prev, slug] : prev;
        }),
      setPicks,
      isSharing,
      setIsSharing,
    }),
    [picks, setPicks, isSharing]
  );
  return <PingContext.Provider value={value}>{children}</PingContext.Provider>;
};

export function usePing() {
  const ctx = useContext(PingContext);
  if (!ctx) throw new Error('usePing must be used inside PingProvider');
  return ctx;
}
