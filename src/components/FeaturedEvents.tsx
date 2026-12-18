import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, MapPin, Star } from 'lucide-react';
import type { EventDTO } from '../types/pingvite';
import { describeEvent } from '../lib/format';
import { FROM_LIST } from '../lib/navigation';
import { Underlined } from './BrushStroke';
import { PingButton } from './PingButton';
import { SaveButton } from './SaveButton';
import { StoryBubbles } from './FeaturedStories';
import { Loading, Sk } from './Skeleton';

const LeadCard: React.FC<{ event: EventDTO; wide: boolean }> = ({ event, wide }) => {
  const { when, where, price } = describeEvent(event);
  return (
    <div className={`relative flex ${wide ? 'lg:col-span-5' : 'lg:col-span-3'}`}>
      <Link
        to={`/events/${event.slug}`}
        state={FROM_LIST}
        className={`group relative flex w-full min-h-[380px] items-end overflow-hidden rounded-[24px] bg-ink shadow-editorial sm:min-h-[440px]`}
      >
        <img
          src={event.coverImage}
          alt=""
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink/90 via-ink/45 to-transparent" />
        <div className="relative w-full p-5 text-snow sm:p-8">
          <span className="inline-block rounded-full bg-white px-3 py-1 text-xs font-bold text-olive">
            {event.category.name}
          </span>
          <h3 className="mt-3 max-w-xl text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">
            {event.title}
          </h3>
          <p className="mt-2 line-clamp-2 max-w-xl text-sm text-snow/90">{event.description}</p>
          <div className="mt-4 flex flex-col gap-1.5 text-sm font-semibold">
            <span className="flex items-center gap-2">
              <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
              {when}
            </span>
            <span className="flex items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="line-clamp-1">{where}</span>
            </span>
          </div>
          <div className="mt-5 flex items-center justify-between gap-4">
            <span className="text-lg font-extrabold">{price}</span>
            <span className="inline-flex items-center gap-2 rounded-full bg-[#fb6107] px-5 py-2.5 text-sm font-extrabold transition group-hover:bg-[#e15403]">
              View event
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
        </div>
      </Link>
      <div className="absolute right-5 top-5 flex gap-1.5">
        <SaveButton event={event} />
        <PingButton event={event} />
      </div>
    </div>
  );
};

const CompactCard: React.FC<{ event: EventDTO }> = ({ event }) => {
  const { when, price } = describeEvent(event);
  return (
    <div className="relative flex flex-auto">
      <Link
        to={`/events/${event.slug}`}
        state={FROM_LIST}
        className="group flex min-h-[128px] w-full overflow-hidden rounded-[20px] border border-black/10 bg-white shadow-editorial transition-shadow hover:shadow-editorial-hover"
      >
        <div className="relative w-28 shrink-0 overflow-hidden bg-cream sm:w-40">
          <img
            src={event.coverImage}
            alt=""
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-center p-4">
          <span className="text-xs font-bold text-olive">{event.category.name}</span>
          <h3 className="mt-1 line-clamp-2 shrink-0 text-base font-extrabold leading-snug text-black transition group-hover:text-[#fb6107]">
            {event.title}
          </h3>
          <p className="mt-1 truncate text-xs font-medium text-black/65">{when}</p>
          <div className="mt-1 flex items-center justify-between gap-3 text-xs">
            <span className="truncate font-medium text-black/65">
              {event.isOnline ? 'Online' : event.city}
            </span>
            <span className="shrink-0 text-sm font-extrabold text-black">{price}</span>
          </div>
        </div>
      </Link>
      <div className="absolute bottom-3 left-3 flex gap-1.5">
        <SaveButton event={event} />
        <PingButton event={event} />
      </div>
    </div>
  );
};

interface FeaturedEventsProps {
  events: EventDTO[];
  /** How many events the "View all" page lists. */
  totalCount: number;
  /** Every featured event, for the stories on phones. */
  stories: EventDTO[];
  /** Events are still on their way: show the section's shape. */
  loading?: boolean;
}

/** Hand-picked events: one lead story with up to three beside it. */
export const FeaturedEvents: React.FC<FeaturedEventsProps> = ({
  events,
  totalCount,
  stories,
  loading,
}) => {
  const [lead, ...rest] = events;
  if (loading) return <FeaturedSkeleton />;
  if (!lead) return null;

  return (
    <section aria-labelledby="featured-heading" className="bg-white py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fbb02d]/20 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-black">
              <Star className="h-3 w-3 text-[#fb6107]" aria-hidden="true" />
              Curated picks
            </span>
            <h2
              id="featured-heading"
              className="mt-2 text-2xl font-extrabold tracking-tight text-black sm:text-3xl"
            >
              Featured <Underlined>Events</Underlined>
            </h2>
          </div>
          <Link
            to="/explore?featured=1"
            aria-label={`View all ${totalCount} featured events`}
            className="inline-flex shrink-0 items-center gap-1 py-1 text-sm font-bold text-[#fb6107] hover:underline"
          >
            View all ({totalCount})
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <StoryBubbles events={stories} />
        <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-5">
          <LeadCard event={lead} wide={rest.length === 0} />
          {rest.length > 0 && (
            <div className="flex flex-col gap-5 lg:col-span-2">
              {rest.map((event) => (
                <CompactCard key={event.id} event={event} />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

/** Featured while events load: the same heading, then the cards' shapes. */
const FeaturedSkeleton: React.FC = () => (
  <section className="bg-white py-12">
    <Loading className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8" label="Loading featured events…">
      <Sk className="h-6 w-28 rounded-full" />
      <Sk className="mt-3 h-8 w-64 rounded-xl" />
      <div className="mt-5 flex gap-3.5 overflow-hidden lg:hidden">
        {[0, 1, 2, 3, 4].map((i) => (
          <Sk key={i} className="h-[68px] w-[68px] shrink-0 rounded-full" />
        ))}
      </div>
      <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-5">
        <Sk className="h-[360px] rounded-[24px] lg:col-span-3 lg:h-auto lg:min-h-[420px]" />
        <div className="flex flex-col gap-5 lg:col-span-2">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="flex overflow-hidden rounded-[22px] border border-black/10 bg-white"
            >
              <Sk className="h-[128px] w-40 shrink-0 rounded-none" />
              <div className="flex-1 space-y-2.5 p-4">
                <Sk className="h-3 w-20 rounded-full" />
                <Sk className="h-5 w-[85%] rounded-lg" />
                <Sk className="h-3 w-1/2 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </Loading>
  </section>
);
