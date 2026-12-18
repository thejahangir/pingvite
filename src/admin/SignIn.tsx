import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Megaphone,
  ShieldCheck,
  TriangleAlert,
  Users,
} from 'lucide-react';
import { PingviteLogo } from '../components/PingviteLogo';
import { signIn } from './api';

const INSIDE = [
  { icon: BarChart3, title: 'Insights', text: 'Visitors, screen time, feature use and growth' },
  { icon: Users, title: 'Manage', text: 'Users, events, bookings and celebrations' },
  { icon: Megaphone, title: 'Announcements', text: 'Banners and pop-ups for everyone on the site' },
  { icon: Activity, title: 'App health', text: 'Errors, page speed and services' },
];

/** The admin sign-in: one team password, kept on the server. */
export const AdminSignIn: React.FC = () => {
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [error, setError] = useState<{ text: string; setup?: boolean } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.title = 'Sign in · Pingvite Admin';
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) {
      setError({ text: 'Enter the admin password.' });
      input.current?.focus();
      return;
    }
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
      setPassword('');
      input.current?.focus();
    } finally {
      setBusy(false);
    }
  };

  const checkCaps = (e: React.KeyboardEvent) =>
    setCapsLock(e.getModifierState?.('CapsLock') ?? false);

  return (
    <div className="flex min-h-screen bg-white text-black">
      {/* What is inside, on large screens */}
      <aside className="relative hidden w-[44%] max-w-[700px] overflow-hidden bg-ink text-snow lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-14">
        {/* Soft brand glow and a faint grid, for a control-room feel. */}
        <div
          className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-[#fb6107]/25 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-40 right-[-6rem] h-96 w-96 rounded-full bg-[#7cb518]/15 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:linear-gradient(to_right,#fff_1px,transparent_1px),linear-gradient(to_bottom,#fff_1px,transparent_1px)] [background-size:44px_44px]"
          aria-hidden="true"
        />

        <div className="relative flex items-center gap-3">
          <PingviteLogo size="lg" onDark />
          <span className="rounded-full bg-snow px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-ink">
            Admin
          </span>
        </div>

        <div className="relative">
          <h2 className="max-w-md text-4xl font-extrabold leading-[1.05] tracking-tight xl:text-5xl">
            Everything about Pingvite, in one place.
          </h2>
          <ul className="mt-8 grid gap-3">
            {INSIDE.map((i) => (
              <li
                key={i.title}
                className="flex items-center gap-4 rounded-2xl border border-snow/10 bg-snow/[0.04] px-4 py-3.5 backdrop-blur-sm"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#fb6107]/15 text-[#fb6107]">
                  <i.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-sm font-extrabold">{i.title}</span>
                  <span className="block text-xs text-snow/60">{i.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative flex items-center gap-2 text-xs text-snow/50">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          Hidden from search engines. Visits here are not counted as site traffic.
        </p>
      </aside>

      {/* The form */}
      <main className="flex flex-1 flex-col bg-cream lg:bg-white">
        <div className="flex items-center justify-between px-5 py-5 sm:px-8">
          <span className="flex items-center gap-2 lg:invisible">
            <PingviteLogo size="sm" />
            <span className="rounded-full bg-black px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
              Admin
            </span>
          </span>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-bold text-black/60 transition hover:bg-black/[0.05] hover:text-black"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Pingvite
          </Link>
        </div>

        <div className="flex flex-1 items-center justify-center px-5 pb-16 sm:px-8">
          <form
            onSubmit={submit}
            noValidate
            className="w-full max-w-[400px] rounded-[28px] border border-black/10 bg-white p-7 shadow-editorial sm:p-8 lg:border-0 lg:p-0 lg:shadow-none"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#fb6107]/10 text-[#e15403]">
              <KeyRound className="h-6 w-6" aria-hidden="true" />
            </span>
            <h1 className="mt-5 text-3xl font-extrabold tracking-tight">Admin sign in</h1>
            <p className="mt-2 text-sm text-black/60">
              For the Pingvite team. Enter the admin password to continue.
            </p>

            <label htmlFor="admin-password" className="mt-7 block text-sm font-bold">
              Admin password
            </label>
            <div className="relative mt-1.5">
              <KeyRound className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-black/35" />
              <input
                ref={input}
                id="admin-password"
                type={show ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError(null);
                }}
                onKeyDown={checkCaps}
                onKeyUp={checkCaps}
                autoComplete="current-password"
                autoFocus
                placeholder="••••••••••••"
                aria-invalid={Boolean(error && !error.setup)}
                aria-describedby={error ? 'admin-error' : capsLock ? 'admin-caps' : undefined}
                className="w-full rounded-2xl border border-black/15 bg-white py-3 pl-11 pr-12 text-[15px] text-black outline-none transition placeholder:text-black/30 focus:border-[#fb6107] focus:ring-4 focus:ring-[#fb6107]/15 aria-[invalid=true]:border-danger"
              />
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                aria-label={show ? 'Hide password' : 'Show password'}
                aria-pressed={show}
                className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl text-black/45 transition hover:bg-cream hover:text-black"
              >
                {show ? (
                  <EyeOff className="h-[18px] w-[18px]" />
                ) : (
                  <Eye className="h-[18px] w-[18px]" />
                )}
              </button>
            </div>
            {capsLock && !error && (
              <p
                id="admin-caps"
                className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-[#b45309] dark:text-[#fbb02d]"
              >
                <TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" /> Caps Lock is on
              </p>
            )}

            {error && (
              <div
                id="admin-error"
                role="alert"
                className="mt-4 rounded-2xl bg-danger/10 px-4 py-3 text-sm font-semibold text-danger"
              >
                {error.text}
                {error.setup && (
                  <span className="mt-1 block font-normal text-black/70">
                    Set <code className="font-mono text-xs">ADMIN_PASSWORD</code> in{' '}
                    <code className="font-mono text-xs">.env</code> and in Vercel&apos;s Environment
                    Variables, then restart or redeploy.
                  </span>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="group mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-[#fb6107] py-3.5 text-[15px] font-extrabold text-snow shadow-md transition hover:bg-[#e15403] disabled:opacity-70"
            >
              {busy ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-label="Signing in" />
              ) : (
                <>
                  Sign in
                  <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                </>
              )}
            </button>

            <p className="mt-6 text-center text-xs leading-relaxed text-black/50">
              You stay signed in on this device for 12 hours. Change the password any time under
              Settings.
            </p>
          </form>
        </div>
      </main>
    </div>
  );
};
