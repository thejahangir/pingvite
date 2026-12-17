import type { EventDTO } from '../types/pingvite';
import { REGION_TIMES } from './timezones';

/** Dates are YYYY-MM-DD strings, which sort and compare correctly as text. */
export type DateFilter = 'any' | 'today' | 'weekend' | 'month' | { on: string };

/** Reads a date filter from the URL; anything unknown means any date. */
export function parseDateFilter(param: string | null): DateFilter {
  if (param === 'today' || param === 'weekend' || param === 'month') return param;
  if (param && /^\d{4}-\d{2}-\d{2}$/.test(param) && !Number.isNaN(Date.parse(param))) {
    return { on: param };
  }
  return 'any';
}

export function dateFilterToParam(filter: DateFilter): string | null {
  if (typeof filter === 'object') return filter.on;
  return filter === 'any' ? null : filter;
}

export function toDateKey(date: Date, country?: string): string {
  return date.toLocaleDateString('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: country ? REGION_TIMES[country]?.zone : undefined,
  });
}

function addDays(key: string, days: number): string {
  const date = new Date(`${key}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Countries whose weekend is Friday and Saturday. Elsewhere it is Saturday and Sunday. */
const FRIDAY_SATURDAY = ['Saudi Arabia', 'Qatar', 'Kuwait', 'Bahrain', 'Oman', 'Jordan'];
/** The evening before the weekend counts as part of it from this hour. */
const EVENING_STARTS = 17;

/**
 * The evening before, then the two days off, as date keys. This is the current
 * weekend until it ends; weeksAhead moves on from there.
 */
export function getWeekendDays(country: string, weeksAhead = 0, now = new Date()): string[] {
  const today = toDateKey(now, country);
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const lastWeekday = FRIDAY_SATURDAY.includes(country) ? 6 : 0;
  const last = addDays(today, ((lastWeekday - weekday + 7) % 7) + weeksAhead * 7);
  return [addDays(last, -2), addDays(last, -1), last];
}

/** The hour an event starts, on the clock in its own country. */
export function getStartHour(event: EventDTO): number {
  return Number(
    new Date(event.startTime).toLocaleString('en-GB', {
      hour: '2-digit',
      hourCycle: 'h23',
      timeZone: REGION_TIMES[event.country]?.zone,
    })
  );
}

export function getPartOfDay(event: EventDTO): 'Morning' | 'Afternoon' | 'Evening' {
  const hour = getStartHour(event);
  if (hour < 12) return 'Morning';
  return hour < EVENING_STARTS ? 'Afternoon' : 'Evening';
}

export function isInWeekend(event: EventDTO, days: string[]): boolean {
  const index = days.indexOf(toDateKey(new Date(event.startTime), event.country));
  return index > 0 || (index === 0 && getStartHour(event) >= EVENING_STARTS);
}

/** Compares calendar dates in the event's own country. */
export function matchesDateFilter(event: EventDTO, filter: DateFilter, now = new Date()): boolean {
  if (filter === 'any') return true;
  const day = toDateKey(new Date(event.startTime), event.country);
  if (typeof filter === 'object') return day === filter.on;

  const today = toDateKey(now, event.country);
  if (filter === 'today') return day === today;
  if (filter === 'month') return day >= today && day.slice(0, 7) === today.slice(0, 7);
  return isInWeekend(event, getWeekendDays(event.country, 0, now));
}
