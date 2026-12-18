import React, { lazy, Suspense, useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation, useSearchParams } from 'react-router-dom';
import {
  Activity,
  CalendarDays,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  LayoutDashboard,
  Loader2,
  LogOut,
  Megaphone,
  Menu,
  MousePointerClick,
  PartyPopper,
  Settings,
  ShieldCheck,
  Ticket,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { PingviteLogo } from '../components/PingviteLogo';
import { ThemeSwitch } from '../components/ThemeToggle';
import { session, signIn } from './api';

const page = <K extends string>(load: () => Promise<Record<K, React.ComponentType>>, name: K) =>
  lazy(() => load().then((m) => ({ default: m[name] })));

const Overview = page(() => import('./pages/Overview'), 'Overview');
const Visitors = page(() => import('./pages/Visitors'), 'Visitors');
const ScreenTime = page(() => import('./pages/ScreenTime'), 'ScreenTime');
const Features = page(() => import('./pages/Features'), 'Features');
const Growth = page(() => import('./pages/Growth'), 'Growth');
const UsersPage = page(() => import('./pages/Users'), 'UsersPage');
const EventsPage = page(() => import('./pages/Events'), 'EventsPage');
const Bookings = page(() => import('./pages/Bookings'), 'Bookings');
const Celebrations = page(() => import('./pages/Celebrations'), 'Celebrations');
const Announcements = page(() => import('./pages/Announcements'), 'AnnouncementsPage');
const Health = page(() => import('./pages/Health'), 'Health');
const SettingsPage = page(() => import('./pages/Settings'), 'SettingsPage');

const NAV = [
  {
    group: 'Insights',
    items: [
      { to: '', label: 'Overview', icon: LayoutDashboard },
      { to: 'visitors', label: 'Visitors', icon: Users },
      { to: 'screen-time', label: 'Screen time', icon: Clock },
      { to: 'features', label: 'Feature use', icon: MousePointerClick },
      { to: 'growth', label: 'Growth', icon: TrendingUp },
    ],
  },
  {
    group: 'Manage',
    items: [
      { to: 'users', label: 'Users', icon: ShieldCheck },
      { to: 'events', label: 'Events', icon: CalendarDays },
      { to: 'bookings', label: 'Bookings', icon: Ticket },
      { to: 'celebrations', label: 'Celebrations', icon: PartyPopper },
      { to: 'announcements', label: 'Announcements', icon: Megaphone },
    ],
  },
  {
    group: 'System',
    items: [
      { to: 'health', label: 'App health', icon: Activity },
      { to: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

/** The admin area at /admin: sign-in, then a sidebar of pages. */
export const AdminApp: React.FC = () => {
  const s = session.use();
  useEffect(() => {
    // Keep admin pages out of search engines.
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);
  return s ? <Shell /> : <SignIn />;
};

const SignIn: React.FC = () => {
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; setup?: boolean } | null>(null);
  useEffect(() => {
    document.title = 'Sign in · Pingvite Admin';
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return;
    setBusy(true);
    setError(null);
    try {
      await signIn(password);
    } catch (err) {
      const status = (err as { status?: number }).status;
      setError({
        text: err instanceof Error ? err.message : 'Could not sign in.',
        setup: status === 503,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-cream px-4 text-black">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center justify-center gap-2">
          <PingviteLogo />
          <span className="rounded-full bg-black px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-white">
            Admin
          </span>
        </div>
        <form
          onSubmit={submit}
          className="rounded-[24px] border border-black/10 bg-white p-6 shadow-editorial"
        >
          <h1 className="text-xl font-extrabold">Sign in to the admin</h1>
          <p className="mt-1 text-sm text-black/60">For the Pingvite team only.</p>
          <label
            htmlFor="admin-password"
            className="mt-5 block text-xs font-extrabold uppercase tracking-wider text-black/60"
          >
            Admin password
          </label>
          <div className="relative mt-1.5">
            <input
              id="admin-password"
              type={show ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              autoFocus
              aria-invalid={Boolean(error && !error.setup)}
              className="w-full rounded-xl border border-black/15 bg-white px-3.5 py-2.5 pr-11 text-sm outline-none focus:border-[#fb6107] focus:ring-4 focus:ring-[#fb6107]/15"
            />
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              aria-label={show ? 'Hide password' : 'Show password'}
              className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-black/50 hover:text-black"
            >
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {error && (
            <p
              role="alert"
              className="mt-3 rounded-xl bg-danger/10 px-3 py-2 text-xs font-semibold text-danger"
            >
              {error.text}
              {error.setup && (
                <span className="mt-1 block font-normal text-black/70">
                  Set <code className="font-mono">ADMIN_PASSWORD</code> in{' '}
                  <code className="font-mono">.env</code> and in Vercel&apos;s Environment
                  Variables, then restart or redeploy.
                </span>
              )}
            </p>
          )}
          <button
            type="submit"
            disabled={busy || !password}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#fb6107] py-3 text-sm font-extrabold text-snow transition hover:bg-[#e15403] disabled:opacity-60"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Sign in
          </button>
        </form>
        <Link
          to="/"
          className="mt-5 block text-center text-xs font-bold text-black/55 hover:text-black"
        >
          ← Back to Pingvite
        </Link>
      </div>
    </div>
  );
};

const Shell: React.FC = () => {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const [params] = useSearchParams();
  const range = params.get('range');
  const suffix = range ? `?range=${range}` : '';

  const current = NAV.flatMap((g) => g.items).find((i) =>
    i.to
      ? location.pathname.startsWith(`/admin/${i.to}`)
      : location.pathname.replace(/\/$/, '') === '/admin'
  );
  useEffect(() => {
    document.title = `${current?.label ?? 'Admin'} · Pingvite Admin`;
    setOpen(false);
  }, [current, location.pathname]);

  const nav = (
    <nav aria-label="Admin" className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
      {NAV.map((g) => (
        <div key={g.group}>
          <div className="mb-1.5 px-3 text-[11px] font-extrabold uppercase tracking-wider text-black/40">
            {g.group}
          </div>
          <ul className="space-y-0.5">
            {g.items.map((i) => (
              <li key={i.label}>
                <NavLink
                  to={`/admin${i.to ? `/${i.to}` : ''}${suffix}`}
                  end={!i.to}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition ${
                      isActive
                        ? 'bg-[#fb6107]/10 text-[#e15403]'
                        : 'text-black/70 hover:bg-black/[0.04] hover:text-black'
                    }`
                  }
                >
                  <i.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {i.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );

  const footer = (
    <div className="space-y-3 border-t border-black/10 p-4">
      <ThemeSwitch />
      <div className="flex items-center justify-between gap-2">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-black/60 hover:text-black"
        >
          <ExternalLink className="h-3.5 w-3.5" /> View site
        </Link>
        <button
          type="button"
          onClick={() => session.set(null)}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-black/60 hover:text-danger"
        >
          <LogOut className="h-3.5 w-3.5" /> Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-cream text-black">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-black/10 bg-white lg:flex">
        <div className="flex h-16 items-center gap-2 border-b border-black/10 px-5">
          <PingviteLogo />
          <span className="rounded-full bg-black px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
            Admin
          </span>
        </div>
        {nav}
        {footer}
      </aside>

      {/* Phone and tablet header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-black/10 bg-white/90 px-4 backdrop-blur lg:hidden">
        <div className="flex items-center gap-2">
          <PingviteLogo />
          <span className="rounded-full bg-black px-2 py-0.5 text-[10px] font-extrabold uppercase text-white">
            Admin
          </span>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open admin menu"
          aria-expanded={open}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-black/10"
        >
          <Menu className="h-5 w-5" />
        </button>
      </header>
      {open && (
        <div
          className="fixed inset-0 z-40 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Admin menu"
        >
          <div
            data-state="open"
            className="motion-fade absolute inset-0 bg-ink/40"
            onClick={() => setOpen(false)}
          />
          <div
            data-state="open"
            className="motion-pop absolute inset-y-0 left-0 flex w-72 origin-left flex-col bg-white shadow-2xl"
          >
            <div className="flex h-14 items-center justify-between border-b border-black/10 px-4">
              <PingviteLogo />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close admin menu"
                className="flex h-9 w-9 items-center justify-center rounded-full"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {nav}
            {footer}
          </div>
        </div>
      )}

      <main className="px-4 py-8 sm:px-6 lg:ml-60 lg:px-10">
        <div className="mx-auto max-w-7xl">
          <Suspense
            fallback={
              <div className="flex items-center gap-2 py-20 text-sm text-black/55">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading…
              </div>
            }
          >
            <Routes>
              <Route index element={<Overview />} />
              <Route path="visitors" element={<Visitors />} />
              <Route path="screen-time" element={<ScreenTime />} />
              <Route path="features" element={<Features />} />
              <Route path="growth" element={<Growth />} />
              <Route path="users" element={<UsersPage />} />
              <Route path="events" element={<EventsPage />} />
              <Route path="bookings" element={<Bookings />} />
              <Route path="celebrations" element={<Celebrations />} />
              <Route path="announcements" element={<Announcements />} />
              <Route path="health" element={<Health />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="*" element={<Overview />} />
            </Routes>
          </Suspense>
        </div>
      </main>
    </div>
  );
};
