import type {
  CelebrationDTO,
  CelebrationInput,
  CelebrationView,
  RsvpResponse,
} from '../types/pingvite';
import { createLocalList } from './localList';

async function request<T>(
  path: string,
  init: { method?: string; body?: unknown; token?: string } = {}
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/celebrations${path}`, {
      method: init.method ?? (init.body ? 'POST' : 'GET'),
      headers: {
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init.token ? { 'X-Manage-Token': init.token } : {}),
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
    });
  } catch {
    throw new Error('We could not reach Pingvite. Check your connection and try again.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) {
    const err = new Error(data?.error ?? 'Something went wrong. Please try again.');
    (err as Error & { status?: number }).status = res.status;
    throw err;
  }
  return data as T;
}

export const createCelebration = (input: CelebrationInput) =>
  request<CelebrationView & { manageToken: string }>('', { body: input });

export const fetchCelebration = (slug: string, opts: { token?: string; guestKey?: string } = {}) =>
  request<CelebrationView>(
    `/${encodeURIComponent(slug)}${opts.guestKey ? `?guestKey=${encodeURIComponent(opts.guestKey)}` : ''}`,
    { token: opts.token }
  );

export const updateCelebration = (slug: string, token: string, input: CelebrationInput) =>
  request<CelebrationView>(`/${encodeURIComponent(slug)}`, { method: 'PATCH', body: input, token });

export const setCelebrationStatus = (slug: string, token: string, status: 'active' | 'cancelled') =>
  request<CelebrationView>(`/${encodeURIComponent(slug)}`, {
    method: 'PATCH',
    body: { status },
    token,
  });

export const replyToCelebration = (
  slug: string,
  reply: { guestKey: string; name: string; response: RsvpResponse; guests: number; note: string }
) => request<CelebrationView>(`/${encodeURIComponent(slug)}`, { body: reply });

/* ---------- Remembered in this browser ---------- */

/** Celebrations hosted from this browser, with the secret key that manages each. */
export interface HostedCelebration {
  slug: string;
  token: string;
  title: string;
  occasion: string;
  startsAt: string;
  photoUrl: string;
}
const hostedList = createLocalList('pingvite_celebrations_v1', 50);
const HOSTED_KEY = 'pingvite_celebration_keys_v1';

function readHosted(): Record<string, HostedCelebration> {
  try {
    return JSON.parse(localStorage.getItem(HOSTED_KEY) ?? '{}');
  } catch {
    return {};
  }
}

export const hostedCelebrations = {
  /** Newest first. */
  use(): HostedCelebration[] {
    const slugs = hostedList.use();
    const all = readHosted();
    return slugs.map((s) => all[s]).filter(Boolean);
  },
  get: (slug: string): HostedCelebration | undefined => readHosted()[slug],
  save(entry: HostedCelebration) {
    try {
      localStorage.setItem(HOSTED_KEY, JSON.stringify({ ...readHosted(), [entry.slug]: entry }));
    } catch {
      // The host link still works; only this list forgets it.
    }
    hostedList.remove(entry.slug);
    hostedList.add(entry.slug);
  },
};

/** One random key per browser, so a guest can change their reply. */
export function guestKey(): string {
  const KEY = 'pingvite_guest_key_v1';
  try {
    let key = localStorage.getItem(KEY);
    if (!key) {
      key = crypto.randomUUID().replace(/-/g, '');
      localStorage.setItem(KEY, key);
    }
    return key;
  } catch {
    return crypto.randomUUID().replace(/-/g, '');
  }
}

const NAME_KEY = 'pingvite_guest_name_v1';
export const readGuestName = () => {
  try {
    return localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
};
export const rememberGuestName = (name: string) => {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    // Only the pre-filled name is lost.
  }
};

/* ---------- Dates, shown in the host's time zone ---------- */

export const deviceTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

/** The parts of a wall-clock time in a zone, for building ISO times. */
function zoneOffsetMinutes(at: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(at);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
    get('second')
  );
  return (asUtc - at.getTime()) / 60000;
}

/** "2027-01-16T19:30" in a zone, to an ISO time. */
export function localInputToIso(value: string, timeZone: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!m) return null;
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  const offset = zoneOffsetMinutes(new Date(guess), timeZone);
  const at = new Date(guess - offset * 60000);
  // Around a clock change the first guess can be an hour out.
  const corrected = zoneOffsetMinutes(at, timeZone);
  return new Date(guess - corrected * 60000).toISOString();
}

/** An ISO time back to the "2027-01-16T19:30" a date input shows, in a zone. */
export function isoToLocalInput(iso: string | null, timeZone: string): string {
  if (!iso) return '';
  const at = new Date(iso);
  const shifted = new Date(at.getTime() + zoneOffsetMinutes(at, timeZone) * 60000);
  return shifted.toISOString().slice(0, 16);
}

export function formatCelebrationDate(c: Pick<CelebrationDTO, 'startsAt' | 'endsAt' | 'timeZone'>) {
  const start = new Date(c.startsAt);
  const day = new Intl.DateTimeFormat('en-GB', {
    timeZone: c.timeZone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(start);
  const time = (d: Date) =>
    new Intl.DateTimeFormat('en-US', {
      timeZone: c.timeZone,
      hour: 'numeric',
      minute: '2-digit',
    }).format(d);
  const zone =
    // en-IN names the zones our hosts use: IST, GST (Gulf), else GMT+3.
    new Intl.DateTimeFormat('en-IN', { timeZone: c.timeZone, timeZoneName: 'short' })
      .formatToParts(start)
      .find((p) => p.type === 'timeZoneName')?.value ?? '';
  const times = c.endsAt ? `${time(start)} – ${time(new Date(c.endsAt))}` : time(start);
  return {
    day,
    times,
    zone, // Compare the clock, not the name: Asia/Calcutta and Asia/Kolkata are the same zone.
    sameZoneAsDevice:
      c.timeZone === deviceTimeZone() ||
      zoneOffsetMinutes(start, c.timeZone) === -start.getTimezoneOffset(),
  };
}

/** "in 12 days", "tomorrow", "today", or null once it is over. */
export function countdown(startsAt: string, endsAt: string | null, now = Date.now()) {
  const start = new Date(startsAt).getTime();
  const end = endsAt ? new Date(endsAt).getTime() : start + 4 * 3600_000;
  if (now > end) return null;
  if (now >= start) return 'Happening now';
  const days = Math.floor((start - now) / 86_400_000);
  const hours = Math.round((start - now) / 3_600_000);
  if (hours < 1) return 'Starting soon';
  if (hours < 24) return `In ${hours} hour${hours === 1 ? '' : 's'}`;
  if (days === 1) return 'Tomorrow';
  return `In ${days} days`;
}

/* ---------- Links ---------- */

export const celebrationUrl = (slug: string) => `${window.location.origin}/celebrate/${slug}`;
/** The key goes after #, so it never reaches a server log or another site. */
export const hostUrl = (slug: string, token: string) => `${celebrationUrl(slug)}#host=${token}`;

export const whatsappUrl = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

export const mapsUrl = (c: Pick<CelebrationDTO, 'mapUrl' | 'venue'>) =>
  c.mapUrl ?? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.venue)}`;

const calendarStamp = (iso: string) => iso.replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const endOf = (c: Pick<CelebrationDTO, 'startsAt' | 'endsAt'>) =>
  c.endsAt ?? new Date(new Date(c.startsAt).getTime() + 3 * 3600_000).toISOString();
const where = (c: CelebrationDTO) => (c.isOnline ? (c.onlineUrl ?? 'Online') : c.venue);

export function googleCalendarUrl(c: CelebrationDTO) {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: c.title,
    dates: `${calendarStamp(c.startsAt)}/${calendarStamp(endOf(c))}`,
    details: `${c.message}\n\n${celebrationUrl(c.slug)}`,
    location: where(c),
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

/** An .ics file for Apple Calendar, Outlook and others. */
export function downloadIcs(c: CelebrationDTO) {
  const esc = (s: string) => s.replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Pingvite//Celebrations//EN',
    'BEGIN:VEVENT',
    `UID:${c.slug}@pingvite.in`,
    `DTSTAMP:${calendarStamp(new Date().toISOString())}`,
    `DTSTART:${calendarStamp(c.startsAt)}`,
    `DTEND:${calendarStamp(endOf(c))}`,
    `SUMMARY:${esc(c.title)}`,
    `DESCRIPTION:${esc(`${c.message}\n\n${celebrationUrl(c.slug)}`)}`,
    `LOCATION:${esc(where(c))}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `${c.slug}.ics` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ---------- Card fonts, loaded only where cards appear ---------- */

let fontsRequested = false;
export function loadCardFonts() {
  if (fontsRequested || typeof document === 'undefined') return;
  fontsRequested = true;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href =
    'https://fonts.googleapis.com/css2?family=Dancing+Script:wght@600;700&family=Playfair+Display:ital,wght@0,600;0,700;1,600&display=swap';
  document.head.appendChild(link);
}
