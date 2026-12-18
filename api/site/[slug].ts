import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getPrisma } from '../_lib/prisma.js';
import {
  clearFailures,
  clearSession,
  hashPassword,
  hasRealPassword,
  isEmail,
  lockedOut,
  normalEmail,
  noteFailure,
  PASSWORD_MIN,
  sessionUserId,
  setSession,
  verifyPassword,
} from '../_lib/auth.js';

/**
 * Public endpoints in one function, to stay inside Vercel's function limit:
 *   GET  /api/site/health         is the database reachable?
 *   POST /api/site/collect        anonymous usage events from the site
 *   GET  /api/site/announcements  messages to show visitors now
 *   POST /api/site/register       create an account and sign in
 *   POST /api/site/login          sign in
 *   POST /api/site/logout         sign out
 *   GET  /api/site/me             the signed-in account, or null
 *   PATCH /api/site/me            change the account's name
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  const op = typeof req.query.slug === 'string' ? req.query.slug : '';
  if (op === 'health' && req.method === 'GET') return health(res);
  if (op === 'collect' && req.method === 'POST') return collect(req, res);
  if (op === 'announcements' && req.method === 'GET') return announcements(res);
  if (op === 'register' && req.method === 'POST') return register(req, res);
  if (op === 'login' && req.method === 'POST') return login(req, res);
  if (op === 'logout' && req.method === 'POST') {
    clearSession(req, res);
    return res.status(200).json({ ok: true });
  }
  if (op === 'me' && req.method === 'GET') return me(req, res);
  if (op === 'me' && req.method === 'PATCH') return updateMe(req, res);
  return res.status(404).json({ error: 'Not found' });
}

async function health(res: VercelResponse) {
  const prisma = getPrisma();
  if (!prisma)
    return res.status(200).json({ ok: true, mode: 'fallback', database: 'unconfigured' });
  try {
    await prisma.$queryRaw`SELECT 1`;
    return res.status(200).json({ ok: true, mode: 'postgres', database: 'connected' });
  } catch {
    return res.status(200).json({ ok: true, mode: 'fallback', database: 'unreachable' });
  }
}

/* ---------- Usage events ---------- */

const TYPES = new Set(['pageview', 'page_time', 'feature', 'error', 'api_error', 'vital']);
const ID = /^[A-Za-z0-9_-]{8,40}$/;
const MAX_BATCH = 40;
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|pingdom|monitor/i;

const clip = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');

function deviceOf(ua: string) {
  if (/iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(ua)) return 'Tablet';
  if (/Mobi|iPhone|Android/i.test(ua)) return 'Mobile';
  return 'Desktop';
}

function browserOf(ua: string) {
  if (/Edg\//.test(ua)) return 'Edge';
  if (/OPR\/|Opera/.test(ua)) return 'Opera';
  if (/SamsungBrowser/.test(ua)) return 'Samsung Internet';
  if (/Firefox\//.test(ua)) return 'Firefox';
  if (/Chrome\//.test(ua)) return 'Chrome';
  if (/Safari\//.test(ua)) return 'Safari';
  return 'Other';
}

/** Only the host of the page a visitor came from, and never our own site. */
function referrerHost(value: unknown, ownHost: string) {
  if (typeof value !== 'string' || !value) return '';
  try {
    const host = new URL(value).hostname.replace(/^www\./, '');
    return host === ownHost.replace(/^www\./, '') ? '' : host.slice(0, 80);
  } catch {
    return '';
  }
}

async function collect(req: VercelRequest, res: VercelResponse) {
  const prisma = getPrisma();
  // Usage numbers are nice to have; never let them fail a visit.
  if (!prisma) return res.status(204).end();
  const ua = String(req.headers['user-agent'] ?? '');
  if (BOT.test(ua)) return res.status(204).end();

  // sendBeacon posts text/plain, which arrives as a string.
  let body: unknown = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: 'Invalid body' });
    }
  }
  const b = body as { v?: unknown; s?: unknown; e?: unknown };
  if (!b || typeof b.v !== 'string' || !ID.test(b.v) || typeof b.s !== 'string' || !ID.test(b.s)) {
    return res.status(400).json({ error: 'Invalid ids' });
  }
  if (!Array.isArray(b.e) || b.e.length === 0) return res.status(204).end();

  const country = clip(req.headers['x-vercel-ip-country'], 2).toUpperCase();
  const device = deviceOf(ua);
  const browser = browserOf(ua);
  const host = String(req.headers.host ?? '').split(':')[0];
  const now = Date.now();

  const rows = b.e.slice(0, MAX_BATCH).flatMap((raw) => {
    const e = raw as Record<string, unknown>;
    const type = typeof e.t === 'string' ? e.t : '';
    if (!TYPES.has(type)) return [];
    const path = clip(e.p, 200);
    if (path.startsWith('/admin')) return [];
    let value: number | null = typeof e.val === 'number' && Number.isFinite(e.val) ? e.val : null;
    if (type === 'page_time') {
      if (value === null || value < 500) return []; // a bounce in passing, not reading time
      value = Math.min(value, 30 * 60_000);
    }
    // Events queued offline keep their time, within the last day.
    const ts = typeof e.ts === 'number' && e.ts <= now && e.ts > now - 86_400_000 ? e.ts : now;
    return [
      {
        type,
        name: clip(e.n, 160),
        path,
        visitorId: b.v as string,
        sessionId: b.s as string,
        value,
        label: clip(e.l, 120),
        country,
        device,
        browser,
        referrer: referrerHost(e.r, host),
        isNew: e.nw === true,
        createdAt: new Date(ts),
      },
    ];
  });

  if (rows.length) {
    try {
      await prisma.analyticsEvent.createMany({ data: rows });
    } catch (err) {
      console.error('collect failed', err);
    }
  }
  return res.status(204).end();
}

/* ---------- Announcements ---------- */

async function announcements(res: VercelResponse) {
  const prisma = getPrisma();
  if (!prisma) return res.status(200).json({ announcements: [] });
  const now = new Date();
  try {
    const list = await prisma.announcement.findMany({
      where: {
        status: 'live',
        AND: [
          { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
          { OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: 6,
      select: {
        id: true,
        kind: true,
        title: true,
        message: true,
        imageUrl: true,
        imageAlt: true,
        linkUrl: true,
        linkLabel: true,
        tone: true,
      },
    });
    // Short shared cache: a new announcement reaches everyone within a minute.
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    return res.status(200).json({ announcements: list });
  } catch {
    return res.status(200).json({ announcements: [] });
  }
}

/* ---------- Accounts ---------- */

const ACCOUNT = {
  id: true,
  name: true,
  email: true,
  role: true,
  avatarUrl: true,
  createdAt: true,
} as const;
const UNAVAILABLE = 'Accounts are not available right now. Please try again in a little while.';

const nameOf = (v: unknown) =>
  typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 60) : '';
const passwordOf = (v: unknown) => (typeof v === 'string' ? v : '');
const slow = () => new Promise((r) => setTimeout(r, 400));

async function register(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  const prisma = getPrisma();
  if (!prisma) return res.status(503).json({ error: UNAVAILABLE });
  const b = (req.body ?? {}) as Record<string, unknown>;
  const name = nameOf(b.name);
  const email = normalEmail(b.email);
  const password = passwordOf(b.password);
  if (name.length < 2)
    return res.status(400).json({ error: 'Please tell us your name.', field: 'name' });
  if (!isEmail(email))
    return res
      .status(400)
      .json({ error: 'That email address does not look right.', field: 'email' });
  if (password.length < PASSWORD_MIN) {
    return res
      .status(400)
      .json({
        error: `Use at least ${PASSWORD_MIN} characters for your password.`,
        field: 'password',
      });
  }
  if (password.length > 200)
    return res.status(400).json({ error: 'That password is too long.', field: 'password' });

  try {
    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true, passwordHash: true },
    });
    if (existing && hasRealPassword(existing.passwordHash)) {
      await slow();
      return res
        .status(409)
        .json({
          error: 'There is already an account with this email. Sign in instead.',
          field: 'email',
        });
    }
    const passwordHash = await hashPassword(password);
    // Someone who booked or hosted before accounts existed keeps their history.
    const user = existing
      ? await prisma.user.update({
          where: { id: existing.id },
          data: { name, passwordHash },
          select: ACCOUNT,
        })
      : await prisma.user.create({
          data: { name, email, passwordHash, role: 'attendee' },
          select: ACCOUNT,
        });
    setSession(req, res, user.id);
    return res.status(201).json({ account: user });
  } catch (err) {
    console.error('register failed', err);
    return res.status(500).json({ error: 'We could not create your account. Please try again.' });
  }
}

async function login(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  const prisma = getPrisma();
  if (!prisma) return res.status(503).json({ error: UNAVAILABLE });
  const b = (req.body ?? {}) as Record<string, unknown>;
  const email = normalEmail(b.email);
  const password = passwordOf(b.password);
  if (!isEmail(email) || !password) {
    return res.status(400).json({ error: 'Enter your email and password.' });
  }
  const ip = String(req.headers['x-forwarded-for'] ?? '')
    .split(',')[0]
    .trim();
  const keys = [`e:${email}`, `i:${ip}`];
  if (keys.some(lockedOut)) {
    return res.status(429).json({ error: 'Too many tries. Please wait 15 minutes and try again.' });
  }
  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { ...ACCOUNT, passwordHash: true },
    });
    const ok = await verifyPassword(password, user?.passwordHash ?? null);
    if (!user || !ok) {
      keys.forEach(noteFailure);
      await slow();
      const unclaimed = user && !hasRealPassword(user.passwordHash);
      return res.status(401).json({
        error: unclaimed
          ? 'This email has bookings but no password yet. Create an account with it to set one.'
          : 'That email and password do not match.',
      });
    }
    keys.forEach(clearFailures);
    setSession(req, res, user.id);
    const { passwordHash: _hash, ...account } = user;
    return res.status(200).json({ account });
  } catch (err) {
    console.error('login failed', err);
    return res.status(500).json({ error: 'We could not sign you in. Please try again.' });
  }
}

async function me(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  const id = sessionUserId(req);
  const prisma = getPrisma();
  if (!id || !prisma) return res.status(200).json({ account: null });
  try {
    const account = await prisma.user.findUnique({ where: { id }, select: ACCOUNT });
    if (!account) clearSession(req, res);
    return res.status(200).json({ account });
  } catch {
    // Keep the person signed in on the page; the next call will tell.
    return res.status(503).json({ error: UNAVAILABLE });
  }
}

async function updateMe(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  const id = sessionUserId(req);
  const prisma = getPrisma();
  if (!prisma) return res.status(503).json({ error: UNAVAILABLE });
  if (!id) return res.status(401).json({ error: 'Please sign in again.' });
  const name = nameOf((req.body as Record<string, unknown> | undefined)?.name);
  if (name.length < 2) return res.status(400).json({ error: 'Please tell us your name.' });
  const account = await prisma.user.update({ where: { id }, data: { name }, select: ACCOUNT });
  return res.status(200).json({ account });
}
