/** Number and label formatting shared by the admin pages. */

export const fmtNum = (n: number) =>
  n >= 10_000
    ? new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(n)
    : new Intl.NumberFormat('en-IN').format(Math.round(n));

export const fmtPct = (f: number, digits = 0) => `${(f * 100).toFixed(digits)}%`;

/** 42s, 3m 05s, 1h 12m. */
export function fmtDuration(ms: number) {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${String(s % 60).padStart(2, '0')}s`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
}

export function fmtMoney(amount: number, currency: string) {
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-AE', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export const fmtDate = (d: string | Date) =>
  new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export const fmtDateTime = (d: string | Date) =>
  new Date(d).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });

/** "3 min ago", "2 h ago", "4 Dec". */
export function fmtAgo(d: string | Date) {
  const diff = Date.now() - new Date(d).getTime();
  if (diff < 60_000) return 'just now';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} min ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} h ago`;
  if (diff < 7 * 86_400_000) return `${Math.floor(diff / 86_400_000)} d ago`;
  return new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

/** Axis and tooltip labels for a bucket key such as 2026-12-14. */
export function fmtBucket(key: string, bucket: 'day' | 'week' | 'month', long = false) {
  const d = new Date(`${key}T00:00:00Z`);
  const opts: Intl.DateTimeFormatOptions =
    bucket === 'month'
      ? { month: long ? 'long' : 'short', year: long ? 'numeric' : '2-digit', timeZone: 'UTC' }
      : { day: 'numeric', month: 'short', timeZone: 'UTC' };
  const text = d.toLocaleDateString('en-GB', opts);
  return bucket === 'week' && long ? `Week of ${text}` : text;
}

const COUNTRY = new Intl.DisplayNames(['en'], { type: 'region' });
export function countryName(code: string) {
  if (!code || code === 'Unknown' || code.length !== 2) return 'Unknown';
  try {
    return COUNTRY.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

/** Plain names for the tracked features. */
export const FEATURE_LABELS: Record<string, { label: string; area: string }> = {
  search: { label: 'Search', area: 'Discover' },
  city_change: { label: 'Change city', area: 'Discover' },
  map_view: { label: 'City map', area: 'Discover' },
  save_event: { label: 'Save an event', area: 'Discover' },
  share_link: { label: 'Copy event link', area: 'Discover' },
  ping_add: { label: 'Add to Ping shortlist', area: 'Ping' },
  ping_share: { label: 'Share a Ping shortlist', area: 'Ping' },
  booking_start: { label: 'Choose tickets', area: 'Booking' },
  booking_complete: { label: 'Book tickets', area: 'Booking' },
  ticket_print: { label: 'Print a ticket', area: 'Booking' },
  calendar_add: { label: 'Add to calendar', area: 'Booking' },
  event_create: { label: 'Publish an event', area: 'Hosting' },
  cover_upload: { label: 'Upload a cover photo', area: 'Hosting' },
  invitation_create: { label: 'Create an invitation card', area: 'Hosting' },
  celebration_create: { label: 'Create a celebration', area: 'Celebrations' },
  celebration_rsvp: { label: 'Reply to a celebration', area: 'Celebrations' },
  theme_change: { label: 'Change theme', area: 'Account' },
  profile_update: { label: 'Update profile', area: 'Account' },
  sign_up: { label: 'Create an account', area: 'Account' },
};

export const featureLabel = (name: string) =>
  FEATURE_LABELS[name]?.label ?? name.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

export const OCCASION_LABELS: Record<string, string> = {
  birthday: 'Birthday',
  anniversary: 'Anniversary',
  wedding: 'Wedding',
  engagement: 'Engagement',
  'get-together': 'Get-together',
  dinner: 'Dinner party',
  'baby-shower': 'Baby shower',
  housewarming: 'Housewarming',
  festival: 'Festival',
  farewell: 'Farewell',
};
