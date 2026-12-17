import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Send } from 'lucide-react';
import { usePing } from '../context/PingContext';
import { getPartOfDay, getWeekendDays, isInWeekend, toDateKey } from '../lib/dateFilter';
import { formatEventDate, formatMoney, getAvailability, getLowestPrice } from '../lib/format';
import { FROM_LIST } from '../lib/navigation';
import { findPlanThatFits } from '../lib/outing';
import { useSessionState } from '../lib/useSessionState';
import { MAX_PING_EVENTS, type EventDTO } from '../types/pingvite';
import { Underlined } from './BrushStroke';
import { PingButton } from './PingButton';

const ALL = 'All Cities';
const WEEKS_TO_SHOW = 12;
const PER_DAY = 4;

interface Weekend {
  weeksAhead: number;
  days: string[];
  events: EventDTO[];
}

/** The weekends that have something on. All events must be in the same country. */
function getWeekends(events: EventDTO[]): Weekend[] {
  return Array.from({ length: WEEKS_TO_SHOW }, (_, weeksAhead) => {
    const days = getWeekendDays(events[0].country, weeksAhead);
    return { weeksAhead, days, events: events.filter((e) => isInWeekend(e, days)) };
  }).filter((weekend) => weekend.events.length > 0);
}

const formatDay = (key: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${key}T00:00:00Z`).toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' });

function getWeekendLabel({ weeksAhead, days }: Weekend): string {
  if (weeksAhead === 0) return 'This weekend';
  if (weeksAhead === 1) return 'Next weekend';
  return [days[1], days[2]]
    .map((day) => formatDay(day, { day: 'numeric', month: 'short' }))
    .join(' – ');
}

interface DayColumnProps {
  day: string;
  events: EventDTO[];
  /** The evening before the weekend starts. */
  isEve: boolean;
}

const DayColumn: React.FC<DayColumnProps> = ({ day, events, isEve }) => (
  <div className="min-w-0">
    <div className="flex items-center gap-3">
      {/* A small calendar page */}
      <span className="flex w-12 shrink-0 flex-col overflow-hidden rounded-xl border border-black/10 bg-white text-center">
        <span className="bg-[#7cb518] text-[10px] font-extrabold uppercase leading-5 text-black">
          {formatDay(day, { month: 'short' })}
        </span>
        <span className="text-lg font-extrabold leading-7 text-black">
          {formatDay(day, { day: 'numeric' })}
        </span>
      </span>
      <h3 className="text-lg font-extrabold text-black">
        {formatDay(day, { weekday: 'long' })}
        {isEve && ' evening'}
      </h3>
    </div>

    {events.length === 0 ? (
      <p className="mt-4 text-sm font-medium text-black/60">Nothing listed yet.</p>
    ) : (
      <ol className="ml-6 mt-1 border-l-2 border-[#7cb518]">
        {events.slice(0, PER_DAY).map((event, index) => {
          const { timeStr } = formatEventDate(event.startTime, event.country);
          const { price, currency } = getLowestPrice(event);
          const soldOut = getAvailability(event) === 'sold-out';
          const part = getPartOfDay(event);
          const isNewPart = index === 0 || getPartOfDay(events[index - 1]) !== part;
          return (
            <li key={event.id} className="relative pl-5 pt-4">
              <span
                className="absolute -left-[7px] top-[18px] h-3 w-3 rounded-full border-2 border-white bg-[#7cb518]"
                aria-hidden="true"
              />
              <p className="text-xs font-bold text-black/70">
                {timeStr}
                {isNewPart && <span className="font-medium"> · {part}</span>}
              </p>
              <div className="group relative mt-1.5 flex gap-3 rounded-2xl border border-black/10 bg-white p-2.5 transition-colors hover:border-black/30">
                <img
                  src={event.coverImage.replace(/([?&]w=)\d+/, '$1300')}
                  alt=""
                  loading="lazy"
                  className="h-20 w-20 shrink-0 rounded-xl object-cover"
                />
                <div className="flex min-w-0 flex-1 flex-col">
                  <h4 className="line-clamp-2 text-sm font-extrabold leading-snug text-black group-hover:text-[#c24700]">
                    <Link
                      to={`/events/${event.slug}`}
                      state={FROM_LIST}
                      className="after:absolute after:inset-0 after:rounded-2xl"
                    >
                      {event.title}
                    </Link>
                  </h4>
                  <div className="mt-auto flex items-center justify-between gap-2 pt-1.5">
                    <span className="text-sm font-extrabold text-black">
                      {soldOut ? 'Sold out' : formatMoney(price, currency)}
                    </span>
                    {!soldOut && <PingButton event={event} className="relative z-10" />}
                  </div>
                </div>
              </div>
            </li>
          );
        })}
        {events.length > PER_DAY && (
          <li className="pl-5 pt-3 text-xs font-bold text-black/70">
            and {events.length - PER_DAY} more in the list below
          </li>
        )}
      </ol>
    )}
  </div>
);

interface WeekendTimelineProps {
  /** Upcoming events in the chosen city, or everywhere. */
  events: EventDTO[];
  city: string;
}

/** One city's weekend, day by day. Weekend days follow the city's country. */
export const WeekendTimeline: React.FC<WeekendTimelineProps> = ({ events, city }) => {
  const { setPicks, setIsSharing } = usePing();
  const [choice, setChoice] = useSessionState<{ city: string; weeksAhead: number | null }>(
    'pingvite_weekend_v1',
    { city: '', weeksAhead: null }
  );

  // A weekend only makes sense in one place, so each city has its own.
  const cities = useMemo(() => {
    const byCity = new Map<string, EventDTO[]>();
    for (const event of events) {
      if (event.isOnline || new Date(event.startTime).getTime() < Date.now()) continue;
      byCity.set(event.city, [...(byCity.get(event.city) ?? []), event]);
    }
    return [...byCity]
      .map(([name, list]) => {
        list.sort((a, b) => a.startTime.localeCompare(b.startTime));
        const weekends = getWeekends(list);
        // Open on the first weekend with a choice of events.
        const firstBusy = weekends.findIndex((w) => w.events.length > 1);
        return { name, weekends, start: Math.max(0, firstBusy) };
      })
      .filter(({ weekends }) => weekends.length > 0)
      .sort((a, b) => a.weekends[a.start].days[1].localeCompare(b.weekends[b.start].days[1]));
  }, [events]);

  const shown =
    cities.find((c) => c.name === (city === ALL ? choice.city : city)) ??
    (city === ALL ? cities[0] : undefined);
  if (!shown) return null;

  const { weekends } = shown;
  const chosen =
    choice.city === shown.name ? weekends.findIndex((w) => w.weeksAhead === choice.weeksAhead) : -1;
  const index = chosen >= 0 ? chosen : shown.start;
  const weekend = weekends[index];
  const goTo = (next: number) =>
    setChoice({ city: shown.name, weeksAhead: weekends[next].weeksAhead });

  const fits = findPlanThatFits(weekend.events, MAX_PING_EVENTS);
  const total = fits.reduce((sum, e) => sum + getLowestPrice(e).price, 0);
  const arrowClass =
    'grid h-10 w-10 place-items-center rounded-full border border-black/15 bg-white text-black transition-colors enabled:hover:border-[#fb6107] enabled:hover:text-[#c24700] disabled:opacity-35';

  return (
    <section aria-labelledby="weekend-heading" className="bg-white py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <h2
            id="weekend-heading"
            className="text-2xl font-extrabold tracking-tight text-black sm:text-3xl"
          >
            Your <Underlined>weekend</Underlined> in {shown.name}
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Earlier weekend"
              disabled={index === 0}
              onClick={() => goTo(index - 1)}
              className={arrowClass}
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <span className="min-w-32 text-center text-sm font-extrabold" aria-live="polite">
              {getWeekendLabel(weekend)}
            </span>
            <button
              type="button"
              aria-label="Later weekend"
              disabled={index === weekends.length - 1}
              onClick={() => goTo(index + 1)}
              className={arrowClass}
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {city === ALL && cities.length > 1 && (
          <div
            role="group"
            aria-label="Choose a city"
            className="no-scrollbar -mx-4 mt-5 flex gap-2 overflow-x-auto px-4 py-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0"
          >
            {cities.map(({ name }) => (
              <button
                key={name}
                type="button"
                aria-pressed={name === shown.name}
                onClick={() => setChoice({ city: name, weeksAhead: null })}
                className={`shrink-0 rounded-full border px-4 py-2 text-xs font-bold transition-colors ${
                  name === shown.name
                    ? 'border-black bg-black text-white'
                    : 'border-black/15 bg-white text-black hover:border-[#fb6107] hover:text-[#c24700]'
                }`}
              >
                {name}
              </button>
            ))}
          </div>
        )}

        <div className="mt-7 grid grid-cols-1 gap-8 lg:grid-cols-3">
          {weekend.days.map((day, dayIndex) => (
            <DayColumn
              key={day}
              day={day}
              isEve={dayIndex === 0}
              events={weekend.events.filter(
                (e) => toDateKey(new Date(e.startTime), e.country) === day
              )}
            />
          ))}
        </div>

        {fits.length > 1 && (
          <div className="mt-8 flex flex-col gap-4 rounded-[20px] bg-[#F4F9EA] p-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm font-medium leading-relaxed text-black/80">
              <span className="block text-base font-extrabold text-black">
                You can do {fits.length === 2 ? 'both of these' : `all ${fits.length} of these`}
              </span>
              {fits.map((e) => e.title).join(', then ')}.{' '}
              {total === 0
                ? 'All free.'
                : `From ${formatMoney(total, getLowestPrice(fits[0]).currency)} each.`}
            </p>
            <button
              type="button"
              onClick={() => {
                setPicks(fits.map((e) => e.slug));
                setIsSharing(true);
              }}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#fb6107] px-6 py-3 text-sm font-extrabold text-white transition-colors hover:bg-[#e15403]"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              Ping this plan
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
