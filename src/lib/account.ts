import type { EventDTO } from '../types/pingvite';
import type { UserProfile } from '../context/PingviteContext';

/**
 * Events this person organises. Until there are logins, a new organiser sees
 * three sample events so the dashboard is not empty.
 */
export function hostedEventsFor(events: EventDTO[], user: UserProfile) {
  const mine = events.filter((e) => e.organizerId === user.id || e.organizer.email === user.email);
  return { events: mine.length > 0 ? mine : events.slice(0, 3), sample: mine.length === 0 };
}

/** Tickets sold and money taken across events, per currency. */
export function salesFor(events: EventDTO[]) {
  let sold = 0;
  let capacity = 0;
  const revenue: Partial<Record<string, number>> = {};
  for (const ev of events) {
    for (const tier of ev.ticketTiers) {
      sold += tier.soldQuantity;
      capacity += tier.totalQuantity;
      revenue[tier.currency] = (revenue[tier.currency] ?? 0) + tier.soldQuantity * tier.price;
    }
  }
  return { sold, capacity, revenue };
}

export function greeting(now = new Date()) {
  const h = now.getHours();
  if (h < 5) return 'Up late';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

/** The steps that make a profile complete, for the progress card. */
export function profileChecklist(user: UserProfile) {
  return [
    { id: 'photo', label: 'Add a profile photo', done: Boolean(user.avatarUrl) },
    { id: 'phone', label: 'Add your phone number', done: Boolean(user.phone) },
    { id: 'city', label: 'Choose your home city', done: Boolean(user.homeCity) },
    {
      id: 'interests',
      label: 'Pick what you love',
      done: (user.interests?.length ?? 0) > 0,
    },
  ];
}

export const PHONE_CODES = [
  { value: '+91', label: '+91', hint: 'India' },
  { value: '+971', label: '+971', hint: 'UAE' },
  { value: '+966', label: '+966', hint: 'Saudi Arabia' },
  { value: '+974', label: '+974', hint: 'Qatar' },
  { value: '+965', label: '+965', hint: 'Kuwait' },
  { value: '+973', label: '+973', hint: 'Bahrain' },
  { value: '+968', label: '+968', hint: 'Oman' },
  { value: '+962', label: '+962', hint: 'Jordan' },
] as const;

/** Digits only, 7 to 12 of them, after the dialling code. */
export const isValidPhone = (digits: string) => /^\d{7,12}$/.test(digits);
