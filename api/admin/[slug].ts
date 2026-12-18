import type { VercelRequest, VercelResponse } from '@vercel/node';
import { Prisma, type PrismaClient } from '@prisma/client';
import { getPrisma } from '../_lib/prisma.js';
import { storageConfigured } from '../_lib/storage.js';
import {
  ADMIN_PASSWORD_MIN,
  adminKey,
  type AdminKey,
  change,
  checkPassword,
  isAdmin,
  newAdminToken,
  saveAdminPassword,
  num,
  parseRange,
  TZ,
  vercelConfigured,
  vercelQuery,
} from '../_lib/admin.js';
import { clearFailures, lockedOut, noteFailure } from '../_lib/auth.js';

type Range = ReturnType<typeof parseRange>;
type Handler = (ctx: {
  req: VercelRequest;
  res: VercelResponse;
  prisma: PrismaClient;
  range: Range;
  admin: AdminKey;
}) => Promise<unknown>;

/**
 * Every admin page's data, in one function to stay inside Vercel's function
 * limit. /api/admin/<op>. All but "login" need a signed-in admin.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  const op = typeof req.query.slug === 'string' ? req.query.slug : '';
  res.setHeader('Cache-Control', 'no-store');

  const prisma = getPrisma();
  let admin: AdminKey | null;
  try {
    admin = await adminKey(prisma);
  } catch (err) {
    console.error('admin password lookup failed', err);
    return res.status(503).json({ error: 'The database could not be reached. Try again.' });
  }
  if (!admin) {
    return res
      .status(503)
      .json({ error: 'Admin is not set up. Add ADMIN_PASSWORD to the server.' });
  }
  if (op === 'login') return login(req, res, admin);
  if (!isAdmin(req, admin)) return res.status(401).json({ error: 'Please sign in again.' });

  const route = ROUTES[`${req.method} ${op}`];
  if (!route) return res.status(404).json({ error: 'Not found' });
  if (!prisma) return res.status(503).json({ error: 'The database is not configured.' });

  try {
    const data = await route({ req, res, prisma, admin, range: parseRange(req.query.range) });
    if (!res.headersSent) res.status(200).json(data);
  } catch (err) {
    console.error(`admin ${op} failed`, err);
    if (!res.headersSent)
      res.status(500).json({ error: 'Something went wrong loading this page.' });
  }
}

/** Wrong passwords from one address are limited, for sign-in and for changing it. */
const guessKey = (req: VercelRequest) =>
  `admin:${String(req.headers['x-forwarded-for'] ?? '')
    .split(',')[0]
    .trim()}`;
const TOO_MANY = 'Too many tries. Please wait 15 minutes and try again.';
const slowDown = () => new Promise((r) => setTimeout(r, 800));

async function login(req: VercelRequest, res: VercelResponse, admin: AdminKey) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const key = guessKey(req);
  if (lockedOut(key)) return res.status(429).json({ error: TOO_MANY });
  const password = (req.body as { password?: unknown } | undefined)?.password;
  if (!(await checkPassword(admin, password))) {
    noteFailure(key);
    await slowDown();
    return res.status(401).json({ error: 'That password is not right.' });
  }
  clearFailures(key);
  return res.status(200).json(newAdminToken(admin));
}

/* ---------- SQL helpers ---------- */

const EV = Prisma.raw('analytics_events');
/** created_at in India time, for grouping by day, week or month. */
const LOCAL = Prisma.raw(`(created_at AT TIME ZONE 'UTC' AT TIME ZONE '${TZ}')`);
const bucketOf = (r: Range) =>
  Prisma.sql`to_char(date_trunc(${r.bucket}::text, ${LOCAL}), 'YYYY-MM-DD')`;

/** Every bucket key in the range, so days with nothing still show as zero. */
function bucketKeys(r: Range) {
  const ist = (d: Date) => new Date(d.getTime() + 330 * 60_000);
  const start = ist(r.since);
  const end = ist(r.until);
  const keys: string[] = [];
  const cur = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  if (r.bucket === 'week') cur.setUTCDate(cur.getUTCDate() - ((cur.getUTCDay() + 6) % 7));
  if (r.bucket === 'month') cur.setUTCDate(1);
  while (cur <= end) {
    keys.push(cur.toISOString().slice(0, 10));
    if (r.bucket === 'day') cur.setUTCDate(cur.getUTCDate() + 1);
    else if (r.bucket === 'week') cur.setUTCDate(cur.getUTCDate() + 7);
    else cur.setUTCMonth(cur.getUTCMonth() + 1);
  }
  return keys;
}

/** Joins grouped rows onto the full list of buckets. */
function fill(r: Range, rows: Array<{ k: string } & Record<string, unknown>>, fields: string[]) {
  const byKey = new Map(rows.map((row) => [row.k, row]));
  return bucketKeys(r).map((k) => {
    const row = byKey.get(k);
    const out: Record<string, number | string> = { t: k };
    for (const f of fields) out[f] = row ? Math.round(num(row[f]) * 100) / 100 : 0;
    return out;
  });
}

const inRange = (a: Date, b: Date) => Prisma.sql`created_at >= ${a} AND created_at < ${b}`;

async function traffic(prisma: PrismaClient, a: Date, b: Date) {
  const [row] = await prisma.$queryRaw<Array<{ v: bigint; pv: bigint; s: bigint }>>`
    SELECT count(DISTINCT visitor_id) v, count(*) pv, count(DISTINCT session_id) s
    FROM ${EV} WHERE type = 'pageview' AND ${inRange(a, b)}`;
  return { visitors: num(row?.v), pageviews: num(row?.pv), sessions: num(row?.s) };
}

async function avgSessionMs(prisma: PrismaClient, a: Date, b: Date) {
  const [row] = await prisma.$queryRaw<Array<{ avg: number | null }>>`
    SELECT avg(t) avg FROM (
      SELECT sum(value) t FROM ${EV}
      WHERE type = 'page_time' AND ${inRange(a, b)} GROUP BY session_id
    ) s`;
  return Math.round(num(row?.avg));
}

async function breakdown(
  prisma: PrismaClient,
  r: Range,
  column: string,
  extra = Prisma.empty,
  limit = 8
) {
  const col = Prisma.raw(column);
  const rows = await prisma.$queryRaw<
    Array<{ label: string; visitors: bigint; pageviews: bigint }>
  >`
    SELECT ${col} AS label, count(DISTINCT visitor_id) visitors, count(*) pageviews
    FROM ${EV} WHERE type = 'pageview' AND ${inRange(r.since, r.until)} ${extra}
    GROUP BY 1 ORDER BY 2 DESC, 3 DESC LIMIT ${limit}`;
  return rows.map((x) => ({
    label: x.label || 'Unknown',
    visitors: num(x.visitors),
    pageviews: num(x.pageviews),
  }));
}

/* ---------- Vercel Web Analytics ---------- */

type VercelRow = Record<string, string | number | undefined>;

async function vercelBlock(r: Range) {
  if (!vercelConfigured()) return { configured: false as const };
  const since = r.since.toISOString();
  const until = r.until.toISOString();
  const agg = (by: string, limit = 8) =>
    vercelQuery<{ data: VercelRow[] }>('visits/aggregate', { since, until, by, limit }).then((x) =>
      x.data.map((row) => ({
        label: String(row[by] ?? row.timestamp ?? 'Unknown') || 'Unknown',
        visitors: num(row.visitors),
        pageviews: num(row.pageviews),
      }))
    );
  try {
    const [total, series, countries, devices, browsers, os, referrers, pages] = await Promise.all([
      vercelQuery<{ data: { pageviews?: number; visitors?: number } }>('visits/count', {
        since,
        until,
      }),
      vercelQuery<{ data: VercelRow[] }>('visits/aggregate', {
        since,
        until,
        by: r.bucket === 'month' ? 'month' : r.bucket === 'week' ? 'week' : 'day',
      }),
      agg('country'),
      agg('deviceType'),
      agg('browserName'),
      agg('osName'),
      agg('referrerHostname'),
      agg('requestPath', 10),
    ]);
    return {
      configured: true as const,
      totals: { pageviews: num(total.data.pageviews), visitors: num(total.data.visitors) },
      series: series.data.map((row) => ({
        t: String(row.timestamp ?? '').slice(0, 10),
        visitors: num(row.visitors),
        pageviews: num(row.pageviews),
      })),
      countries,
      devices,
      browsers,
      os,
      referrers: referrers.filter((x) => x.label !== 'Unknown'),
      pages,
    };
  } catch (err) {
    return {
      configured: true as const,
      error: err instanceof Error ? err.message : 'Could not reach Vercel.',
    };
  }
}

/* ---------- Pages ---------- */

const overview: Handler = async ({ prisma, range: r }) => {
  const [now, before, avgNow, avgBefore] = await Promise.all([
    traffic(prisma, r.since, r.until),
    traffic(prisma, r.prevSince, r.since),
    avgSessionMs(prisma, r.since, r.until),
    avgSessionMs(prisma, r.prevSince, r.since),
  ]);
  const created = (a: Date, b: Date) => ({ createdAt: { gte: a, lt: b } });
  const [
    bookingsNow,
    bookingsBefore,
    revenue,
    usersNow,
    usersBefore,
    eventsNow,
    celebrationsNow,
    rsvpsNow,
    totals,
    [live],
    seriesRows,
    topPages,
  ] = await Promise.all([
    prisma.booking.count({ where: created(r.since, r.until) }),
    prisma.booking.count({ where: created(r.prevSince, r.since) }),
    prisma.booking.groupBy({
      by: ['currency'],
      where: { ...created(r.since, r.until), status: 'confirmed' },
      _sum: { totalAmount: true },
    }),
    prisma.user.count({ where: created(r.since, r.until) }),
    prisma.user.count({ where: created(r.prevSince, r.since) }),
    prisma.event.count({ where: created(r.since, r.until) }),
    prisma.celebration.count({ where: created(r.since, r.until) }),
    prisma.celebrationRsvp.count({ where: created(r.since, r.until) }),
    Promise.all([
      prisma.user.count(),
      prisma.event.count(),
      prisma.booking.count(),
      prisma.celebration.count(),
    ]),
    prisma.$queryRaw<Array<{ n: bigint }>>`
      SELECT count(DISTINCT visitor_id) n FROM ${EV} WHERE created_at > now() - interval '5 minutes'`,
    prisma.$queryRaw<Array<{ k: string; visitors: bigint; pageviews: bigint }>>`
      SELECT ${bucketOf(r)} k, count(DISTINCT visitor_id) visitors, count(*) pageviews
      FROM ${EV} WHERE type = 'pageview' AND ${inRange(r.since, r.until)} GROUP BY 1`,
    breakdown(prisma, r, 'path', Prisma.empty, 6),
  ]);

  const [bookings, users, events, celebrations] = await Promise.all([
    prisma.booking.findMany({
      take: 6,
      orderBy: { createdAt: 'desc' },
      select: {
        createdAt: true,
        totalAmount: true,
        currency: true,
        user: { select: { name: true } },
        event: { select: { title: true } },
      },
    }),
    prisma.user.findMany({
      take: 4,
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true, name: true, role: true },
    }),
    prisma.event.findMany({
      take: 4,
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true, title: true, city: true },
    }),
    prisma.celebration.findMany({
      take: 4,
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true, occasion: true },
    }),
  ]);
  const activity = [
    ...bookings.map((b) => ({
      kind: 'booking',
      at: b.createdAt,
      text: `${b.user.name} booked ${b.event.title}`,
      amount: b.totalAmount,
      currency: b.currency,
    })),
    ...users.map((u) => ({
      kind: 'user',
      at: u.createdAt,
      text: `${u.name} joined as ${u.role === 'organizer' ? 'a host' : 'an attendee'}`,
    })),
    ...events.map((e) => ({
      kind: 'event',
      at: e.createdAt,
      text: `New event: ${e.title}, ${e.city}`,
    })),
    ...celebrations.map((c) => ({
      kind: 'celebration',
      at: c.createdAt,
      text: `A ${c.occasion.replace('-', ' ')} invitation was created`,
    })),
  ]
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, 10);

  return {
    range: r.key,
    bucket: r.bucket,
    liveNow: num(live?.n),
    stats: {
      visitors: { value: now.visitors, change: change(now.visitors, before.visitors) },
      pageviews: { value: now.pageviews, change: change(now.pageviews, before.pageviews) },
      avgSessionMs: { value: avgNow, change: change(avgNow, avgBefore) },
      bookings: { value: bookingsNow, change: change(bookingsNow, bookingsBefore) },
      newUsers: { value: usersNow, change: change(usersNow, usersBefore) },
    },
    revenue: revenue.map((x) => ({ currency: x.currency, amount: x._sum.totalAmount ?? 0 })),
    created: { events: eventsNow, celebrations: celebrationsNow, rsvps: rsvpsNow },
    totals: { users: totals[0], events: totals[1], bookings: totals[2], celebrations: totals[3] },
    series: fill(r, seriesRows, ['visitors', 'pageviews']),
    topPages,
    activity,
    vercel: vercelConfigured()
      ? await vercelQuery<{ data: { pageviews?: number; visitors?: number } }>('visits/count', {
          since: r.since.toISOString(),
          until: r.until.toISOString(),
        })
          .then((x) => ({
            configured: true,
            visitors: num(x.data.visitors),
            pageviews: num(x.data.pageviews),
          }))
          .catch((err: Error) => ({ configured: true, error: err.message }))
      : { configured: false },
  };
};

const visitors: Handler = async ({ prisma, range: r }) => {
  const [
    now,
    before,
    [nv],
    [bounce],
    seriesRows,
    countries,
    devices,
    browsers,
    referrers,
    pages,
    landing,
    vercel,
  ] = await Promise.all([
    traffic(prisma, r.since, r.until),
    traffic(prisma, r.prevSince, r.since),
    prisma.$queryRaw<Array<{ n: bigint }>>`
        SELECT count(DISTINCT visitor_id) n FROM ${EV}
        WHERE type = 'pageview' AND is_new AND ${inRange(r.since, r.until)}`,
    prisma.$queryRaw<Array<{ single: bigint; total: bigint }>>`
        SELECT count(*) FILTER (WHERE n = 1) single, count(*) total FROM (
          SELECT count(*) n FROM ${EV} WHERE type = 'pageview' AND ${inRange(r.since, r.until)}
          GROUP BY session_id
        ) s`,
    prisma.$queryRaw<Array<{ k: string; visitors: bigint; newVisitors: bigint }>>`
        SELECT ${bucketOf(r)} k, count(DISTINCT visitor_id) visitors,
          count(DISTINCT visitor_id) FILTER (WHERE is_new) "newVisitors"
        FROM ${EV} WHERE type = 'pageview' AND ${inRange(r.since, r.until)} GROUP BY 1`,
    breakdown(prisma, r, 'country'),
    breakdown(prisma, r, 'device', Prisma.empty, 4),
    breakdown(prisma, r, 'browser'),
    breakdown(prisma, r, 'referrer', Prisma.sql`AND referrer <> ''`),
    breakdown(prisma, r, 'path', Prisma.empty, 10),
    prisma.$queryRaw<Array<{ label: string; sessions: bigint }>>`
        SELECT path label, count(*) sessions FROM (
          SELECT DISTINCT ON (session_id) path FROM ${EV}
          WHERE type = 'pageview' AND ${inRange(r.since, r.until)}
          ORDER BY session_id, created_at
        ) f GROUP BY 1 ORDER BY 2 DESC LIMIT 8`,
    vercelBlock(r),
  ]);
  const newVisitors = num(nv?.n);
  return {
    range: r.key,
    bucket: r.bucket,
    totals: {
      visitors: { value: now.visitors, change: change(now.visitors, before.visitors) },
      newVisitors,
      returning: Math.max(0, now.visitors - newVisitors),
      pageviews: { value: now.pageviews, change: change(now.pageviews, before.pageviews) },
      sessions: now.sessions,
      pagesPerSession: now.sessions ? now.pageviews / now.sessions : 0,
      bounceRate: num(bounce?.total) ? num(bounce?.single) / num(bounce?.total) : 0,
    },
    series: fill(r, seriesRows, ['visitors', 'newVisitors']),
    countries,
    devices,
    browsers,
    referrers,
    pages,
    landing: landing.map((x) => ({ label: x.label, sessions: num(x.sessions) })),
    vercel,
  };
};

const screenTime: Handler = async ({ prisma, range: r }) => {
  const sessions = Prisma.sql`
    SELECT session_id, sum(value) t, count(*) pages, max(device) device, min(created_at) created_at
    FROM ${EV} WHERE type = 'page_time' AND ${inRange(r.since, r.until)} GROUP BY session_id`;
  const [[sum], buckets, devices, pages, seriesRows, prevAvg] = await Promise.all([
    prisma.$queryRaw<
      Array<{
        n: bigint;
        avg: number | null;
        median: number | null;
        total: number | null;
        engaged: bigint;
      }>
    >`
      SELECT count(*) n, avg(t) avg, percentile_cont(0.5) WITHIN GROUP (ORDER BY t) median,
        sum(t) total, count(*) FILTER (WHERE t >= 60000) engaged
      FROM (${sessions}) s`,
    prisma.$queryRaw<Array<{ b: number; n: bigint }>>`
      SELECT CASE WHEN t < 10000 THEN 0 WHEN t < 30000 THEN 1 WHEN t < 60000 THEN 2
        WHEN t < 180000 THEN 3 WHEN t < 600000 THEN 4 ELSE 5 END b, count(*) n
      FROM (${sessions}) s GROUP BY 1`,
    prisma.$queryRaw<Array<{ label: string; avg: number; n: bigint }>>`
      SELECT device label, avg(t) avg, count(*) n FROM (${sessions}) s GROUP BY 1 ORDER BY 2 DESC`,
    prisma.$queryRaw<Array<{ label: string; views: bigint; avg: number; total: number }>>`
      SELECT path label, count(*) views, avg(value) avg, sum(value) total
      FROM ${EV} WHERE type = 'page_time' AND ${inRange(r.since, r.until)}
      GROUP BY 1 ORDER BY 4 DESC LIMIT 12`,
    prisma.$queryRaw<Array<{ k: string; avg: number }>>`
      SELECT ${bucketOf(r)} k, avg(t) avg FROM (${sessions}) s GROUP BY 1`,
    avgSessionMs(prisma, r.prevSince, r.since),
  ]);
  const labels = ['Under 10s', '10–30s', '30s–1m', '1–3m', '3–10m', '10m+'];
  const avg = Math.round(num(sum?.avg));
  return {
    range: r.key,
    bucket: r.bucket,
    totals: {
      sessions: num(sum?.n),
      avgMs: { value: avg, change: change(avg, prevAvg) },
      medianMs: Math.round(num(sum?.median)),
      totalHours: num(sum?.total) / 3_600_000,
      engagedShare: num(sum?.n) ? num(sum?.engaged) / num(sum?.n) : 0,
    },
    distribution: labels.map((label, i) => ({
      label,
      sessions: num(buckets.find((b) => num(b.b) === i)?.n),
    })),
    devices: devices.map((d) => ({
      label: d.label || 'Unknown',
      avgMs: Math.round(num(d.avg)),
      sessions: num(d.n),
    })),
    pages: pages.map((p) => ({
      label: p.label,
      views: num(p.views),
      avgMs: Math.round(num(p.avg)),
      totalMs: Math.round(num(p.total)),
    })),
    series: fill(r, seriesRows, ['avg']).map((x) => ({ t: x.t, avgMs: Math.round(Number(x.avg)) })),
  };
};

const features: Handler = async ({ prisma, range: r }) => {
  const notAnnouncements = Prisma.sql`AND name NOT LIKE 'announcement_%'`;
  const [rows, prevRows, [vis], seriesRows] = await Promise.all([
    prisma.$queryRaw<Array<{ name: string; uses: bigint; people: bigint; last: Date }>>`
      SELECT name, count(*) uses, count(DISTINCT visitor_id) people, max(created_at) last
      FROM ${EV} WHERE type = 'feature' AND ${inRange(r.since, r.until)} ${notAnnouncements}
      GROUP BY 1 ORDER BY 2 DESC`,
    prisma.$queryRaw<Array<{ name: string; uses: bigint }>>`
      SELECT name, count(*) uses FROM ${EV}
      WHERE type = 'feature' AND ${inRange(r.prevSince, r.since)} ${notAnnouncements} GROUP BY 1`,
    prisma.$queryRaw<Array<{ n: bigint }>>`
      SELECT count(DISTINCT visitor_id) n FROM ${EV} WHERE type = 'pageview' AND ${inRange(r.since, r.until)}`,
    prisma.$queryRaw<Array<{ k: string; uses: bigint }>>`
      SELECT ${bucketOf(r)} k, count(*) uses FROM ${EV}
      WHERE type = 'feature' AND ${inRange(r.since, r.until)} ${notAnnouncements} GROUP BY 1`,
  ]);
  const visitorsNow = num(vis?.n);
  const prev = new Map(prevRows.map((x) => [x.name, num(x.uses)]));
  return {
    range: r.key,
    bucket: r.bucket,
    visitors: visitorsNow,
    totalUses: rows.reduce((n, x) => n + num(x.uses), 0),
    features: rows.map((x) => ({
      name: x.name,
      uses: num(x.uses),
      people: num(x.people),
      adoption: visitorsNow ? num(x.people) / visitorsNow : 0,
      change: change(num(x.uses), prev.get(x.name) ?? 0),
      last: x.last,
    })),
    series: fill(r, seriesRows, ['uses']),
    vercelCustomEvents: vercelConfigured(),
  };
};

const growth: Handler = async ({ prisma, range: r }) => {
  const by = (table: string, extra = Prisma.empty, value = Prisma.sql`count(*)`) =>
    prisma.$queryRaw<Array<{ k: string; v: unknown }>>`
      SELECT ${bucketOf(r)} k, ${value} v FROM ${Prisma.raw(table)}
      WHERE ${inRange(r.since, r.until)} ${extra} GROUP BY 1`;
  const series = (rows: Array<{ k: string; v: unknown }>) =>
    fill(r, rows, ['v']).map((x) => ({ t: x.t, v: Number(x.v) }));

  const [users, events, bookings, inr, aed, celebrations, visitorsRows, newVisitorRows] =
    await Promise.all([
      by('users'),
      by('events'),
      by('bookings'),
      by(
        'bookings',
        Prisma.sql`AND currency = 'INR' AND status = 'confirmed'`,
        Prisma.sql`sum(total_amount)`
      ),
      by(
        'bookings',
        Prisma.sql`AND currency = 'AED' AND status = 'confirmed'`,
        Prisma.sql`sum(total_amount)`
      ),
      by('celebrations'),
      by(
        'analytics_events',
        Prisma.sql`AND type = 'pageview'`,
        Prisma.sql`count(DISTINCT visitor_id)`
      ),
      by(
        'analytics_events',
        Prisma.sql`AND type = 'pageview' AND is_new`,
        Prisma.sql`count(DISTINCT visitor_id)`
      ),
    ]);

  const before = { createdAt: { lt: r.since } };
  const [totals, startTotals, [funnel]] = await Promise.all([
    Promise.all([
      prisma.user.count(),
      prisma.event.count(),
      prisma.booking.count(),
      prisma.celebration.count(),
    ]),
    Promise.all([
      prisma.user.count({ where: before }),
      prisma.event.count({ where: before }),
      prisma.booking.count({ where: before }),
      prisma.celebration.count({ where: before }),
    ]),
    prisma.$queryRaw<Array<{ visited: bigint; viewed: bigint; started: bigint; booked: bigint }>>`
      SELECT
        count(DISTINCT visitor_id) FILTER (WHERE type = 'pageview') visited,
        count(DISTINCT visitor_id) FILTER (WHERE type = 'pageview' AND path LIKE '/events/%') viewed,
        count(DISTINCT visitor_id) FILTER (WHERE type = 'feature' AND name = 'booking_start') started,
        count(DISTINCT visitor_id) FILTER (WHERE type = 'feature' AND name = 'booking_complete') booked
      FROM ${EV} WHERE ${inRange(r.since, r.until)}`,
  ]);
  const metric = (i: number) => ({
    total: totals[i],
    atStart: startTotals[i],
    change: change(totals[i], startTotals[i]),
  });
  return {
    range: r.key,
    bucket: r.bucket,
    totals: { users: metric(0), events: metric(1), bookings: metric(2), celebrations: metric(3) },
    series: {
      users: series(users),
      events: series(events),
      bookings: series(bookings),
      revenueINR: series(inr),
      revenueAED: series(aed),
      celebrations: series(celebrations),
      visitors: series(visitorsRows),
      newVisitors: series(newVisitorRows),
    },
    funnel: [
      { label: 'Visited Pingvite', people: num(funnel?.visited) },
      { label: 'Opened an event', people: num(funnel?.viewed) },
      { label: 'Started booking', people: num(funnel?.started) },
      { label: 'Booked tickets', people: num(funnel?.booked) },
    ],
  };
};

const health: Handler = async ({ prisma, range: r }) => {
  const t0 = performance.now();
  let dbOk = true;
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    dbOk = false;
  }
  const dbMs = Math.round(performance.now() - t0);

  const errs = Prisma.sql`type IN ('error', 'api_error')`;
  const [counts, [errCounts], topErrors, recent, vitals, slowPages, vercelCheck] =
    await Promise.all([
      Promise.all([
        prisma.user.count(),
        prisma.event.count(),
        prisma.booking.count(),
        prisma.celebration.count(),
        prisma.analyticsEvent.count(),
        prisma.announcement.count(),
      ]),
      prisma.$queryRaw<Array<{ day: bigint; prevDay: bigint; week: bigint; affected: bigint }>>`
      SELECT
        count(*) FILTER (WHERE created_at > now() - interval '1 day') AS "day",
        count(*) FILTER (WHERE created_at <= now() - interval '1 day' AND created_at > now() - interval '2 days') "prevDay",
        count(*) FILTER (WHERE created_at > now() - interval '7 days') AS "week",
        count(DISTINCT visitor_id) FILTER (WHERE created_at > now() - interval '7 days') AS "affected"
      FROM ${EV} WHERE ${errs} AND created_at > now() - interval '7 days'`,
      prisma.$queryRaw<
        Array<{ type: string; name: string; n: bigint; people: bigint; last: Date; path: string }>
      >`
      SELECT type, name, count(*) n, count(DISTINCT visitor_id) people, max(created_at) last,
        mode() WITHIN GROUP (ORDER BY path) path
      FROM ${EV} WHERE ${errs} AND created_at > now() - interval '7 days'
      GROUP BY 1, 2 ORDER BY 3 DESC LIMIT 10`,
      prisma.analyticsEvent.findMany({
        where: { type: { in: ['error', 'api_error'] } },
        orderBy: { createdAt: 'desc' },
        take: 12,
        select: {
          type: true,
          name: true,
          path: true,
          browser: true,
          device: true,
          createdAt: true,
        },
      }),
      prisma.$queryRaw<Array<{ name: string; p75: number; n: bigint }>>`
      SELECT name, percentile_cont(0.75) WITHIN GROUP (ORDER BY value) p75, count(*) n
      FROM ${EV} WHERE type = 'vital' AND ${inRange(r.since, r.until)} GROUP BY 1`,
      prisma.$queryRaw<Array<{ label: string; p75: number; n: bigint }>>`
      SELECT path label, percentile_cont(0.75) WITHIN GROUP (ORDER BY value) p75, count(*) n
      FROM ${EV} WHERE type = 'vital' AND name = 'LCP' AND ${inRange(r.since, r.until)}
      GROUP BY 1 HAVING count(*) >= 3 ORDER BY 2 DESC LIMIT 6`,
      vercelConfigured()
        ? vercelQuery('visits/count', {
            since: new Date(Date.now() - 86_400_000).toISOString(),
            until: new Date().toISOString(),
          })
            .then(() => 'ok' as const)
            .catch((e: Error) => e.message)
        : Promise.resolve('not-configured' as const),
    ]);

  return {
    range: r.key,
    checkedAt: new Date().toISOString(),
    database: { ok: dbOk, ms: dbMs },
    integrations: [
      {
        id: 'database',
        label: 'Database (Supabase Postgres)',
        ok: dbOk,
        detail: dbOk ? `${dbMs} ms to answer` : 'Not answering',
      },
      {
        id: 'storage',
        label: 'Photo uploads (Supabase Storage)',
        ok: storageConfigured(),
        detail: storageConfigured()
          ? 'Configured'
          : 'Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY',
      },
      {
        id: 'vercel',
        label: 'Vercel Web Analytics API',
        ok: vercelCheck === 'ok',
        warn: vercelCheck === 'not-configured',
        detail:
          vercelCheck === 'ok'
            ? 'Connected'
            : vercelCheck === 'not-configured'
              ? 'Add VERCEL_TOKEN and VERCEL_PROJECT_ID to see Vercel numbers'
              : vercelCheck,
      },
    ],
    records: {
      users: counts[0],
      events: counts[1],
      bookings: counts[2],
      celebrations: counts[3],
      analyticsEvents: counts[4],
      announcements: counts[5],
    },
    errors: {
      last24h: num(errCounts?.day),
      prev24h: num(errCounts?.prevDay),
      last7d: num(errCounts?.week),
      affected7d: num(errCounts?.affected),
      top: topErrors.map((e) => ({
        type: e.type,
        name: e.name,
        count: num(e.n),
        people: num(e.people),
        last: e.last,
        path: e.path,
      })),
      recent,
    },
    vitals: vitals.map((v) => ({
      name: v.name,
      p75: Math.round(num(v.p75) * 1000) / 1000,
      samples: num(v.n),
    })),
    slowPages: slowPages.map((p) => ({
      label: p.label,
      p75: Math.round(num(p.p75)),
      samples: num(p.n),
    })),
  };
};

/* ---------- Users, events, bookings, celebrations ---------- */

const PAGE = 25;
const pageOf = (req: VercelRequest) => Math.max(0, Number(req.query.page) || 0);
const text = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 100) : '');

const users: Handler = async ({ req, prisma }) => {
  const q = text(req.query.q);
  const role =
    req.query.role === 'organizer' || req.query.role === 'attendee' ? req.query.role : undefined;
  const where: Prisma.UserWhereInput = {
    ...(role ? { role } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { email: { contains: q, mode: 'insensitive' } },
          ],
        }
      : {}),
  };
  const page = pageOf(req);
  const monthAgo = new Date(Date.now() - 30 * 86_400_000);
  const [list, matching, all, hosts, verified, recent] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: page * PAGE,
      take: PAGE,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isVerified: true,
        avatarUrl: true,
        createdAt: true,
        _count: { select: { bookings: true, organizedEvents: true } },
      },
    }),
    prisma.user.count({ where }),
    prisma.user.count(),
    prisma.user.count({ where: { role: 'organizer' } }),
    prisma.user.count({ where: { isVerified: true } }),
    prisma.user.count({ where: { createdAt: { gte: monthAgo } } }),
  ]);
  const spent = await prisma.booking.groupBy({
    by: ['userId', 'currency'],
    where: { userId: { in: list.map((u) => u.id) }, status: 'confirmed' },
    _sum: { totalAmount: true },
  });
  return {
    totals: { all, hosts, attendees: all - hosts, verified, newThisMonth: recent },
    page,
    pageSize: PAGE,
    matching,
    users: list.map((u) => ({
      ...u,
      bookings: u._count.bookings,
      events: u._count.organizedEvents,
      spent: spent
        .filter((s) => s.userId === u.id)
        .map((s) => ({ currency: s.currency, amount: s._sum.totalAmount ?? 0 })),
      _count: undefined,
    })),
  };
};

const EVENT_STATUS = ['published', 'draft', 'cancelled'] as const;

const events: Handler = async ({ req, prisma }) => {
  const q = text(req.query.q);
  const status = EVENT_STATUS.find((s) => s === req.query.status);
  const when =
    req.query.when === 'upcoming' || req.query.when === 'past' ? req.query.when : undefined;
  const now = new Date();
  const where: Prisma.EventWhereInput = {
    ...(status ? { status } : {}),
    ...(when === 'upcoming'
      ? { endTime: { gte: now } }
      : when === 'past'
        ? { endTime: { lt: now } }
        : {}),
    ...(q
      ? {
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { city: { contains: q, mode: 'insensitive' } },
            { organizer: { name: { contains: q, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };
  const page = pageOf(req);
  const [list, matching, byStatus, featured, upcoming] = await Promise.all([
    prisma.event.findMany({
      where,
      orderBy: { startTime: 'asc' },
      skip: page * PAGE,
      take: PAGE,
      select: {
        id: true,
        slug: true,
        title: true,
        city: true,
        country: true,
        startTime: true,
        endTime: true,
        coverImage: true,
        isFeatured: true,
        status: true,
        createdAt: true,
        organizer: { select: { name: true } },
        category: { select: { name: true } },
        ticketTiers: {
          select: { price: true, currency: true, totalQuantity: true, soldQuantity: true },
        },
      },
    }),
    prisma.event.count({ where }),
    prisma.event.groupBy({ by: ['status'], _count: true }),
    prisma.event.count({ where: { isFeatured: true } }),
    prisma.event.count({ where: { endTime: { gte: now }, status: 'published' } }),
  ]);
  return {
    totals: {
      all: byStatus.reduce((n, s) => n + s._count, 0),
      published: byStatus.find((s) => s.status === 'published')?._count ?? 0,
      draft: byStatus.find((s) => s.status === 'draft')?._count ?? 0,
      cancelled: byStatus.find((s) => s.status === 'cancelled')?._count ?? 0,
      featured,
      upcoming,
    },
    page,
    pageSize: PAGE,
    matching,
    events: list.map(({ ticketTiers, ...e }) => {
      const sold = ticketTiers.reduce((n, t) => n + t.soldQuantity, 0);
      const capacity = ticketTiers.reduce((n, t) => n + t.totalQuantity, 0);
      const revenue: Record<string, number> = {};
      for (const t of ticketTiers)
        revenue[t.currency] = (revenue[t.currency] ?? 0) + t.soldQuantity * t.price;
      return { ...e, sold, capacity, revenue };
    }),
  };
};

const updateEvent: Handler = async ({ req, res, prisma }) => {
  const b = (req.body ?? {}) as { id?: unknown; isFeatured?: unknown; status?: unknown };
  if (typeof b.id !== 'string') return res.status(400).json({ error: 'Which event?' });
  const data: Prisma.EventUpdateInput = {};
  if (typeof b.isFeatured === 'boolean') data.isFeatured = b.isFeatured;
  const status = EVENT_STATUS.find((s) => s === b.status);
  if (status) data.status = status;
  if (!Object.keys(data).length) return res.status(400).json({ error: 'Nothing to change.' });
  const event = await prisma.event.update({
    where: { id: b.id },
    data,
    select: { id: true, isFeatured: true, status: true },
  });
  return { event };
};

const bookings: Handler = async ({ req, prisma }) => {
  const q = text(req.query.q);
  const status = ['confirmed', 'pending', 'cancelled', 'refunded'].find(
    (s) => s === req.query.status
  ) as Prisma.BookingWhereInput['status'] | undefined;
  const where: Prisma.BookingWhereInput = {
    ...(status ? { status } : {}),
    ...(q
      ? {
          OR: [
            { bookingCode: { contains: q, mode: 'insensitive' } },
            { user: { name: { contains: q, mode: 'insensitive' } } },
            { user: { email: { contains: q, mode: 'insensitive' } } },
            { event: { title: { contains: q, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };
  const page = pageOf(req);
  const monthAgo = new Date(Date.now() - 30 * 86_400_000);
  const [list, matching, revenue, revenueMonth, byStatus] = await Promise.all([
    prisma.booking.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: page * PAGE,
      take: PAGE,
      select: {
        id: true,
        bookingCode: true,
        totalAmount: true,
        currency: true,
        status: true,
        createdAt: true,
        user: { select: { name: true, email: true } },
        event: { select: { title: true, slug: true, city: true, startTime: true } },
        _count: { select: { tickets: true } },
      },
    }),
    prisma.booking.count({ where }),
    prisma.booking.groupBy({
      by: ['currency'],
      where: { status: 'confirmed' },
      _sum: { totalAmount: true },
      _count: true,
    }),
    prisma.booking.groupBy({
      by: ['currency'],
      where: { status: 'confirmed', createdAt: { gte: monthAgo } },
      _sum: { totalAmount: true },
      _count: true,
    }),
    prisma.booking.groupBy({ by: ['status'], _count: true }),
  ]);
  const money = (rows: typeof revenue) =>
    rows.map((x) => ({ currency: x.currency, amount: x._sum.totalAmount ?? 0, count: x._count }));
  return {
    totals: {
      all: byStatus.reduce((n, s) => n + s._count, 0),
      byStatus: Object.fromEntries(byStatus.map((s) => [s.status, s._count])),
      revenue: money(revenue),
      revenueMonth: money(revenueMonth),
    },
    page,
    pageSize: PAGE,
    matching,
    bookings: list.map(({ _count, ...b }) => ({ ...b, tickets: _count.tickets })),
  };
};

const celebrations: Handler = async ({ req, prisma }) => {
  const q = text(req.query.q);
  const status =
    req.query.status === 'active' || req.query.status === 'cancelled'
      ? req.query.status
      : undefined;
  const where: Prisma.CelebrationWhereInput = {
    ...(status ? { status } : {}),
    ...(q
      ? {
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { hostName: { contains: q, mode: 'insensitive' } },
          ],
        }
      : {}),
  };
  const page = pageOf(req);
  const [list, matching, all, cancelled, byOccasion, rsvpTotal] = await Promise.all([
    prisma.celebration.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: page * PAGE,
      take: PAGE,
      select: {
        id: true,
        slug: true,
        occasion: true,
        title: true,
        hostName: true,
        startsAt: true,
        isOnline: true,
        status: true,
        createdAt: true,
        design: true,
      },
    }),
    prisma.celebration.count({ where }),
    prisma.celebration.count(),
    prisma.celebration.count({ where: { status: 'cancelled' } }),
    prisma.celebration.groupBy({
      by: ['occasion'],
      _count: true,
      orderBy: { _count: { occasion: 'desc' } },
    }),
    prisma.celebrationRsvp.count(),
  ]);
  const replies = await prisma.celebrationRsvp.groupBy({
    by: ['celebrationId', 'response'],
    where: { celebrationId: { in: list.map((c) => c.id) } },
    _count: true,
    _sum: { guests: true },
  });
  return {
    totals: { all, active: all - cancelled, cancelled, rsvps: rsvpTotal },
    occasions: byOccasion.map((o) => ({ label: o.occasion, count: o._count })),
    page,
    pageSize: PAGE,
    matching,
    celebrations: list.map(({ design, ...c }) => {
      const mine = replies.filter((x) => x.celebrationId === c.id);
      const count = (r: string) => mine.find((x) => x.response === r)?._count ?? 0;
      return {
        ...c,
        photoUrl: (design as { photoUrl?: string } | null)?.photoUrl ?? null,
        going: mine.find((x) => x.response === 'yes')?._sum.guests ?? 0,
        maybe: count('maybe'),
        no: count('no'),
      };
    }),
  };
};

const updateCelebration: Handler = async ({ req, res, prisma }) => {
  const b = (req.body ?? {}) as { id?: unknown; status?: unknown };
  if (typeof b.id !== 'string' || (b.status !== 'active' && b.status !== 'cancelled')) {
    return res.status(400).json({ error: 'Choose active or cancelled.' });
  }
  const c = await prisma.celebration.update({
    where: { id: b.id },
    data: { status: b.status },
    select: { id: true, status: true },
  });
  return { celebration: c };
};

/* ---------- Announcements ---------- */

type AnnouncementInput = Omit<
  Prisma.AnnouncementUncheckedCreateInput,
  'id' | 'createdAt' | 'updatedAt'
>;

function parseAnnouncement(body: unknown): { data: AnnouncementInput } | { error: string } {
  const b = (body ?? {}) as Record<string, unknown>;
  const str = (k: string, max: number) =>
    (typeof b[k] === 'string' ? (b[k] as string).trim() : '').slice(0, max);
  const kind = b.kind === 'image' ? 'image' : b.kind === 'text' ? 'text' : null;
  if (!kind) return { error: 'Choose text or image.' };
  const title = str('title', 80);
  const message = str('message', 280);
  const imageUrl = str('imageUrl', 600) || null;
  const imageAlt = str('imageAlt', 160);
  const linkUrl = str('linkUrl', 600) || null;
  const linkLabel = str('linkLabel', 30);
  const tone = ['info', 'promo', 'warning'].includes(String(b.tone)) ? String(b.tone) : 'info';
  const status = ['draft', 'live', 'ended'].includes(String(b.status)) ? String(b.status) : 'draft';
  const date = (k: string) => {
    if (!b[k]) return null;
    const d = new Date(String(b[k]));
    return Number.isNaN(d.getTime()) ? undefined : d;
  };
  const startsAt = date('startsAt');
  const endsAt = date('endsAt');

  if (kind === 'text' && !message) return { error: 'Write the message for the banner.' };
  if (kind === 'image') {
    if (!imageUrl || !/^https:\/\//.test(imageUrl))
      return { error: 'Upload an image or paste an https link to one.' };
    if (!imageAlt) return { error: 'Describe the image for people who cannot see it.' };
  }
  if (linkUrl && !/^(https:\/\/|\/(?!\/))/.test(linkUrl)) {
    return { error: 'Links must start with https:// or be a page on Pingvite, like /explore.' };
  }
  if (linkUrl && !linkLabel) return { error: 'Add a short label for the link, like "See events".' };
  if (startsAt === undefined || endsAt === undefined)
    return { error: 'One of the dates is not valid.' };
  if (startsAt && endsAt && endsAt <= startsAt)
    return { error: 'The end must be after the start.' };
  return {
    data: {
      kind,
      title,
      message,
      imageUrl: kind === 'image' ? imageUrl : null,
      imageAlt,
      linkUrl,
      linkLabel,
      tone,
      status,
      startsAt,
      endsAt,
    },
  };
}

const listAnnouncements: Handler = async ({ prisma }) => {
  const [list, stats] = await Promise.all([
    prisma.announcement.findMany({ orderBy: { createdAt: 'desc' } }),
    prisma.$queryRaw<Array<{ label: string; name: string; people: bigint }>>`
      SELECT label, name, count(DISTINCT visitor_id) people FROM ${EV}
      WHERE type = 'feature' AND name LIKE 'announcement_%' GROUP BY 1, 2`,
  ]);
  const stat = (id: string, name: string) =>
    num(stats.find((s) => s.label === id && s.name === name)?.people);
  return {
    announcements: list.map((a) => ({
      ...a,
      views: stat(a.id, 'announcement_view'),
      dismissals: stat(a.id, 'announcement_dismiss'),
      clicks: stat(a.id, 'announcement_click'),
    })),
  };
};

const createAnnouncement: Handler = async ({ req, res, prisma }) => {
  const parsed = parseAnnouncement(req.body);
  if ('error' in parsed) return res.status(400).json(parsed);
  res.status(201).json({ announcement: await prisma.announcement.create({ data: parsed.data }) });
};

const updateAnnouncement: Handler = async ({ req, res, prisma }) => {
  const b = (req.body ?? {}) as { id?: unknown; status?: unknown };
  if (typeof b.id !== 'string') return res.status(400).json({ error: 'Which announcement?' });
  // Just the status, from the list's quick actions.
  if (Object.keys(b).length === 2 && typeof b.status === 'string') {
    if (!['draft', 'live', 'ended'].includes(b.status))
      return res.status(400).json({ error: 'Unknown status.' });
    return {
      announcement: await prisma.announcement.update({
        where: { id: b.id },
        data: { status: b.status },
      }),
    };
  }
  const parsed = parseAnnouncement(req.body);
  if ('error' in parsed) return res.status(400).json(parsed);
  return {
    announcement: await prisma.announcement.update({ where: { id: b.id }, data: parsed.data }),
  };
};

const deleteAnnouncement: Handler = async ({ req, res, prisma }) => {
  const id = text(req.query.id);
  if (!id) return res.status(400).json({ error: 'Which announcement?' });
  await prisma.announcement.delete({ where: { id } });
  return { ok: true };
};

/* ---------- Settings ---------- */

const settings: Handler = async ({ prisma, admin }) => {
  const [events, oldest] = await Promise.all([
    prisma.analyticsEvent.count(),
    prisma.analyticsEvent.findFirst({ orderBy: { createdAt: 'asc' }, select: { createdAt: true } }),
  ]);
  const set = (k: string) => Boolean(process.env[k]);
  return {
    env: [
      { key: 'DATABASE_URL', set: set('DATABASE_URL'), purpose: 'Database connection' },
      { key: 'DIRECT_URL', set: set('DIRECT_URL'), purpose: 'Database migrations' },
      { key: 'SUPABASE_URL', set: set('SUPABASE_URL'), purpose: 'Photo uploads' },
      {
        key: 'SUPABASE_SERVICE_ROLE_KEY',
        set: set('SUPABASE_SERVICE_ROLE_KEY'),
        purpose: 'Photo uploads',
      },
      {
        key: 'ADMIN_PASSWORD',
        set: set('ADMIN_PASSWORD'),
        purpose:
          admin.source === 'saved'
            ? 'Not in use: a password set from this page is'
            : 'Signing in here, until you set a password on this page',
      },
      { key: 'VERCEL_TOKEN', set: set('VERCEL_TOKEN'), purpose: 'Vercel Web Analytics numbers' },
      {
        key: 'VERCEL_PROJECT_ID',
        set: set('VERCEL_PROJECT_ID'),
        purpose: 'Vercel Web Analytics numbers',
      },
      {
        key: 'VERCEL_TEAM_ID',
        set: set('VERCEL_TEAM_ID'),
        purpose: 'Only if the project belongs to a team',
      },
    ],
    analytics: { events, oldest: oldest?.createdAt ?? null },
    password: { source: admin.source },
  };
};

/** Saves a new admin password. Every other device is signed out; this one gets a new token. */
const changePassword: Handler = async ({ req, res, prisma, admin }) => {
  const body = (req.body ?? {}) as { current?: unknown; next?: unknown };
  const next = typeof body.next === 'string' ? body.next : '';
  const key = guessKey(req);
  if (lockedOut(key)) return res.status(429).json({ error: TOO_MANY });
  if (!(await checkPassword(admin, body.current))) {
    noteFailure(key);
    await slowDown();
    return res.status(400).json({ error: 'Your current password is not right.', field: 'current' });
  }
  clearFailures(key);
  if (next.length < ADMIN_PASSWORD_MIN || next.length > 200) {
    return res.status(400).json({
      error: `Use at least ${ADMIN_PASSWORD_MIN} characters.`,
      field: 'next',
    });
  }
  if (next === body.current) {
    return res
      .status(400)
      .json({ error: 'The new password is the same as the current one.', field: 'next' });
  }
  try {
    return newAdminToken(await saveAdminPassword(prisma, next));
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2021') {
      return res.status(503).json({
        error:
          'The database needs an update first (migration 0006_app_settings). Your password has not changed.',
      });
    }
    throw err;
  }
};

const purge: Handler = async ({ req, res, prisma }) => {
  const days = Number((req.body as { days?: unknown } | undefined)?.days);
  if (!Number.isInteger(days) || days < 30)
    return res.status(400).json({ error: 'Keep at least 30 days.' });
  const { count } = await prisma.analyticsEvent.deleteMany({
    where: { createdAt: { lt: new Date(Date.now() - days * 86_400_000) } },
  });
  return { deleted: count };
};

const ROUTES: Record<string, Handler> = {
  'GET overview': overview,
  'GET visitors': visitors,
  'GET screen-time': screenTime,
  'GET features': features,
  'GET growth': growth,
  'GET health': health,
  'GET users': users,
  'GET events': events,
  'PATCH events': updateEvent,
  'GET bookings': bookings,
  'GET celebrations': celebrations,
  'PATCH celebrations': updateCelebration,
  'GET announcements': listAnnouncements,
  'POST announcements': createAnnouncement,
  'PATCH announcements': updateAnnouncement,
  'DELETE announcements': deleteAnnouncement,
  'GET settings': settings,
  'POST purge': purge,
  'POST password': changePassword,
};
