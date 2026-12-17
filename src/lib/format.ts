import type { CurrencyCode, EventDTO, TicketTierDTO } from '../types/pingvite';
import { REGION_TIMES } from './timezones';

export function formatMoney(amount: number, currency: CurrencyCode): string {
  if (amount === 0) return 'Free';
  if (currency === 'INR') {
    return `₹${amount.toLocaleString('en-IN')}`;
  }
  return `AED ${amount.toLocaleString('en-US')}`;
}

export function getRemaining(tier: TicketTierDTO): number {
  return Math.max(0, tier.totalQuantity - tier.soldQuantity);
}

export type EventAvailability = 'sold-out' | 'selling-fast' | 'available';

/** How much of the event has sold, from 0 to 1. */
export function getSoldShare(event: EventDTO): number {
  const total = event.ticketTiers.reduce((sum, t) => sum + t.totalQuantity, 0);
  const remaining = event.ticketTiers.reduce((sum, t) => sum + getRemaining(t), 0);
  return total === 0 ? 1 : (total - remaining) / total;
}

export function getAvailability(event: EventDTO): EventAvailability {
  const sold = getSoldShare(event);
  if (sold >= 1) return 'sold-out';
  return sold >= 0.8 ? 'selling-fast' : 'available';
}

/** The lowest price still on sale, or the lowest overall once sold out. */
export function getLowestPrice(event: EventDTO): { price: number; currency: CurrencyCode } {
  if (!event.ticketTiers.length) {
    return { price: 0, currency: event.country === 'India' ? 'INR' : 'AED' };
  }
  const onSale = event.ticketTiers.filter((t) => getRemaining(t) > 0);
  const sorted = [...(onSale.length > 0 ? onSale : event.ticketTiers)].sort((a, b) => a.price - b.price);
  return { price: sorted[0].price, currency: sorted[0].currency };
}

/** Formats a time as it reads on the clock in the event's country. */
export function formatEventDate(
  iso: string,
  country?: string
): {
  monthShort: string;
  dayNum: string;
  weekdayShort: string;
  fullDate: string;
  timeStr: string;
  /** Timezone abbreviation, or empty when the country is unknown. */
  zoneLabel: string;
} {
  const date = new Date(iso);
  const region = country ? REGION_TIMES[country] : undefined;
  const timeZone = region?.zone;
  const monthShort = date.toLocaleDateString('en-US', { month: 'short', timeZone }).toUpperCase();
  const dayNum = date.toLocaleDateString('en-US', { day: '2-digit', timeZone });
  const weekdayShort = date.toLocaleDateString('en-US', { weekday: 'short', timeZone });
  const fullDate = date.toLocaleDateString('en-US', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone,
  });
  const timeStr = date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
  });

  return { monthShort, dayNum, weekdayShort, fullDate, timeStr, zoneLabel: region?.label ?? '' };
}

/** One-line date, place and price for event teasers. */
export function describeEvent(event: EventDTO): { when: string; where: string; price: string } {
  const date = formatEventDate(event.startTime, event.country);
  const { price, currency } = getLowestPrice(event);
  return {
    when: `${date.fullDate} · ${date.timeStr} ${date.zoneLabel}`.trim(),
    where: event.isOnline ? 'Online' : `${event.venue}, ${event.city}`,
    price: price === 0 ? 'Free' : `From ${formatMoney(price, currency)}`,
  };
}

export function buildGoogleCalendarUrl(event: EventDTO): string {
  const toGcal = (iso: string) =>
    new Date(iso).toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${toGcal(event.startTime)}/${toGcal(event.endTime)}`,
    details: `${event.description}\n\nBooked via Pingvite (pingvite.in)`,
    location: event.isOnline ? event.onlineUrl || 'Online Event' : `${event.venue}, ${event.city}`,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
