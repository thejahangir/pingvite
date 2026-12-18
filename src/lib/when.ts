import type { EventDTO } from '../types/pingvite';
import { getStartHour, getWeekendDays, isInWeekend, toDateKey } from './dateFilter';
import { formatEventDate } from './format';

export type WhenKind = 'now' | 'tonight' | 'today' | 'tomorrow' | 'week' | 'later';

/**
 * How soon an event is, in words, on the clock of the event's own city:
 * "Tonight · 7:00 PM", "Tomorrow · 10:00 AM", "Sat · 6:30 PM", or a date.
 */
export function getWhenLabel(
  event: EventDTO,
  now = new Date()
): { kind: WhenKind; short: string; full: string } {
  const start = new Date(event.startTime);
  const date = formatEventDate(event.startTime, event.country);
  const time = `${date.timeStr}${date.zoneLabel ? ` ${date.zoneLabel}` : ''}`;
  const dateText = `${date.weekdayShort}, ${date.monthShort.charAt(0)}${date.monthShort
    .slice(1)
    .toLowerCase()} ${Number(date.dayNum)}`;

  if (start <= now && new Date(event.endTime) > now) {
    return {
      kind: 'now',
      short: 'On now',
      full: `On now · until ${formatEventDate(event.endTime, event.country).timeStr}`,
    };
  }
  const day = toDateKey(start, event.country);
  const today = toDateKey(now, event.country);
  const tomorrow = toDateKey(new Date(now.getTime() + 86_400_000), event.country);
  const daysAway = (Date.parse(day) - Date.parse(today)) / 86_400_000;

  if (day === today) {
    const tonight = getStartHour(event) >= 17;
    return {
      kind: tonight ? 'tonight' : 'today',
      short: tonight ? 'Tonight' : 'Today',
      full: `${tonight ? 'Tonight' : 'Today'} · ${time}`,
    };
  }
  if (day === tomorrow) return { kind: 'tomorrow', short: 'Tomorrow', full: `Tomorrow · ${time}` };
  if (daysAway > 0 && daysAway < 7) {
    return { kind: 'week', short: date.weekdayShort, full: `${date.weekdayShort} · ${time}` };
  }
  return { kind: 'later', short: dateText, full: `${dateText} · ${time}` };
}

/** True when the event falls in the coming weekend of its own country. */
export function isThisWeekend(event: EventDTO, now = new Date()): boolean {
  return isInWeekend(event, getWeekendDays(event.country, 0, now));
}
