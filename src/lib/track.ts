import { track as vercelTrack } from '@vercel/analytics';

/**
 * Anonymous usage tracking for the admin pages: page views, time on a page,
 * features used, errors and speed. A random id per browser, never a name or
 * email. Visitors who ask not to be tracked (Do Not Track or Global Privacy
 * Control) are left out.
 */

const ENDPOINT = '/api/site/collect';
const VISITOR_KEY = 'pingvite_vid';
const SESSION_KEY = 'pingvite_sid';
/** A visit ends after 30 minutes without activity. */
const SESSION_IDLE_MS = 30 * 60_000;
const FLUSH_MS = 10_000;
const MAX_ERRORS_PER_PAGE = 5;

type EventType = 'pageview' | 'page_time' | 'feature' | 'error' | 'api_error' | 'vital';
interface Queued {
  t: EventType;
  n?: string;
  p: string;
  val?: number;
  l?: string;
  r?: string;
  nw?: boolean;
  ts: number;
}

const randomId = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return btoa(String.fromCharCode(...bytes)).replace(/[+/=]/g, (c) =>
    c === '+' ? '-' : c === '/' ? '_' : ''
  );
};

const optedOut = () => {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  return nav.doNotTrack === '1' || nav.globalPrivacyControl === true;
};

/** Invitation, shortlist and celebration links are private: keep only the kind of page. */
export function cleanPath(pathname: string) {
  return pathname.replace(/^\/(ping|invite|celebrate)\/.+/, '/$1/…').slice(0, 200) || '/';
}

let enabled = false;
let visitorId = '';
let isNewVisitor = false;
let queue: Queued[] = [];
let currentPath = '';
let visibleSince = 0;
let visibleMs = 0;
let errorsThisPage = 0;

function sessionId() {
  const now = Date.now();
  try {
    const saved = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null') as {
      id: string;
      at: number;
    } | null;
    const id = saved && now - saved.at < SESSION_IDLE_MS ? saved.id : randomId();
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ id, at: now }));
    return id;
  } catch {
    return randomId();
  }
}

function push(e: Omit<Queued, 'ts' | 'p'> & { p?: string }) {
  if (!enabled) return;
  queue.push({ p: currentPath || cleanPath(location.pathname), ts: Date.now(), ...e });
  if (queue.length >= 30) flush();
}

function flush(leaving = false) {
  if (!queue.length) return;
  const body = JSON.stringify({ v: visitorId, s: sessionId(), e: queue.splice(0, 40) });
  // sendBeacon survives the tab closing; fetch with keepalive is the fallback.
  const sent = leaving && navigator.sendBeacon?.(ENDPOINT, body);
  if (!sent) {
    void originalFetch?.(ENDPOINT, {
      method: 'POST',
      body,
      keepalive: true,
      headers: { 'Content-Type': 'text/plain' },
    }).catch(() => {});
  }
  if (queue.length) flush(leaving);
}

/* ---------- Time on page ---------- */

function pauseClock() {
  if (visibleSince) visibleMs += Date.now() - visibleSince;
  visibleSince = 0;
}

function resumeClock() {
  if (!visibleSince && document.visibilityState === 'visible') visibleSince = Date.now();
}

function endPage() {
  pauseClock();
  if (currentPath && visibleMs > 0)
    push({ t: 'page_time', p: currentPath, val: Math.round(visibleMs) });
  visibleMs = 0;
}

/** Call on every route change. */
export function trackPageview(pathname: string) {
  if (!enabled) return;
  const path = cleanPath(pathname);
  if (path === currentPath) return;
  endPage();
  currentPath = path;
  errorsThisPage = 0;
  push({
    t: 'pageview',
    p: path,
    r: document.referrer || undefined,
    nw: isNewVisitor || undefined,
  });
  isNewVisitor = false;
  resumeClock();
}

/**
 * Something a visitor did: saved an event, booked, shared. Also sent to
 * Vercel Web Analytics as a custom event (shown on Vercel's Pro plan).
 */
export function trackFeature(name: string, label?: string) {
  try {
    vercelTrack(name, label ? { label: label.slice(0, 120) } : undefined);
  } catch {
    // Analytics must never break the feature itself.
  }
  push({ t: 'feature', n: name, l: label?.slice(0, 120) });
}

/* ---------- Errors ---------- */

function trackError(message: string) {
  if (errorsThisPage >= MAX_ERRORS_PER_PAGE) return;
  errorsThisPage += 1;
  push({ t: 'error', n: message.replace(/\s+/g, ' ').slice(0, 160) });
}

let originalFetch: typeof fetch | undefined;

/** Records failed calls to our own API, so App Health can show them. */
function watchApi() {
  originalFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const own = url.startsWith('/api/') && !url.startsWith(ENDPOINT);
    const method = (
      init?.method ?? (input instanceof Request ? input.method : 'GET')
    ).toUpperCase();
    const route = url
      .split('?')[0]
      .replace(/\/(celebrations|pings|invitations|events)\/[^/]+$/, '/$1/:slug');
    try {
      const res = await originalFetch!(input, init);
      if (own && res.status >= 500)
        push({ t: 'api_error', n: `${method} ${route} → ${res.status}` });
      return res;
    } catch (err) {
      if (own && !(err instanceof DOMException && err.name === 'AbortError')) {
        push({ t: 'api_error', n: `${method} ${route} → network error` });
      }
      throw err;
    }
  };
}

/* ---------- Speed (Core Web Vitals) ---------- */

function watchVitals() {
  const vitals: Record<string, number> = {};
  const observe = (type: string, fn: (entries: PerformanceEntry[]) => void) => {
    try {
      const po = new PerformanceObserver((list) => fn(list.getEntries()));
      po.observe({ type, buffered: true } as PerformanceObserverInit);
    } catch {
      // Not supported in this browser.
    }
  };
  observe('largest-contentful-paint', (entries) => {
    const last = entries[entries.length - 1];
    if (last) vitals.LCP = last.startTime;
  });
  observe('paint', (entries) => {
    const fcp = entries.find((e) => e.name === 'first-contentful-paint');
    if (fcp) vitals.FCP = fcp.startTime;
  });
  let cls = 0;
  observe('layout-shift', (entries) => {
    for (const e of entries as Array<
      PerformanceEntry & { value: number; hadRecentInput: boolean }
    >) {
      if (!e.hadRecentInput) cls += e.value;
    }
    vitals.CLS = cls;
  });
  observe('event', (entries) => {
    for (const e of entries as Array<PerformanceEntry & { interactionId?: number }>) {
      if (e.interactionId) vitals.INP = Math.max(vitals.INP ?? 0, e.duration);
    }
  });
  const nav = performance.getEntriesByType('navigation')[0] as
    PerformanceNavigationTiming | undefined;
  if (nav) vitals.TTFB = nav.responseStart;

  let sent = false;
  return () => {
    if (sent) return;
    sent = true;
    for (const [name, value] of Object.entries(vitals)) {
      if (Number.isFinite(value) && value >= 0) {
        push({
          t: 'vital',
          n: name,
          val: Math.round(value * (name === 'CLS' ? 1000 : 1)) / (name === 'CLS' ? 1000 : 1),
        });
      }
    }
  };
}

/** Starts tracking. Call once, outside the admin pages. */
export function startTracking() {
  if (enabled || typeof window === 'undefined' || optedOut()) return;
  enabled = true;
  try {
    visitorId = localStorage.getItem(VISITOR_KEY) ?? '';
    if (!visitorId) {
      visitorId = randomId();
      isNewVisitor = true;
      localStorage.setItem(VISITOR_KEY, visitorId);
    }
  } catch {
    visitorId = randomId();
  }

  watchApi();
  const sendVitals = watchVitals();
  window.addEventListener('error', (e) => trackError(e.message || 'Script error'));
  window.addEventListener('unhandledrejection', (e) => {
    const reason = e.reason as { message?: string } | undefined;
    trackError(`Unhandled: ${reason?.message ?? String(e.reason)}`);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      pauseClock();
      sendVitals();
      // Report reading time so far; it continues if they come back.
      if (currentPath && visibleMs > 0) {
        push({ t: 'page_time', p: currentPath, val: Math.round(visibleMs) });
        visibleMs = 0;
      }
      flush(true);
    } else {
      resumeClock();
    }
  });
  window.addEventListener('pagehide', () => {
    endPage();
    sendVitals();
    flush(true);
  });
  setInterval(() => flush(), FLUSH_MS);
}
