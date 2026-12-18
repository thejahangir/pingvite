import React, { useEffect, useId, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Heart,
  Loader2,
  Lock,
  Mail,
  PartyPopper,
  QrCode,
  Ticket,
  UserRound,
} from 'lucide-react';
import { AuthError, usePingvite } from '../context/PingviteContext';
import { PingviteLogo } from '../components/PingviteLogo';

type Mode = 'signin' | 'register';
type Field = 'name' | 'email' | 'password';

const PHOTO =
  'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?auto=format&fit=crop&w=1600&q=80';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PASSWORD_MIN = 8;

/** Only pages on this site, so a link cannot send people elsewhere after signing in. */
function safeNext(raw: string | null) {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/login')) return null;
  return raw;
}

/** A rough guide, not a rule: length counts most, then a mix of characters. */
function strength(pw: string) {
  if (!pw) return { score: 0, label: '' };
  let score = pw.length >= PASSWORD_MIN ? 1 : 0;
  if (pw.length >= 12) score += 1;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score += 1;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score += 1;
  if (pw.length < PASSWORD_MIN)
    return { score: 0, label: `${PASSWORD_MIN - pw.length} more characters` };
  return { score, label: ['Too short', 'Okay', 'Good', 'Strong', 'Very strong'][score] };
}

const inputClass =
  'w-full rounded-2xl border border-black/15 bg-white py-3 pl-11 pr-4 text-[15px] text-black outline-none transition placeholder:text-black/35 focus:border-[#fb6107] focus:ring-4 focus:ring-[#fb6107]/15 aria-[invalid=true]:border-danger';

export const LoginPage: React.FC = () => {
  const { user, authStatus, signIn, register } = usePingvite();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const next = safeNext(params.get('next'));
  const mode: Mode = params.get('mode') === 'register' ? 'register' : 'signin';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; field?: Field } | null>(null);
  const [forgotOpen, setForgotOpen] = useState(false);
  const ids = useId();
  const refs = {
    name: useRef<HTMLInputElement>(null),
    email: useRef<HTMLInputElement>(null),
    password: useRef<HTMLInputElement>(null),
  };

  useEffect(() => {
    document.title = mode === 'register' ? 'Create your account · Pingvite' : 'Sign in · Pingvite';
  }, [mode]);

  // Move to the first field when switching between signing in and registering.
  useEffect(() => {
    setError(null);
    setForgotOpen(false);
    (mode === 'register' ? refs.name : refs.email).current?.focus();
  }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps

  if (authStatus === 'signed-in' && user && !busy) {
    return <Navigate to={next ?? '/dashboard'} replace />;
  }

  const switchTo = (m: Mode) => {
    const p = new URLSearchParams(params);
    if (m === 'register') p.set('mode', 'register');
    else p.delete('mode');
    setParams(p, { replace: true });
  };

  const fail = (text: string, field?: Field) => {
    setError({ text, field });
    if (field) refs[field].current?.focus();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (mode === 'register' && name.trim().length < 2)
      return fail('Please tell us your name.', 'name');
    if (!EMAIL.test(cleanEmail)) return fail('Enter the email address you use.', 'email');
    if (!password) return fail('Enter your password.', 'password');
    if (mode === 'register' && password.length < PASSWORD_MIN) {
      return fail(`Use at least ${PASSWORD_MIN} characters for your password.`, 'password');
    }
    setBusy(true);
    setError(null);
    try {
      if (mode === 'register') await register(name.trim(), cleanEmail, password);
      else await signIn(cleanEmail, password);
      navigate(next ?? '/dashboard', { replace: true });
    } catch (err) {
      const field = err instanceof AuthError ? err.field : undefined;
      fail(err instanceof Error ? err.message : 'Something went wrong. Please try again.', field);
      setBusy(false);
    }
  };

  const pw = strength(password);
  const errorFor = (f: Field) => (error?.field === f ? error.text : null);

  return (
    <div className="flex min-h-screen bg-white text-black">
      {/* The photo side, on large screens */}
      <aside className="relative hidden w-[46%] max-w-[760px] overflow-hidden bg-ink lg:block">
        <img src={PHOTO} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div
          className="absolute inset-0 bg-gradient-to-t from-ink via-ink/55 to-ink/10"
          aria-hidden="true"
        />
        <div className="relative flex h-full flex-col justify-between p-10 xl:p-14">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 self-start text-snow"
            aria-label="Pingvite home"
          >
            <PingviteLogo size="lg" onDark />
          </Link>

          <div>
            {/* A sample pass, to show what an account keeps for you. */}
            <div
              className="mb-10 w-72 rotate-[-4deg] rounded-[22px] bg-snow/95 p-4 text-ink shadow-2xl backdrop-blur"
              aria-hidden="true"
            >
              <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-[#e15403]">
                <span>Instant pass</span>
                <span className="rounded-full bg-[#7cb518]/20 px-2 py-0.5 text-olive">
                  Confirmed
                </span>
              </div>
              <div className="mt-2 text-lg font-extrabold leading-tight">
                Harbour Echoes: Indie Night Live
              </div>
              <div className="mt-1 text-xs font-semibold text-ink/60">
                Sat · 7:00 PM · Lower Parel, Mumbai
              </div>
              <div className="mt-3 flex items-end justify-between border-t border-dashed border-ink/20 pt-3">
                <div className="text-xs">
                  <div className="font-semibold text-ink/50">Admit</div>
                  <div className="text-base font-extrabold">2 guests</div>
                </div>
                <QrCode className="h-12 w-12 text-ink" strokeWidth={1.5} />
              </div>
            </div>

            <h2 className="max-w-md text-4xl font-extrabold leading-[1.05] tracking-tight text-snow xl:text-5xl">
              Your next plan starts here.
            </h2>
            <ul className="mt-6 space-y-3 text-sm font-semibold text-snow/85">
              <li className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-snow/10">
                  <Ticket className="h-4 w-4 text-[#f3de2c]" />
                </span>
                Tickets and QR passes on every device
              </li>
              <li className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-snow/10">
                  <Heart className="h-4 w-4 text-[#f3de2c]" />
                </span>
                Picks for your city and the things you love
              </li>
              <li className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-snow/10">
                  <PartyPopper className="h-4 w-4 text-[#f3de2c]" />
                </span>
                Host events and send celebration invites
              </li>
            </ul>
          </div>
        </div>
      </aside>

      {/* The form */}
      <main className="flex flex-1 flex-col">
        <div className="flex items-center justify-between px-5 py-5 sm:px-8">
          <Link to="/" className="lg:invisible" aria-label="Pingvite home">
            <PingviteLogo size="sm" />
          </Link>
          <Link
            to={next ?? '/'}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-bold text-black/60 transition hover:bg-cream hover:text-black"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </Link>
        </div>

        <div className="flex flex-1 items-center justify-center px-5 pb-12 sm:px-8">
          <div className="w-full max-w-[400px]">
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-[34px]">
              {mode === 'register' ? 'Create your account' : 'Welcome back'}
            </h1>
            <p className="mt-2 text-sm text-black/60">
              {mode === 'register'
                ? 'Just your name, email and a password. Add the rest later in your profile.'
                : next
                  ? 'Sign in to carry on where you left off.'
                  : 'Sign in to see your tickets, plans and saved events.'}
            </p>

            <div
              role="tablist"
              aria-label="Sign in or create an account"
              className="mt-7 grid grid-cols-2 rounded-full bg-cream p-1"
            >
              {(
                [
                  ['signin', 'Sign in'],
                  ['register', 'Create account'],
                ] as const
              ).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={mode === m}
                  aria-controls={`${ids}-form`}
                  onClick={() => switchTo(m)}
                  className={`rounded-full py-2.5 text-sm font-extrabold transition ${
                    mode === m ? 'bg-white text-black shadow-sm' : 'text-black/55 hover:text-black'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <form
              id={`${ids}-form`}
              role="tabpanel"
              onSubmit={submit}
              noValidate
              className="mt-6 space-y-4"
            >
              {mode === 'register' && (
                <div>
                  <label htmlFor={`${ids}-name`} className="mb-1.5 block text-sm font-bold">
                    Your name
                  </label>
                  <div className="relative">
                    <UserRound className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-black/35" />
                    <input
                      ref={refs.name}
                      id={`${ids}-name`}
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        setError(null);
                      }}
                      autoComplete="name"
                      maxLength={60}
                      placeholder="e.g. Aisha Khan"
                      aria-invalid={Boolean(errorFor('name'))}
                      aria-describedby={errorFor('name') ? `${ids}-error` : undefined}
                      className={inputClass}
                    />
                  </div>
                </div>
              )}

              <div>
                <label htmlFor={`${ids}-email`} className="mb-1.5 block text-sm font-bold">
                  Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-black/35" />
                  <input
                    ref={refs.email}
                    id={`${ids}-email`}
                    type="email"
                    inputMode="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setError(null);
                    }}
                    autoComplete={mode === 'register' ? 'email' : 'username'}
                    placeholder="you@example.com"
                    aria-invalid={Boolean(errorFor('email'))}
                    aria-describedby={errorFor('email') ? `${ids}-error` : undefined}
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-baseline justify-between">
                  <label htmlFor={`${ids}-password`} className="block text-sm font-bold">
                    Password
                  </label>
                  {mode === 'signin' && (
                    <button
                      type="button"
                      onClick={() => setForgotOpen((v) => !v)}
                      aria-expanded={forgotOpen}
                      className="text-xs font-bold text-[#e15403] hover:underline"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-black/35" />
                  <input
                    ref={refs.password}
                    id={`${ids}-password`}
                    type={show ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError(null);
                    }}
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    placeholder={
                      mode === 'register' ? `At least ${PASSWORD_MIN} characters` : 'Your password'
                    }
                    aria-invalid={Boolean(errorFor('password'))}
                    aria-describedby={
                      errorFor('password')
                        ? `${ids}-error`
                        : mode === 'register'
                          ? `${ids}-strength`
                          : undefined
                    }
                    className={`${inputClass} pr-12`}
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
                {mode === 'register' && (
                  <div id={`${ids}-strength`} className="mt-2" aria-live="polite">
                    <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
                      {[1, 2, 3, 4].map((i) => (
                        <span
                          key={i}
                          className={`h-1.5 rounded-full transition-colors ${
                            password && pw.score >= i
                              ? pw.score >= 3
                                ? 'bg-[#7cb518]'
                                : 'bg-[#fbb02d]'
                              : 'bg-black/[0.08]'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="mt-1.5 text-xs text-black/55">
                      {password
                        ? pw.label
                        : `Use ${PASSWORD_MIN} or more characters. A short phrase works well.`}
                    </p>
                  </div>
                )}
                {forgotOpen && mode === 'signin' && (
                  <p
                    className="motion-fade mt-2 rounded-xl bg-cream px-3 py-2.5 text-xs leading-relaxed text-black/70"
                    data-state="open"
                  >
                    Write to us from the{' '}
                    <Link to="/contact" className="font-bold text-[#e15403] hover:underline">
                      Contact page
                    </Link>{' '}
                    with the email you signed up with, and we&apos;ll help you set a new password.
                  </p>
                )}
              </div>

              {error && (
                <p
                  id={`${ids}-error`}
                  role="alert"
                  className="rounded-2xl bg-danger/10 px-4 py-3 text-sm font-semibold text-danger"
                >
                  {error.text}
                  {error.text.startsWith('There is already an account') && (
                    <>
                      {' '}
                      <button
                        type="button"
                        onClick={() => switchTo('signin')}
                        className="font-extrabold underline"
                      >
                        Sign in
                      </button>
                    </>
                  )}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="group flex w-full items-center justify-center gap-2 rounded-full bg-[#fb6107] py-3.5 text-[15px] font-extrabold text-snow shadow-md transition hover:bg-[#e15403] disabled:opacity-70"
              >
                {busy ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <>
                    {mode === 'register' ? 'Create account' : 'Sign in'}
                    <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                  </>
                )}
              </button>

              {mode === 'register' && (
                <p className="text-center text-xs leading-relaxed text-black/50">
                  By creating an account you agree to our{' '}
                  <Link to="/terms" className="font-bold text-black/70 hover:underline">
                    Terms
                  </Link>{' '}
                  and{' '}
                  <Link to="/privacy" className="font-bold text-black/70 hover:underline">
                    Privacy Policy
                  </Link>
                  .
                </p>
              )}
            </form>

            <p className="mt-8 text-center text-sm text-black/60">
              {mode === 'register' ? 'Already have an account?' : 'New to Pingvite?'}{' '}
              <button
                type="button"
                onClick={() => switchTo(mode === 'register' ? 'signin' : 'register')}
                className="font-extrabold text-[#e15403] hover:underline"
              >
                {mode === 'register' ? 'Sign in' : 'Create a free account'}
              </button>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
};
