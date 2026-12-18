import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';

/**
 * Accounts for visitors: password hashing and a signed session cookie.
 * The cookie is HttpOnly, so page scripts cannot read it.
 */

const COOKIE = 'pv_session';
/** People stay signed in for 30 days. */
const SESSION_S = 30 * 86_400;

/**
 * The key that signs sessions. AUTH_SECRET if set; otherwise one derived
 * from the database password, which is also secret and already set.
 */
function secret() {
  const own = process.env.AUTH_SECRET;
  if (own) return own;
  const db = process.env.DATABASE_URL ?? '';
  return createHash('sha256').update(`pingvite-session:${db}`).digest('hex');
}

const sign = (payload: string) =>
  createHmac('sha256', secret()).update(payload).digest('base64url');

const same = (a: string | Buffer, b: string | Buffer) => {
  const x = Buffer.isBuffer(a) ? a : Buffer.from(a);
  const y = Buffer.isBuffer(b) ? b : Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/* ---------- Passwords ---------- */

const N = 16384;
const R = 8;
const P = 1;
const KEYLEN = 64;

const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(
      password.normalize('NFKC'),
      salt,
      KEYLEN,
      { N, r: R, p: P, maxmem: 64 * 1024 * 1024 },
      (err, key) => (err ? reject(err) : resolve(key))
    )
  );

/** scrypt$N$r$p$salt$hash */
export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return `scrypt$${N}$${R}$${P}$${salt.toString('base64url')}$${key.toString('base64url')}`;
}

/** Accounts made by a booking or an event before sign-in existed have no real password. */
export const hasRealPassword = (stored: string) => stored.startsWith('scrypt$');

const DUMMY_SALT = randomBytes(16);

export async function verifyPassword(password: string, stored: string | null) {
  if (!stored || !hasRealPassword(stored)) {
    // Take the same time either way, so timing does not reveal which emails have accounts.
    await derive(password, DUMMY_SALT);
    return false;
  }
  const [, , , , saltText, hashText] = stored.split('$');
  const key = await derive(password, Buffer.from(saltText, 'base64url'));
  return same(key, Buffer.from(hashText, 'base64url'));
}

/* ---------- Sessions ---------- */

const secure = (req: VercelRequest) =>
  req.headers['x-forwarded-proto'] === 'https' || Boolean(process.env.VERCEL);

export function setSession(req: VercelRequest, res: VercelResponse, userId: string) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_S;
  const payload = `${userId}.${exp}`;
  res.setHeader(
    'Set-Cookie',
    `${COOKIE}=${payload}.${sign(payload)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_S}${
      secure(req) ? '; Secure' : ''
    }`
  );
}

export function clearSession(req: VercelRequest, res: VercelResponse) {
  res.setHeader(
    'Set-Cookie',
    `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure(req) ? '; Secure' : ''}`
  );
}

function readCookie(req: VercelRequest, name: string) {
  const header = req.headers.cookie ?? '';
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name)
      return decodeURIComponent(part.slice(i + 1).trim());
  }
  return '';
}

/** The signed-in person's id, or null. */
export function sessionUserId(req: VercelRequest) {
  const raw = readCookie(req, COOKIE);
  const [userId, expText, mac] = raw.split('.');
  const exp = Number(expText);
  if (!userId || !mac || !Number.isFinite(exp) || exp * 1000 < Date.now()) return null;
  return same(mac, sign(`${userId}.${exp}`)) ? userId : null;
}

/* ---------- Checks ---------- */

export const normalEmail = (v: unknown) =>
  typeof v === 'string' ? v.trim().toLowerCase().slice(0, 160) : '';
export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
export const PASSWORD_MIN = 8;

/**
 * Slows repeated wrong passwords. Per server instance, so it is a speed bump
 * rather than a wall; enough to stop casual guessing.
 */
const failures = new Map<string, { n: number; until: number }>();
const WINDOW_MS = 15 * 60_000;
const MAX_FAILS = 8;

export function lockedOut(key: string) {
  const f = failures.get(key);
  return Boolean(f && f.n >= MAX_FAILS && f.until > Date.now());
}

export function noteFailure(key: string) {
  const now = Date.now();
  const f = failures.get(key);
  const next =
    f && f.until > now ? { n: f.n + 1, until: f.until } : { n: 1, until: now + WINDOW_MS };
  failures.set(key, next);
  if (failures.size > 5000) failures.clear();
}

export const clearFailures = (key: string) => failures.delete(key);
