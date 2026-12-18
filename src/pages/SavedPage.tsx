import React from 'react';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { usePingvite } from '../context/PingviteContext';
import { EventCard } from '../components/EventCard';
import { Underlined } from '../components/BrushStroke';
import { savedEvents } from '../lib/localList';

/** Events the visitor saved, kept in this browser. */
export const SavedPage: React.FC = () => {
  const { events } = usePingvite();
  const slugs = savedEvents.use();
  const now = Date.now();
  const saved = slugs
    .map((slug) => events.find((e) => e.slug === slug))
    .filter((e): e is NonNullable<typeof e> => Boolean(e));
  const upcoming = saved
    .filter((e) => new Date(e.endTime).getTime() >= now)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
  const past = saved.filter((e) => new Date(e.endTime).getTime() < now);

  return (
    <div className="min-h-screen bg-[#F9F8F6] py-10 text-black">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
          Saved <Underlined>Events</Underlined>
        </h1>
        <p className="mt-2.5 text-sm text-black/65">
          Kept on this device, soonest first. Tap the heart on any event to add or remove it.
        </p>

        {upcoming.length === 0 && past.length === 0 ? (
          <div className="mt-10 rounded-[24px] border border-dashed border-black/15 bg-white px-6 py-14 text-center">
            <Heart className="mx-auto h-8 w-8 text-[#fb6107]" aria-hidden="true" />
            <h2 className="mt-3 text-lg font-extrabold">Nothing saved yet</h2>
            <p className="mx-auto mt-1.5 max-w-sm text-sm text-black/65">
              Tap the heart on an event to keep it here while you decide.
            </p>
            <Link
              to="/explore"
              className="mt-6 inline-flex rounded-full bg-[#fb6107] px-6 py-3 text-sm font-bold text-white hover:bg-[#e15403]"
            >
              Explore events
            </Link>
          </div>
        ) : (
          <>
            {upcoming.length > 0 && (
              <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {upcoming.map((event) => (
                  <EventCard key={event.id} event={event} />
                ))}
              </div>
            )}
            {past.length > 0 && (
              <section className="mt-12">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="text-lg font-extrabold">Already happened</h2>
                  <button
                    type="button"
                    onClick={() => past.forEach((e) => savedEvents.remove(e.slug))}
                    className="text-xs font-bold text-black/60 hover:text-[#c24700]"
                  >
                    Remove these
                  </button>
                </div>
                <div className="mt-4 grid grid-cols-1 gap-6 opacity-60 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {past.map((event) => (
                    <EventCard key={event.id} event={event} />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
};
