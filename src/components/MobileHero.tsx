import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, MapPin } from 'lucide-react';
import type { EventDTO } from '../types/pingvite';
import { describeEvent } from '../lib/format';
import { FROM_LIST } from '../lib/navigation';
import { SaveButton } from './SaveButton';
import { SearchBox } from './SearchBox';
import { Loading, Sk } from './Skeleton';

interface MobileHeroProps {
  /** Soonest good picks, today first. */
  events: EventDTO[];
  city: string;
  firstName?: string;
  moment?: { label: string; count: number; onShow: () => void };
  loading?: boolean;
}

function greeting(now = new Date()) {
  const h = now.getHours();
  return h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

/** "SAT 19 DEC" for the corner of a card. */
const dayStamp = (iso: string) =>
  new Date(iso)
    .toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
    .replace(/,/g, '')
    .toUpperCase();

/** A tall photo card in the swipeable row. */
const SoonCard: React.FC<{ event: EventDTO; eager: boolean }> = ({ event, eager }) => {
  const d = describeEvent(event);
  return (
    <article className="relative aspect-[4/5] w-[78%] max-w-[300px] shrink-0 snap-start overflow-hidden rounded-[26px] bg-[#1c1410] shadow-lg sm:w-[300px]">
      <img
        src={event.coverImage.replace(/([?&]w=)\d+/, '$1700')}
        alt=""
        loading={eager ? 'eager' : 'lazy'}
        fetchPriority={eager ? 'high' : 'low'}
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div
        className="absolute inset-0 bg-gradient-to-t from-ink/90 via-ink/25 to-ink/10"
        aria-hidden="true"
      />
      <span className="absolute left-3 top-3 rounded-full bg-snow/95 px-2.5 py-1 text-[11px] font-extrabold tracking-wide text-ink">
        {dayStamp(event.startTime)}
      </span>
      <SaveButton
        event={event}
        className="absolute right-3 top-3 border-transparent bg-snow/95 text-ink"
      />
      <Link
        to={`/events/${event.slug}`}
        state={FROM_LIST}
        className="absolute inset-x-0 bottom-0 block p-4 text-snow"
      >
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#b5e061]">
          {event.category.name}
        </span>
        <h3 className="mt-1 line-clamp-2 text-xl font-extrabold leading-tight tracking-tight">
          {event.title}
        </h3>
        <span className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-snow/80">
          <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{d.where}</span>
        </span>
        <span className="mt-3 flex items-center justify-between">
          <span className="text-base font-extrabold">{d.price}</span>
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#fb6107]">
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </span>
      </Link>
    </article>
  );
};

const HeroSearch = () => (
  <SearchBox
    className="rounded-2xl border border-black/10 bg-cream px-4 py-3 shadow-sm transition focus-within:border-[#fb6107] focus-within:bg-white"
    inputClassName="text-base placeholder:text-black/45"
  />
);

/** The home screen's top on phones and tablets: a greeting, search and what's coming up. */
export const MobileHero: React.FC<MobileHeroProps> = ({
  events,
  city,
  firstName,
  moment,
  loading,
}) => {
  const place = city === 'All Cities' ? 'near you' : `in ${city}`;

  return (
    <div className="bg-white pb-6">
      <section className="px-4 pt-5 sm:px-6">
        <p className="text-sm font-semibold text-black/55">
          {greeting()}
          {firstName ? `, ${firstName}` : ''} 👋
        </p>
        <h1 className="mt-1 text-[30px] font-extrabold leading-[1.1] tracking-tight text-black">
          What&apos;s on <span className="text-[#fb6107]">{place}</span>?
        </h1>
        <div className="mt-4">
          <HeroSearch />
        </div>
      </section>

      <section aria-labelledby="soon-heading" className="mt-6">
        <div className="flex items-end justify-between px-4 sm:px-6">
          <h2 id="soon-heading" className="text-lg font-extrabold tracking-tight text-black">
            {moment ? moment.label : 'Coming up'}
          </h2>
          {moment ? (
            <button
              type="button"
              onClick={moment.onShow}
              className="inline-flex items-center gap-1 text-sm font-extrabold text-[#e15403]"
            >
              See {moment.count} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <a
              href="#upcoming-events"
              className="inline-flex items-center gap-1 text-sm font-extrabold text-[#e15403]"
            >
              See all <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
          )}
        </div>

        {loading ? (
          <Loading wait={false} label="Loading events…">
            <div className="mt-3 flex gap-3 overflow-hidden px-4 sm:px-6">
              {[0, 1].map((i) => (
                <Sk
                  key={i}
                  className="aspect-[4/5] w-[78%] max-w-[300px] shrink-0 rounded-[26px] sm:w-[300px]"
                />
              ))}
            </div>
          </Loading>
        ) : events.length > 0 ? (
          <div className="no-scrollbar mt-3 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 sm:scroll-px-6 sm:px-6">
            {events.map((event, i) => (
              <SoonCard key={event.id} event={event} eager={i === 0} />
            ))}
          </div>
        ) : (
          <p className="mx-4 mt-3 rounded-2xl bg-cream px-4 py-5 text-sm text-black/60 sm:mx-6">
            Nothing coming up {place} yet. Try another city, or{' '}
            <Link to="/host" className="font-extrabold text-[#e15403]">
              host something
            </Link>
            .
          </p>
        )}
      </section>
    </div>
  );
};
