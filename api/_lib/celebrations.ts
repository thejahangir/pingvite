import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Celebration, CelebrationRsvp, PrismaClient } from '@prisma/client';
import {
  CARD_FONTS,
  CARD_LAYOUTS,
  OCCASION_IDS,
  type CelebrationDTO,
  type CelebrationInput,
  type CelebrationRsvpDTO,
  type CelebrationView,
  type RsvpResponse,
} from '../../src/types/pingvite.js';

/** Replies one celebration can take; a large wedding fits, a spam run does not. */
export const MAX_RSVPS = 500;
/** Most people one reply can bring, the guest included. */
export const MAX_PARTY = 10;

export class InputError extends Error {}

const text = (value: unknown, field: string, max: number, required = false): string => {
  if (value == null || value === '') {
    if (required) throw new InputError(`Please add ${field}.`);
    return '';
  }
  if (typeof value !== 'string') throw new InputError(`Please check ${field}.`);
  const clean = value.replace(/\r\n/g, '\n').trim();
  if (required && !clean) throw new InputError(`Please add ${field}.`);
  if (clean.length > max) throw new InputError(`Please keep ${field} under ${max} characters.`);
  return clean;
};

const date = (value: unknown, field: string, required = false): Date | null => {
  if (value == null || value === '') {
    if (required) throw new InputError(`Please choose ${field}.`);
    return null;
  }
  const d = typeof value === 'string' ? new Date(value) : null;
  if (!d || Number.isNaN(d.getTime())) throw new InputError(`Please check ${field}.`);
  return d;
};

const link = (value: unknown, field: string): string | null => {
  const raw = text(value, field, 500);
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error();
    return url.toString();
  } catch {
    throw new InputError(`Please check ${field}: it should start with https://`);
  }
};

/** Card photos may come from our own picks or the host's upload, nowhere else. */
function photo(value: unknown): string {
  const raw = link(value, 'the card photo');
  if (!raw) throw new InputError('Please choose a photo for the card.');
  const host = new URL(raw).hostname;
  const storage = process.env.SUPABASE_URL ? new URL(process.env.SUPABASE_URL).hostname : null;
  if (host !== 'images.unsplash.com' && host !== storage) {
    throw new InputError('Please choose one of our photos or upload your own.');
  }
  return raw;
}

const isTimeZone = (zone: string) => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
};

/** Checks everything a host sends; throws InputError with a message for them. */
export function parseCelebration(body: unknown): Omit<
  CelebrationInput,
  'startsAt' | 'endsAt' | 'rsvpBy'
> & {
  startsAt: Date;
  endsAt: Date | null;
  rsvpBy: Date | null;
} {
  const b = (body ?? {}) as Record<string, unknown>;
  const occasion = b.occasion as CelebrationInput['occasion'];
  if (!OCCASION_IDS.includes(occasion)) throw new InputError('Please choose an occasion.');

  const d = (b.design ?? {}) as Record<string, unknown>;
  const layout = d.layout as CelebrationInput['design']['layout'];
  const font = d.font as CelebrationInput['design']['font'];
  const accent = typeof d.accent === 'string' ? d.accent.toLowerCase() : '';
  if (
    !CARD_LAYOUTS.includes(layout) ||
    !CARD_FONTS.includes(font) ||
    !/^#[0-9a-f]{6}$/.test(accent)
  ) {
    throw new InputError('Please check the card design.');
  }

  const isOnline = b.isOnline === true;
  const startsAt = date(b.startsAt, 'a date and time', true)!;
  const endsAt = date(b.endsAt, 'the end time');
  const rsvpBy = date(b.rsvpBy, 'the reply-by date');
  if (endsAt && endsAt <= startsAt) throw new InputError('The end time should be after the start.');
  if (rsvpBy && rsvpBy > startsAt) throw new InputError('Ask for replies before the day itself.');
  const timeZone = text(b.timeZone, 'a time zone', 64, true);
  if (!isTimeZone(timeZone)) throw new InputError('Please check the time zone.');

  const venue = text(b.venue, isOnline ? 'the venue' : 'where it is', 160, !isOnline);
  const onlineUrl = isOnline ? link(b.onlineUrl, 'the video call link') : null;
  if (isOnline && !onlineUrl) throw new InputError('Please add the video call link.');
  const plusOnes = Number(b.plusOnes);

  return {
    occasion,
    design: { photoUrl: photo(d.photoUrl), layout, font, accent },
    kicker: text(b.kicker, 'the top line', 60),
    title: text(b.title, 'a headline', 80, true),
    message: text(b.message, 'the message', 400),
    hostName: text(b.hostName, 'who is hosting', 60, true),
    startsAt,
    endsAt,
    timeZone,
    isOnline,
    venue,
    mapUrl: isOnline ? null : link(b.mapUrl, 'the map link'),
    onlineUrl,
    dressCode: text(b.dressCode, 'the dress code', 60),
    note: text(b.note, 'the note', 160),
    rsvpBy,
    plusOnes: Number.isInteger(plusOnes) && plusOnes >= 0 && plusOnes < MAX_PARTY ? plusOnes : 0,
  };
}

/** A readable link with a random end, so links cannot be guessed. */
export function newSlug(title: string) {
  const base = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '');
  return `${base || 'celebration'}-${randomBytes(5)
    .toString('base64url')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, 'x')}`;
}

export const newManageToken = () => randomBytes(24).toString('base64url');
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

/** Compares in constant time, so the key cannot be guessed a letter at a time. */
export function isHost(celebration: Celebration, token: unknown) {
  if (typeof token !== 'string' || token.length < 20 || token.length > 100) return false;
  const a = Buffer.from(hashToken(token), 'hex');
  const b = Buffer.from(celebration.manageTokenHash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

export function parseRsvp(body: unknown, plusOnes: number) {
  const b = (body ?? {}) as Record<string, unknown>;
  const guestKey = b.guestKey;
  if (typeof guestKey !== 'string' || !/^[\w-]{16,64}$/.test(guestKey)) {
    throw new InputError('We could not read that reply. Please try again.');
  }
  const response = b.response as RsvpResponse;
  if (!['yes', 'maybe', 'no'].includes(response)) throw new InputError('Please choose an answer.');
  const name = text(b.name, 'your name', 40, true).replace(/\s+/g, ' ');
  const guests = Number(b.guests);
  const party =
    response === 'no'
      ? 1
      : Math.min(1 + plusOnes, Number.isInteger(guests) && guests > 0 ? guests : 1);
  return { guestKey, response, name, guests: party, note: text(b.note, 'your note', 280) };
}

const firstName = (name: string) => name.split(' ')[0];

const rsvpDTO = (r: CelebrationRsvp): CelebrationRsvpDTO => ({
  name: r.name,
  response: r.response as RsvpResponse,
  guests: r.guests,
  note: r.note,
  updatedAt: r.updatedAt.toISOString(),
});

export function celebrationDTO(c: Celebration): CelebrationDTO {
  return {
    slug: c.slug,
    status: c.status === 'cancelled' ? 'cancelled' : 'active',
    occasion: c.occasion as CelebrationDTO['occasion'],
    design: c.design as unknown as CelebrationDTO['design'],
    kicker: c.kicker,
    title: c.title,
    message: c.message,
    hostName: c.hostName,
    startsAt: c.startsAt.toISOString(),
    endsAt: c.endsAt?.toISOString() ?? null,
    timeZone: c.timeZone,
    isOnline: c.isOnline,
    venue: c.venue,
    mapUrl: c.mapUrl,
    onlineUrl: c.onlineUrl,
    dressCode: c.dressCode,
    note: c.note,
    rsvpBy: c.rsvpBy?.toISOString() ?? null,
    plusOnes: c.plusOnes,
    createdAt: c.createdAt.toISOString(),
  };
}

/** What a guest sees, plus the full guest list when it is the host asking. */
export async function loadView(
  prisma: PrismaClient,
  celebration: Celebration,
  opts: { host: boolean; guestKey?: unknown }
): Promise<CelebrationView> {
  const rsvps = await prisma.celebrationRsvp.findMany({
    where: { celebrationId: celebration.id },
    orderBy: { createdAt: 'asc' },
  });
  const going = rsvps.filter((r) => r.response === 'yes');
  const mine =
    typeof opts.guestKey === 'string' ? rsvps.find((r) => r.guestKey === opts.guestKey) : undefined;
  return {
    celebration: celebrationDTO(celebration),
    summary: {
      yes: going.length,
      maybe: rsvps.filter((r) => r.response === 'maybe').length,
      no: rsvps.filter((r) => r.response === 'no').length,
      people: going.reduce((n, r) => n + r.guests, 0),
      goingNames: going.slice(0, 30).map((r) => firstName(r.name)),
    },
    mine: mine ? rsvpDTO(mine) : null,
    ...(opts.host ? { rsvps: [...rsvps].reverse().map(rsvpDTO) } : {}),
  };
}
