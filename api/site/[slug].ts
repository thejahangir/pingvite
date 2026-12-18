import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getPrisma } from '../_lib/prisma.js';

/**
 * Public endpoints in one function, to stay inside Vercel's function limit:
 *   GET  /api/site/health         is the database reachable?
 *   POST /api/site/collect        anonymous usage events from the site
 *   GET  /api/site/announcements  messages to show visitors now
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  const op = typeof req.query.slug === 'string' ? req.query.slug : '';
  if (op === 'health' && req.method === 'GET') return health(res);
  if (op === 'collect' && req.method === 'POST') return collect(req, res);
  if (op === 'announcements' && req.method === 'GET') return announcements(res);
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
