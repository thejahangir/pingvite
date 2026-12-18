import React from 'react';
import { Heart } from 'lucide-react';
import type { EventDTO } from '../types/pingvite';
import { savedEvents } from '../lib/localList';
import { trackFeature } from '../lib/track';

/** Saves an event for later. Sits beside a card's link, never inside it. */
export const SaveButton: React.FC<{ event: EventDTO; className?: string; withLabel?: boolean }> = ({
  event,
  className = '',
  withLabel = false,
}) => {
  const saved = savedEvents.use().includes(event.slug);
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={withLabel ? undefined : `Save ${event.title}`}
      title={saved ? 'Saved. Tap to remove' : 'Save for later'}
      onClick={() => {
        if (!saved) trackFeature('save_event', event.slug);
        savedEvents.toggle(event.slug);
      }}
      className={`inline-flex min-h-9 min-w-9 items-center justify-center gap-1.5 rounded-full border text-xs font-extrabold transition-colors ${
        withLabel ? 'px-3.5' : ''
      } ${
        saved
          ? 'border-[#fb6107] bg-white text-[#e15403]'
          : 'border-black/15 bg-white text-black hover:border-[#fb6107] hover:text-rust'
      } ${className}`}
    >
      <Heart
        className={`h-4 w-4 transition-transform ${saved ? 'scale-110 fill-[#fb6107]' : ''}`}
        aria-hidden="true"
      />
      {withLabel && (saved ? 'Saved' : 'Save')}
    </button>
  );
};
