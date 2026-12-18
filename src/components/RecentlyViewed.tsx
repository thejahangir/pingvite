import React from 'react';
import { Link } from 'react-router-dom';
import { History, X } from 'lucide-react';
import type { EventDTO } from '../types/pingvite';
import { recentEvents } from '../lib/localList';
import { FROM_LIST } from '../lib/navigation';
import { getWhenLabel } from '../lib/when';

/** A slim row of events the visitor opened before. Hidden on a first visit. */
export const RecentlyViewed: React.FC<{ events: EventDTO[] }> = ({ events }) => {
  const slugs = recentEvents.use();
  const now = Date.now();
  const recent = slugs
    .map((slug) => events.find((e) => e.slug === slug))
    .filter((e): e is EventDTO => Boolean(e) && new Date(e!.endTime).getTime() >= now)
    .slice(0, 4);
  if (recent.length === 0) return null;

  return (
    <section aria-labelledby="recent-heading" className="border-b border-black/8 bg-white">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <h2
          id="recent-heading"
          className="flex shrink-0 items-center gap-1.5 text-xs font-extrabold text-black/70"
        >
          <History className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Pick up where you left off</span>
          <span className="sm:hidden">Recent</span>
        </h2>
        <ul className="no-scrollbar flex min-w-0 flex-1 gap-2.5 overflow-x-auto py-0.5">
          {recent.map((event) => (
            <li key={event.id} className="shrink-0">
              <Link
                to={`/events/${event.slug}`}
                state={FROM_LIST}
                className="group flex w-56 items-center gap-2.5 rounded-full border border-black/10 bg-[#F9F8F6] py-1 pl-1 pr-3.5 transition hover:border-black/30"
              >
                <img
                  src={event.coverImage}
                  alt=""
                  loading="lazy"
                  className="h-9 w-9 shrink-0 rounded-full object-cover"
                />
                <span className="min-w-0">
                  <span className="block truncate text-xs font-extrabold text-black group-hover:text-[#c24700]">
                    {event.title}
                  </span>
                  <span className="block truncate text-[11px] font-medium text-black/60">
                    {getWhenLabel(event).short} · {event.isOnline ? 'Online' : event.city}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={recentEvents.clear}
          aria-label="Clear recently viewed"
          title="Clear"
          className="shrink-0 rounded-full p-1.5 text-black/45 hover:bg-black/5 hover:text-black"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
};
