import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  Camera,
  Check,
  Heart,
  History,
  LayoutDashboard,
  Mail,
  MapPin,
  MessageCircle,
  Palette,
  PartyPopper,
  ShieldCheck,
  Trash2,
  UserRound,
  LogOut,
} from 'lucide-react';
import {
  DEFAULT_NOTIFY,
  usePingvite, useUser,
  type NotifyPrefs,
  type UserProfile,
} from '../context/PingviteContext';
import { UserAvatar, photoToDataUrl } from '../components/UserAvatar';
import { ThemeSwitch } from '../components/ThemeToggle';
import { Select } from '../components/Select';
import { Underlined } from '../components/BrushStroke';
import { CITY_GROUPS } from '../data/cities';
import { recentEvents, savedEvents } from '../lib/localList';
import { usePresence } from '../lib/motion';
import { isValidPhone, PHONE_CODES, profileChecklist } from '../lib/account';
import { trackFeature } from '../lib/track';

const labelClass = 'mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-black/60';
const inputClass =
  'w-full rounded-xl border border-black/15 bg-white px-3.5 py-2.5 text-sm text-black outline-none transition placeholder:text-black/35 focus:border-[#fb6107] focus:ring-4 focus:ring-[#fb6107]/15';

const CITY_OPTIONS = [
  { value: '', label: 'Not set' },
  ...CITY_GROUPS.flatMap((g) =>
    g.cities.map(([name]) => ({ value: name, label: name, group: g.label }))
  ),
];

const NOTIFY_ROWS: Array<{
  key: keyof NotifyPrefs;
  icon: typeof Bell;
  title: string;
  desc: string;
}> = [
  {
    key: 'reminders',
    icon: Bell,
    title: 'Event reminders',
    desc: 'A nudge the day before, with your ticket and directions.',
  },
  {
    key: 'whatsapp',
    icon: MessageCircle,
    title: 'WhatsApp updates',
    desc: 'Tickets and last-minute changes on WhatsApp. Needs a phone number.',
  },
  {
    key: 'cityDigest',
    icon: MapPin,
    title: 'This week in your city',
    desc: 'One short email on Thursdays with picks for the weekend.',
  },
  {
    key: 'rsvpAlerts',
    icon: PartyPopper,
    title: 'Replies to your celebrations',
    desc: 'Know as soon as a guest says they are coming.',
  },
];

const Section: React.FC<{
  id: string;
  icon: typeof Bell;
  title: string;
  sub: string;
  children: React.ReactNode;
}> = ({ id, icon: Icon, title, sub, children }) => (
  <section
    aria-labelledby={id}
    className="rounded-[24px] border border-black/10 bg-white p-5 shadow-sm sm:p-7"
  >
    <div className="mb-5 flex items-start gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-warm text-[#e15403]">
        <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
      </span>
      <div>
        <h2 id={id} className="text-lg font-extrabold tracking-tight text-black">
          {title}
        </h2>
        <p className="text-xs text-black/55">{sub}</p>
      </div>
    </div>
    {children}
  </section>
);

const Toggle: React.FC<{
  on: boolean;
  onChange: (v: boolean) => void;
  labelledBy: string;
  describedBy: string;
}> = ({ on, onChange, labelledBy, describedBy }) => (
  <button
    type="button"
    role="switch"
    aria-checked={on}
    aria-labelledby={labelledBy}
    aria-describedby={describedBy}
    onClick={() => onChange(!on)}
    className={`relative h-7 w-12 shrink-0 rounded-full transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#fb6107]/30 ${
      on ? 'bg-[#fb6107]' : 'bg-black/15'
    }`}
  >
    <span
      className={`absolute top-1 h-5 w-5 rounded-full bg-snow shadow transition-all ${on ? 'left-6' : 'left-1'}`}
    />
  </button>
);

/** Everything in a profile the form can change, with defaults filled in. */
function toDraft(u: UserProfile) {
  return {
    name: u.name,
    email: u.email,
    avatarUrl: u.avatarUrl ?? null,
    phoneCode: u.phoneCode ?? '+91',
    phone: u.phone ?? '',
    homeCity: u.homeCity ?? '',
    interests: u.interests ?? [],
    notify: { ...DEFAULT_NOTIFY, ...u.notify },
  };
}
type Draft = ReturnType<typeof toDraft>;

export const ProfilePage: React.FC = () => {
  const { setUser, categories, setSelectedCity, signOut } = usePingvite();
  const user = useUser();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<Draft>(() => toDraft(user));
  const [errors, setErrors] = useState<
    Partial<Record<'name' | 'email' | 'phone' | 'photo', string>>
  >({});
  const [savedAt, setSavedAt] = useState(0);
  const [confirmClear, setConfirmClear] = useState<'saved' | 'recent' | null>(null);
  const savedCount = savedEvents.use().length;
  const recentCount = recentEvents.use().length;
  const photoInput = useRef<HTMLInputElement>(null);

  const original = useMemo(() => JSON.stringify(toDraft(user)), [user]);
  const dirty = JSON.stringify(draft) !== original;
  const bar = usePresence(dirty);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  // Ask before leaving with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  useEffect(() => {
    if (!savedAt) return;
    const t = setTimeout(() => setSavedAt(0), 2500);
    return () => clearTimeout(t);
  }, [savedAt]);

  const pickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrors((x) => ({ ...x, photo: 'Please choose a photo (JPG, PNG or WebP).' }));
      return;
    }
    try {
      set('avatarUrl', await photoToDataUrl(file, 240));
      setErrors((x) => ({ ...x, photo: undefined }));
    } catch {
      setErrors((x) => ({ ...x, photo: 'That photo could not be opened. Try another one.' }));
    }
  };

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const save = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const phone = draft.phone.replace(/[\s-]/g, '');
    const next: typeof errors = {};
    if (!draft.name.trim()) next.name = 'Please enter your name.';
    if (phone && !isValidPhone(phone))
      next.phone = 'Enter 7 to 12 digits, without the country code.';
    setErrors(next);
    if (Object.keys(next).length) {
      document.getElementById(`profile-${Object.keys(next)[0]}`)?.focus();
      return;
    }
    setSaving(true);
    setSaveError('');
    try {
      await setUser({
      ...user,
      name: draft.name.trim(),
      avatarUrl: draft.avatarUrl,
      phoneCode: draft.phoneCode,
      phone,
      homeCity: draft.homeCity || null,
      interests: draft.interests,
      notify: draft.notify,
    });
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'We could not save your profile.');
      return;
    } finally {
      setSaving(false);
    }
    // A new home city becomes the city the site shows.
    if (draft.homeCity && draft.homeCity !== user.homeCity) setSelectedCity(draft.homeCity);
    setDraft((d) => ({ ...d, phone }));
    setSavedAt(Date.now());
    trackFeature('profile_update');
  };

  const preview: UserProfile = { ...user, ...draft, homeCity: draft.homeCity || null };
  const checklist = profileChecklist(preview);
  const done = checklist.filter((c) => c.done).length;
  const pct = Math.round((done / checklist.length) * 100);

  return (
    <div className="min-h-screen bg-cream pb-32 pt-10 text-black">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
          My <Underlined>Profile</Underlined>
        </h1>
        <p className="mt-2.5 text-sm text-black/65">
          How you appear on tickets and invitations, and what Pingvite shows you.
        </p>

        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Identity card */}
          <aside className="lg:col-span-4">
            <div className="space-y-4 lg:sticky lg:top-24">
              <div className="overflow-hidden rounded-[24px] border border-black/10 bg-white shadow-sm">
                <div className="h-20 bg-gradient-to-br from-[#fb6107] via-[#fbb02d] to-[#f3de2c]" />
                <div className="-mt-12 px-5 pb-5 text-center sm:px-6 sm:pb-6">
                  <div className="relative mx-auto w-fit">
                    <UserAvatar
                      name={draft.name || user.name}
                      photo={draft.avatarUrl}
                      className="h-24 w-24 text-4xl ring-4 ring-white"
                    />
                    <button
                      type="button"
                      onClick={() => photoInput.current?.click()}
                      aria-label={draft.avatarUrl ? 'Change photo' : 'Add a photo'}
                      className="absolute -bottom-1 -right-1 flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-black text-white shadow transition hover:bg-[#fb6107] hover:text-snow"
                    >
                      <Camera className="h-4 w-4" />
                    </button>
                    <input
                      ref={photoInput}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={pickPhoto}
                    />
                  </div>
                  <div className="mt-3 truncate text-xl font-extrabold">
                    {draft.name || 'Your name'}
                  </div>
                  <div className="truncate text-sm text-black/55">{draft.email}</div>
                  <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                    <span className="rounded-full bg-black/[0.06] px-2.5 py-1 text-[11px] font-bold text-black/70">
                      Attendee
                    </span>
                    {user.role === 'organizer' && (
                      <span className="rounded-full bg-[#fb6107]/10 px-2.5 py-1 text-[11px] font-bold text-[#e15403]">
                        Host
                      </span>
                    )}
                    {draft.homeCity && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-limewash px-2.5 py-1 text-[11px] font-bold text-olive">
                        <MapPin className="h-3 w-3" /> {draft.homeCity}
                      </span>
                    )}
                  </div>
                  {draft.avatarUrl && (
                    <button
                      type="button"
                      onClick={() => set('avatarUrl', null)}
                      className="mt-3 text-xs font-bold text-black/50 hover:text-rust"
                    >
                      Remove photo
                    </button>
                  )}
                  {errors.photo && (
                    <p role="alert" className="mt-2 text-xs font-semibold text-danger">
                      {errors.photo}
                    </p>
                  )}
                  {user.joinedAt && (
                    <p className="mt-3 text-xs text-black/45">
                      Member since{' '}
                      {new Date(user.joinedAt).toLocaleDateString('en-GB', {
                        month: 'long',
                        year: 'numeric',
                      })}
                    </p>
                  )}
                </div>
                <div className="border-t border-black/10 px-5 py-4 sm:px-6">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>Profile {pct}% complete</span>
                    <span className="text-black/45">
                      {done}/{checklist.length}
                    </span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-black/[0.07]">
                    <div
                      className="h-full rounded-full bg-[#7cb518] transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  {done < checklist.length && (
                    <p className="mt-2 text-xs text-black/55">
                      Next: {checklist.find((c) => !c.done)?.label.toLowerCase()}.
                    </p>
                  )}
                </div>
              </div>
              <Link
                to="/dashboard"
                className="flex items-center justify-center gap-2 rounded-full border border-black/15 bg-white py-3 text-sm font-bold transition hover:border-[#fb6107]"
              >
                <LayoutDashboard className="h-4 w-4" /> Go to my dashboard
              </Link>
            </div>
          </aside>

          <form onSubmit={save} noValidate className="space-y-6 lg:col-span-8">
            <Section
              id="sec-details"
              icon={UserRound}
              title="Personal details"
              sub="Printed on your tickets and shown to hosts of events you book."
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="profile-name" className={labelClass}>
                    Full name
                  </label>
                  <input
                    id="profile-name"
                    value={draft.name}
                    onChange={(e) => set('name', e.target.value)}
                    maxLength={60}
                    autoComplete="name"
                    aria-invalid={Boolean(errors.name)}
                    className={inputClass}
                  />
                  {errors.name && (
                    <p role="alert" className="mt-1.5 text-xs font-semibold text-danger">
                      {errors.name}
                    </p>
                  )}
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="profile-email" className={labelClass}>
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-black/35" />
                    <input
                      id="profile-email"
                      type="email"
                      value={draft.email}
                      readOnly
                      aria-describedby="profile-email-hint"
                      className={`${inputClass} cursor-default bg-cream pl-10 text-black/70`}
                    />
                  </div>
                  {errors.email ? (
                    <p role="alert" className="mt-1.5 text-xs font-semibold text-danger">
                      {errors.email}
                    </p>
                  ) : (
                    <p id="profile-email-hint" className="mt-1.5 text-xs text-black/50">
                      You sign in with this email, and your tickets are saved to it.
                    </p>
                  )}
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="profile-phone" className={labelClass}>
                    Phone{' '}
                    <span className="font-semibold normal-case tracking-normal text-black/40">
                      (optional)
                    </span>
                  </label>
                  <div className="flex gap-2">
                    <Select
                      aria-label="Country code"
                      value={draft.phoneCode}
                      onChange={(v) => set('phoneCode', v)}
                      options={PHONE_CODES.map((c) => ({ ...c }))}
                      className="!w-28 shrink-0"
                    />
                    <input
                      id="profile-phone"
                      type="tel"
                      inputMode="numeric"
                      value={draft.phone}
                      onChange={(e) => set('phone', e.target.value.replace(/[^\d\s-]/g, ''))}
                      placeholder="98765 43210"
                      autoComplete="tel-national"
                      aria-invalid={Boolean(errors.phone)}
                      className={`${inputClass} min-w-0 flex-1`}
                    />
                  </div>
                  {errors.phone ? (
                    <p role="alert" className="mt-1.5 text-xs font-semibold text-danger">
                      {errors.phone}
                    </p>
                  ) : (
                    <p className="mt-1.5 text-xs text-black/50">
                      Only for your bookings. Never shown to other guests.
                    </p>
                  )}
                </div>
                <div className="sm:col-span-2">
                  <label id="profile-city-label" className={labelClass}>
                    Home city
                  </label>
                  <Select
                    id="profile-city"
                    aria-labelledby="profile-city-label"
                    value={draft.homeCity}
                    onChange={(v) => set('homeCity', v)}
                    options={CITY_OPTIONS}
                  />
                  <p className="mt-1.5 text-xs text-black/50">
                    We open Pingvite on this city and pick events near you.
                  </p>
                </div>
              </div>
            </Section>

            <Section
              id="sec-interests"
              icon={Heart}
              title="What you love"
              sub="Pick a few. Your dashboard suggests events from these first."
            >
              <div role="group" aria-labelledby="sec-interests" className="flex flex-wrap gap-2">
                {categories.map((c) => {
                  const on = draft.interests.includes(c.slug);
                  return (
                    <button
                      key={c.slug}
                      type="button"
                      aria-pressed={on}
                      onClick={() =>
                        set(
                          'interests',
                          on
                            ? draft.interests.filter((s) => s !== c.slug)
                            : [...draft.interests, c.slug]
                        )
                      }
                      className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-bold transition ${
                        on
                          ? 'border-[#fb6107] bg-[#fb6107] text-snow'
                          : 'border-black/15 bg-white text-black hover:border-black/40'
                      }`}
                    >
                      {on && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                      {c.name}
                    </button>
                  );
                })}
              </div>
            </Section>

            <Section
              id="sec-notify"
              icon={Bell}
              title="Reminders & updates"
              sub="Choose what we send you. Booking confirmations always arrive by email."
            >
              <ul className="divide-y divide-black/[0.07]">
                {NOTIFY_ROWS.map((row) => (
                  <li key={row.key} className="flex items-center gap-4 py-3.5 first:pt-0 last:pb-0">
                    <row.icon className="h-5 w-5 shrink-0 text-black/40" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <div id={`n-${row.key}`} className="text-sm font-extrabold">
                        {row.title}
                      </div>
                      <div id={`n-${row.key}-d`} className="text-xs text-black/55">
                        {row.desc}
                      </div>
                    </div>
                    <Toggle
                      on={draft.notify[row.key]}
                      onChange={(v) => set('notify', { ...draft.notify, [row.key]: v })}
                      labelledBy={`n-${row.key}`}
                      describedBy={`n-${row.key}-d`}
                    />
                  </li>
                ))}
              </ul>
              {draft.notify.whatsapp && !draft.phone && (
                <p className="mt-3 rounded-xl bg-warm px-3 py-2 text-xs font-semibold text-black/70">
                  Add your phone number above to get WhatsApp updates.
                </p>
              )}
            </Section>

            <Section
              id="sec-look"
              icon={Palette}
              title="Appearance"
              sub="Applies straight away, on this device."
            >
              <div className="max-w-sm">
                <ThemeSwitch />
              </div>
            </Section>

            <Section
              id="sec-data"
              icon={ShieldCheck}
              title="Your data on this device"
              sub="Saved events and history live in this browser, not on our servers."
            >
              <ul className="space-y-3">
                {[
                  {
                    id: 'saved' as const,
                    icon: Heart,
                    title: 'Saved events',
                    n: savedCount,
                    clear: savedEvents.clear,
                  },
                  {
                    id: 'recent' as const,
                    icon: History,
                    title: 'Recently viewed',
                    n: recentCount,
                    clear: recentEvents.clear,
                  },
                ].map((row) => (
                  <li
                    key={row.id}
                    className="flex flex-wrap items-center gap-3 rounded-2xl bg-cream px-4 py-3"
                  >
                    <row.icon className="h-4 w-4 text-black/45" aria-hidden="true" />
                    <span className="flex-1 text-sm font-bold">
                      {row.title}{' '}
                      <span className="font-semibold text-black/50">
                        · {row.n} {row.n === 1 ? 'event' : 'events'}
                      </span>
                    </span>
                    {confirmClear === row.id ? (
                      <span className="flex items-center gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            row.clear();
                            setConfirmClear(null);
                          }}
                          className="rounded-full bg-danger px-3 py-1.5 font-extrabold text-snow"
                        >
                          Yes, clear
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClear(null)}
                          className="font-bold text-black/60 hover:text-black"
                        >
                          Keep
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={row.n === 0}
                        onClick={() => setConfirmClear(row.id)}
                        className="inline-flex items-center gap-1 text-xs font-bold text-black/60 hover:text-rust disabled:opacity-40 disabled:hover:text-black/60"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Clear
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-black/10 pt-4">
                <p className="text-xs text-black/55">
                  Signed in as <span className="font-bold text-black/75">{user.email}</span>
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    await signOut();
                    navigate('/');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-black/15 px-4 py-2 text-sm font-bold text-black transition hover:border-black/40"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
                </button>
              </div>
            </Section>
          </form>
        </div>
      </div>

      {/* Save bar: appears once something changes */}
      {bar.mounted && (
        <div
          data-state={bar.state}
          className="motion-sheet fixed inset-x-0 bottom-0 z-40 border-t border-black/10 bg-white/95 backdrop-blur"
        >
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
            {saveError ? (
              <span role="alert" className="min-w-0 text-sm font-semibold text-danger">
                {saveError}
              </span>
            ) : (
              <span className="text-sm font-semibold text-black/70">
                <span className="hidden sm:inline">You have unsaved changes</span>
                <span className="whitespace-nowrap sm:hidden">Unsaved changes</span>
              </span>
            )}
            <div className="flex shrink-0 gap-1 sm:gap-2">
              <button
                type="button"
                onClick={() => {
                  setDraft(toDraft(user));
                  setErrors({});
                }}
                className="rounded-full px-3 py-2.5 text-sm font-bold text-black/65 hover:text-black sm:px-4"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={() => save()}
                disabled={saving}
                className="whitespace-nowrap rounded-full bg-[#fb6107] px-5 py-2.5 text-sm font-extrabold text-snow shadow-md hover:bg-[#e15403] disabled:opacity-60"
              >
                {saving ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {savedAt > 0 && !dirty && (
        <div className="pointer-events-none fixed inset-x-0 bottom-6 z-40 flex justify-center">
          <div
            role="status"
            data-state="open"
            className="motion-pop flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-bold text-snow shadow-2xl"
          >
            <Check className="h-4 w-4 text-[#7cb518]" /> Profile saved
          </div>
        </div>
      )}
    </div>
  );
};
