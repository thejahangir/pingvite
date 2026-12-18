import { createHmac, timingSafeEqual } from 'node:crypto';
import type { VercelRequest } from '@vercel/node';

/** How long an admin stays signed in. */
const SESSION_MS = 12 * 3600_000;

export const adminConfigured = () => Boolean(process.env.ADMIN_PASSWORD);

const sign = (exp: number) =>
  createHmac('sha256', process.env.ADMIN_PASSWORD ?? '')
    .update(`pingvite-admin:${exp}`)
    .digest('base64url');

const same = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

export function checkPassword(password: unknown) {
  return (
    adminConfigured() && typeof password === 'string' && same(password, process.env.ADMIN_PASSWORD!)
  );
}

/** A signed, expiring token. Changing ADMIN_PASSWORD signs everyone out. */
export function newAdminToken() {
  const exp = Date.now() + SESSION_MS;
  return { token: `${exp}.${sign(exp)}`, expiresAt: new Date(exp).toISOString() };
}

export function isAdmin(req: VercelRequest) {
  if (!adminConfigured()) return false;
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const [expText, mac] = token.split('.');
  const exp = Number(expText);
  if (!mac || !Number.isFinite(exp) || exp < Date.now()) return false;
  return same(mac, sign(exp));
}

/* ---------- Date ranges ---------- */

export const RANGES = { '7d': 7, '30d': 30, '90d': 90, '12m': 365 } as const;
export type RangeKey = keyof typeof RANGES;

/** The chosen period and the one just before it, for comparisons. */
export function parseRange(value: unknown) {
  const key: RangeKey = typeof value === 'string' && value in RANGES ? (value as RangeKey) : '30d';
  const days = RANGES[key];
  const until = new Date();
  const since = new Date(until.getTime() - days * 86_400_000);
  const prevSince = new Date(since.getTime() - days * 86_400_000);
  // Buckets small enough to show a shape, few enough to read.
  const bucket: 'day' | 'week' | 'month' = days <= 31 ? 'day' : days <= 90 ? 'week' : 'month';
  return { key, days, since, until, prevSince, bucket };
}

/** Days are counted in India time, where most visitors are. */
export const TZ = 'Asia/Kolkata';

/** Turns rows from SQL (bigint counts) into plain numbers. */
export const num = (v: unknown) => (typeof v === 'bigint' ? Number(v) : Number(v ?? 0));

/** Change against the previous period, as a fraction; null when there is nothing to compare. */
export const change = (now: number, before: number) =>
  before > 0 ? (now - before) / before : now > 0 ? null : 0;

/* ---------- Vercel Web Analytics ---------- */

export const vercelConfigured = () =>
  Boolean(process.env.VERCEL_TOKEN && process.env.VERCEL_PROJECT_ID);

/**
 * Reads Vercel Web Analytics through its query API.
 * https://vercel.com/docs/analytics/web-analytics-api
 */
export async function vercelQuery<T = unknown>(
  path: 'visits/count' | 'visits/aggregate' | 'events/count' | 'events/aggregate',
  params: Record<string, string | number | undefined>
): Promise<T> {
  const qs = new URLSearchParams();
  qs.set('projectId', process.env.VERCEL_PROJECT_ID!);
  if (process.env.VERCEL_TEAM_ID) qs.set('teamId', process.env.VERCEL_TEAM_ID);
  for (const [k, v] of Object.entries(params)) if (v !== undefined) qs.set(k, String(v));
  const res = await fetch(`https://api.vercel.com/v1/query/web-analytics/${path}?${qs}`, {
    headers: { Authorization: `Bearer ${process.env.VERCEL_TOKEN}` },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(
      `Vercel Analytics answered ${res.status}${text ? `: ${text.slice(0, 160)}` : ''}`
    );
  }
  return (await res.json()) as T;
}
