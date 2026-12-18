import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, Map as MapIcon, MapPin } from 'lucide-react';
import type { EventDTO } from '../types/pingvite';
import { describeEvent } from '../lib/format';
import { FROM_LIST } from '../lib/navigation';
import { getWhenLabel, isThisWeekend } from '../lib/when';
import { BrushStroke } from './BrushStroke';
import { MobileSearch } from './MobileSearch';
import { HeroSkeleton } from './Skeleton';

/** How long each event stays on screen before the next one slides in. */
const SLIDE_MS = 7000;

const WIDTHS = [800, 1400, 2000, 2600];

/** Offers Unsplash photos at several sizes; other image URLs are used as they are. */
function getSrcSet(url: string): string | undefined {
  if (!url.includes('images.unsplash.com') || !/[?&]w=\d+/.test(url)) return undefined;
  return WIDTHS.map((w) => `${url.replace(/([?&]w=)\d+/, `$1${w}`)} ${w}w`).join(', ');
}

interface HeroBannerProps {
  /** Up to three events. The visitor picks which one fills the background. */
  events: EventDTO[];
  eventCount: number;
  cityCount: number;
  /** What is on soon, such as "Tonight in Mumbai", with a way to list it. */
  moment?: { label: string; count: number; onShow: () => void };
  /** Events are still on their way: show the hero's shape instead. */
  loading?: boolean;
}

/** "Tonight in Mumbai", "This weekend in Dubai", or why the event is in the banner. */
function cardKicker(event: EventDTO): string {
  const when = getWhenLabel(event);
  const place = event.isOnline ? 'online' : `in ${event.city}`;
  if (when.kind === 'now') return `On now ${place}`;
  if (when.kind === 'tonight' || when.kind === 'today' || when.kind === 'tomorrow') {
    return `${when.short} ${place}`;
  }
  if (isThisWeekend(event)) return `This weekend ${place}`;
  return event.isFeatured ? `Featured in ${event.category.name}` : event.category.name;
}

export const HeroBanner: React.FC<HeroBannerProps> = ({
  events,
  eventCount,
  cityCount,
  moment,
  loading,
}) => {
  const [activeId, setActiveId] = useState<string | null>(null);
  const active = events.find((e) => e.id === activeId) ?? events[0];
  const activeIndex = events.indexOf(active);

  // Slides advance on their own, unless the visitor's device asks for less motion.
  const [playing] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const held = hovered || focused;
  const showNext = () => setActiveId(events[(activeIndex + 1) % events.length].id);

  // Until the real events arrive (the built-in samples may all be over).
  if (loading) return <HeroSkeleton />;

  return (
    <section className="relative isolate w-full overflow-hidden bg-[#1c1410] text-snow">
      {/* Sweeps softly until the photo arrives, then the photo covers it. */}
      <div className="skeleton-dark absolute inset-0 -z-30 !bg-transparent" aria-hidden="true" />
      {/* Full-width background */}
      {events.map((event, index) => (
        <img
          key={event.id}
          src={event.coverImage}
          srcSet={getSrcSet(event.coverImage)}
          sizes="100vw"
          alt=""
          fetchPriority={index === 0 ? 'high' : 'low'}
          className={`absolute inset-0 -z-20 h-full w-full object-cover transition-opacity duration-700 motion-reduce:transition-none ${
            event.id === active?.id ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ))}
      <div
        className="absolute inset-0 -z-10 bg-ink/55 lg:bg-transparent lg:bg-gradient-to-r lg:from-ink/90 lg:via-ink/60 lg:to-ink/20"
        aria-hidden="true"
      />

      {/* Boxed content */}
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:min-h-[600px] lg:grid-cols-12 lg:items-center lg:px-8">
        <div className="lg:col-span-7">
          {moment && (
            <button
              type="button"
              onClick={moment.onShow}
              className="mb-5 inline-flex items-center gap-2 rounded-full bg-snow/15 py-1.5 pl-2.5 pr-3.5 text-xs font-bold text-snow ring-1 ring-snow/25 backdrop-blur-sm transition hover:bg-snow/25 sm:text-sm"
            >
              <span className="h-2 w-2 rounded-full bg-[#7cb518]" aria-hidden="true" />
              {moment.label} · {moment.count} {moment.count === 1 ? 'event' : 'events'}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          <h1 className="text-[40px] font-extrabold leading-[1.08] tracking-tight sm:text-6xl lg:text-[68px]">
            Discover <span className="whitespace-nowrap">moments worth</span>{' '}
            <span className="whitespace-nowrap">
              <span className="relative inline-block">
                showing up for
                <BrushStroke className="-bottom-2 h-2.5 sm:-bottom-3 sm:h-3" />
              </span>
              .
            </span>
          </h1>
          <p className="mt-7 max-w-xl text-base leading-relaxed text-snow/90 sm:mt-9 sm:text-lg">
            Concerts, supper clubs, workshops and weekend escapes across India and the Middle East.
            Find your next plan and get your QR ticket in seconds.
          </p>

          <div className="mt-7 lg:hidden">
            <MobileSearch />
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-3.5">
            <a
              href="#upcoming-events"
              className="inline-flex items-center gap-2 rounded-full bg-[#fb6107] px-7 py-4 text-sm font-extrabold text-snow transition hover:bg-[#e15403]"
            >
              Find events
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
            <Link
              to="/host"
              className="inline-flex items-center rounded-full border-2 border-snow/70 px-7 py-3.5 text-sm font-extrabold text-snow transition hover:border-snow hover:bg-snow hover:text-ink"
            >
              Host an event
            </Link>
          </div>

          {cityCount > 0 && (
            <p className="mt-6 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm font-semibold text-snow/90">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#7cb518] ring-4 ring-[#7cb518]/35"
                aria-hidden="true"
              />
              <span>
                {eventCount} events live in {cityCount} {cityCount === 1 ? 'city' : 'cities'} right
                now
              </span>
              <Link
                to="/explore?view=map"
                className="inline-flex items-center gap-1 font-extrabold text-snow underline decoration-[#7cb518] decoration-2 underline-offset-4 hover:decoration-snow"
              >
                <MapIcon className="h-4 w-4" aria-hidden="true" />
                See the map
              </Link>
            </p>
          )}
        </div>

        {active && (
          <div
            className="relative w-full max-w-xl overflow-hidden rounded-[24px] bg-white p-5 text-black shadow-2xl sm:p-6 lg:col-span-5 lg:ml-auto lg:max-w-[400px]"
            onPointerEnter={(e) => e.pointerType === 'mouse' && setHovered(true)}
            onPointerLeave={() => setHovered(false)}
            onFocus={(e) => setFocused(e.target.matches(':focus-visible'))}
            onBlur={() => setFocused(false)}
          >
            {/* All slides share one grid cell, so the card keeps the height of the tallest. */}
            <div
              className="-mx-5 grid grid-cols-1 sm:-mx-6"
              aria-live={playing && !held ? 'off' : 'polite'}
            >
              {events.map((event, index) => {
                const details = describeEvent(event);
                const offset = (index - activeIndex + events.length) % events.length;
                // The next event waits on the right; the previous one has left to the left.
                const position =
                  offset === 0
                    ? 'visible translate-x-0 opacity-100'
                    : offset === events.length - 1
                      ? 'invisible -translate-x-full opacity-0'
                      : 'invisible translate-x-full opacity-0';
                return (
                  <div
                    key={event.id}
                    className={`col-start-1 row-start-1 flex min-w-0 flex-col px-5 transition-all duration-700 ease-out motion-reduce:transition-none sm:px-6 ${position}`}
                  >
                    <span className="text-xs font-bold text-olive">{cardKicker(event)}</span>
                    <h2 className="mt-1.5 line-clamp-2 text-xl font-extrabold leading-snug tracking-tight">
                      {event.title}
                    </h2>
                    <div className="mt-3 flex flex-col gap-1.5 text-sm font-medium text-black/75">
                      <span className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 shrink-0 text-[#fb6107]" aria-hidden="true" />
                        {details.when}
                      </span>
                      <span className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 shrink-0 text-[#fb6107]" aria-hidden="true" />
                        <span className="truncate">{details.where}</span>
                      </span>
                    </div>
                    <div className="mt-auto flex items-center justify-between gap-4 pt-4">
                      <span className="text-lg font-extrabold">{details.price}</span>
                      <Link
                        to={`/events/${event.slug}`}
                        state={FROM_LIST}
                        className="inline-flex items-center gap-1.5 rounded-full bg-black px-5 py-2.5 text-sm font-extrabold text-white transition-colors hover:bg-[#fb6107] hover:text-snow"
                      >
                        View event
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>

            {events.length > 1 && (
              <div
                role="group"
                aria-label="Choose a featured event"
                className="mt-5 grid grid-cols-3 gap-2.5 border-t border-black/10 pt-5"
              >
                {events.map((event) => {
                  const isActive = event.id === active.id;
                  return (
                    <button
                      key={event.id}
                      type="button"
                      aria-pressed={isActive}
                      aria-label={event.title}
                      title={event.title}
                      onClick={() => setActiveId(event.id)}
                      className={`relative h-16 overflow-hidden rounded-xl outline outline-offset-2 transition focus-visible:outline-2 focus-visible:outline-black ${
                        isActive
                          ? 'outline-2 outline-[#7cb518]'
                          : 'outline-0 outline-transparent hover:opacity-80'
                      }`}
                    >
                      <img
                        src={event.coverImage.replace(/([?&]w=)\d+/, '$1300')}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                      {/* Fills up while the event is showing; the next one follows when full. */}
                      {isActive && playing && (
                        <span className="absolute inset-x-0 bottom-0 h-1 bg-ink/50">
                          <span
                            className="hero-progress block h-full origin-left bg-[#7cb518]"
                            style={{
                              animationDuration: `${SLIDE_MS}ms`,
                              animationPlayState: held ? 'paused' : 'running',
                            }}
                            onAnimationEnd={showNext}
                          />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
