import type { EventDTO } from '../types/pingvite';
import { REGION_TIMES } from './timezones';

/** Dates are YYYY-MM-DD strings, which sort and compare correctly as text. */
export type DateFilter = 'any' | 'today' | 'weekend' | 'month' | { on: string };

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

/** Friday to Sunday: the current weekend if it has started, else the next one. */
function getWeekend(today: string): [string, string] {
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const daysToSunday = (7 - weekday) % 7;
  const sunday = addDays(today, daysToSunday);
  return [daysToSunday <= 2 ? today : addDays(sunday, -2), sunday];
}

/** Compares calendar dates in the event's own country. */
export function matchesDateFilter(event: EventDTO, filter: DateFilter, now = new Date()): boolean {
  if (filter === 'any') return true;
  const day = toDateKey(new Date(event.startTime), event.country);
  if (typeof filter === 'object') return day === filter.on;

  const today = toDateKey(now, event.country);
  if (filter === 'today') return day === today;
  if (filter === 'month') return day >= today && day.slice(0, 7) === today.slice(0, 7);
  const [start, end] = getWeekend(today);
  return day >= start && day <= end;
}
