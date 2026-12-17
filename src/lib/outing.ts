import type { EventDTO } from '../types/pingvite';
import { getPartOfDay, getStartHour, getWeekendDays, isInWeekend } from './dateFilter';
import {
  formatEventDate,
  formatMoney,
  getAvailability,
  getLowestPrice,
  getRemaining,
} from './format';

/** Categories that suit each kind of company, best first. */
const COMPANY = {
  friends: ['music-and-art', 'food-and-drink', 'travel-and-outdoor', 'community'],
  family: ['travel-and-outdoor', 'food-and-drink', 'community', 'education'],
  partner: ['food-and-drink', 'music-and-art', 'travel-and-outdoor'],
  colleagues: ['business', 'food-and-drink', 'education', 'community'],
  solo: ['community', 'education', 'fitness-and-health', 'travel-and-outdoor', 'business'],
};
/** Families get nothing that starts after this hour. */
const FAMILY_LATEST_START = 19;

/** Price limits per person. Each currency has its own, as prices differ by region. */
const BUDGETS = {
  free: { INR: 0, AED: 0 },
  low: { INR: 500, AED: 50 },
  mid: { INR: 1000, AED: 100 },
  high: { INR: 2500, AED: 250 },
  any: { INR: Infinity, AED: Infinity },
};

export type When = 'weekend' | 'next-weekend' | 'week' | 'any';
export type Company = keyof typeof COMPANY;
export type Budget = keyof typeof BUDGETS;

export interface OutingPlan {
  when: When;
  company: Company;
  budget: Budget;
}

export const WHEN_OPTIONS: Array<[When, string]> = [
  ['weekend', 'this weekend'],
  ['next-weekend', 'next weekend'],
  ['week', 'in the next 7 days'],
  ['any', 'any time'],
];

export const COMPANY_OPTIONS: Array<[Company, string]> = [
  ['friends', 'friends'],
  ['family', 'family'],
  ['partner', 'my partner'],
  ['colleagues', 'colleagues'],
  ['solo', 'just myself'],
];

/** Labels use the currency of the chosen city, or both when any city will do. */
export function getBudgetOptions(currency: 'INR' | 'AED' | null): Array<[Budget, string]> {
  const limit = (budget: Budget) => {
    const { INR, AED } = BUDGETS[budget];
    if (currency) return formatMoney(BUDGETS[budget][currency], currency);
    return `${formatMoney(INR, 'INR')} or ${formatMoney(AED, 'AED')}`;
  };
  return [
    ['free', 'nothing (free events)'],
    ['low', limit('low')],
    ['mid', limit('mid')],
    ['high', limit('high')],
    ['any', 'any amount'],
  ];
}

function isInTime(event: EventDTO, when: When, now: Date): boolean {
  if (when === 'any') return true;
  if (when === 'week') {
    return new Date(event.startTime).getTime() - now.getTime() <= 7 * 24 * 60 * 60 * 1000;
  }
  return isInWeekend(event, getWeekendDays(event.country, when === 'weekend' ? 0 : 1, now));
}

/**
 * Up to three suggestions. Events outside the chosen dates only fill empty
 * places, and are counted separately so the page can say so.
 */
export function planOuting(
  events: EventDTO[],
  plan: OutingPlan,
  now = new Date()
): { picks: EventDTO[]; onTime: number } {
  const categories = COMPANY[plan.company];
  const suitable = events
    .filter((event) => {
      const { price, currency } = getLowestPrice(event);
      return (
        new Date(event.startTime) > now &&
        getAvailability(event) !== 'sold-out' &&
        categories.includes(event.category.slug) &&
        price <= BUDGETS[plan.budget][currency] &&
        (plan.company !== 'family' || getStartHour(event) < FAMILY_LATEST_START)
      );
    })
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());

  const rank = (event: EventDTO) => categories.indexOf(event.category.slug);
  const onTime = suitable
    .filter((e) => isInTime(e, plan.when, now))
    .sort((a, b) => rank(a) - rank(b));
  const later = suitable.filter((e) => !onTime.includes(e));

  // Prefer a mix of categories over three of the same.
  const picks: EventDTO[] = [];
  for (const list of [onTime, later]) {
    const fresh = list.filter(
      (e, i) =>
        !picks.some((p) => p.category.slug === e.category.slug) &&
        list.findIndex((other) => other.category.slug === e.category.slug) === i
    );
    for (const event of [...fresh, ...list]) {
      if (picks.length < 3 && !picks.includes(event)) picks.push(event);
    }
  }
  return { picks, onTime: picks.filter((e) => onTime.includes(e)).length };
}

/** Why an event was suggested, such as "Sat 19 Dec, evening · ₹899 · 63 spots left". */
export function explainPick(event: EventDTO): string {
  const { weekdayShort, dayNum, monthShort } = formatEventDate(event.startTime, event.country);
  const month = monthShort[0] + monthShort.slice(1).toLowerCase();
  const { price, currency } = getLowestPrice(event);
  const spots = event.ticketTiers.reduce((sum, tier) => sum + getRemaining(tier), 0);
  return [
    `${weekdayShort} ${Number(dayNum)} ${month}, ${getPartOfDay(event).toLowerCase()}`,
    formatMoney(price, currency),
    `${spots} ${spots === 1 ? 'spot' : 'spots'} left`,
  ].join(' · ');
}

const HOUR = 60 * 60 * 1000;

/** Events that can all be attended, with an hour between them to get around. */
export function findPlanThatFits(events: EventDTO[], max: number): EventDTO[] {
  const chain: EventDTO[] = [];
  let freeFrom = 0;
  const byEnd = events
    .filter((e) => getAvailability(e) !== 'sold-out')
    .sort((a, b) => new Date(a.endTime).getTime() - new Date(b.endTime).getTime());
  for (const event of byEnd) {
    if (chain.length < max && new Date(event.startTime).getTime() >= freeFrom) {
      chain.push(event);
      freeFrom = new Date(event.endTime).getTime() + HOUR;
    }
  }
  return chain;
}
