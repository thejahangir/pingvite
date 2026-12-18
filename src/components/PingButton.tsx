import React from 'react';
import { Check, Send } from 'lucide-react';
import { usePing } from '../context/PingContext';
import type { EventDTO } from '../types/pingvite';
import { trackFeature } from '../lib/track';

/** Adds an event to the shortlist for friends. Sits beside a card's link, never inside it. */
export const PingButton: React.FC<{ event: EventDTO; className?: string }> = ({
  event,
  className = '',
}) => {
  const { picks, isFull, togglePick } = usePing();
  const picked = picks.includes(event.slug);
  return (
    <button
      type="button"
      aria-pressed={picked}
      aria-label={`Ping friends about ${event.title}`}
      disabled={isFull && !picked}
      title={
        isFull && !picked ? 'Your shortlist is full' : 'Add to a shortlist your friends can vote on'
      }
      onClick={() => {
        if (!picked) trackFeature('ping_add', event.slug);
        togglePick(event.slug);
      }}
      className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-extrabold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
        picked
          ? 'border-black bg-black text-white'
          : 'border-black/15 bg-white text-black enabled:hover:border-[#fb6107] enabled:hover:text-rust'
      } ${className}`}
    >
      {picked ? (
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <Send className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      {picked ? 'Added' : 'Ping'}
    </button>
  );
};
