import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarPlus,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  HelpCircle,
  Loader2,
  MapPin,
  MessageCircle,
  Minus,
  Pencil,
  PartyPopper,
  Plus,
  Shirt,
  Sparkles,
  Users,
  Video,
  X,
} from 'lucide-react';
import type { CelebrationRsvpDTO, CelebrationView, RsvpResponse } from '../types/pingvite';
import { CelebrationCard } from '../components/celebration/CelebrationCard';
import {
  celebrationUrl,
  countdown,
  downloadIcs,
  fetchCelebration,
  formatCelebrationDate,
  googleCalendarUrl,
  guestKey,
  hostedCelebrations,
  mapsUrl,
  readGuestName,
  rememberGuestName,
  replyToCelebration,
  setCelebrationStatus,
  whatsappUrl,
} from '../lib/celebrations';
import { occasionById } from '../data/occasions';
import { trackFeature } from '../lib/track';
import { Loading, Sk } from '../components/Skeleton';

const ANSWERS: Array<{ id: RsvpResponse; label: string; done: string; Icon: typeof Check }> = [
  { id: 'yes', label: 'Going', done: "You're going", Icon: PartyPopper },
  { id: 'maybe', label: 'Maybe', done: 'You might come', Icon: HelpCircle },
  { id: 'no', label: "Can't make it", done: "You can't make it", Icon: X },
];

const RESPONSE_STYLE: Record<RsvpResponse, string> = {
  yes: 'bg-[#7cb518]/15 text-olive',
  maybe: 'bg-[#fbb02d]/20 text-rust',
  no: 'bg-black/[0.06] text-black/60',
};

const hostTokenFromHash = (hash: string) =>
  new URLSearchParams(hash.replace(/^#/, '')).get('host') ?? '';

/** The shared invitation: the card, the details and the reply form. The host also sees the guest list. */
export const CelebrationPage: React.FC = () => {
  const { slug = '' } = useParams<{ slug: string }>();
  const location = useLocation();
  const queryClient = useQueryClient();
  const token = hostTokenFromHash(location.hash) || hostedCelebrations.get(slug)?.token || '';
  const key = useMemo(() => guestKey(), []);

  const { data, error, isPending } = useQuery({
    queryKey: ['celebration', slug, Boolean(token)],
    queryFn: () => fetchCelebration(slug, { token: token || undefined, guestKey: key }),
    retry: (count, err) => (err as { status?: number }).status !== 404 && count < 2,
  });

  const isHost = Boolean(data?.rsvps);
  const c = data?.celebration;

  // Opened from a host link on another device: remember it here too.
  useEffect(() => {
    if (isHost && c && token && !hostedCelebrations.get(slug)) {
      hostedCelebrations.save({
        slug,
        token,
        title: c.title,
        occasion: c.occasion,
        startsAt: c.startsAt,
        photoUrl: c.design.photoUrl,
      });
    }
  }, [isHost, c, token, slug]);

  // The key is now saved in this browser; take it out of the address bar,
  // so a screenshot or a copied link does not hand out host access.
  useEffect(() => {
    if (isHost && location.hash.includes('host=')) {
      window.history.replaceState(window.history.state, '', location.pathname + location.search);
    }
  }, [isHost, location.hash, location.pathname, location.search]);

  useEffect(() => {
    if (c) document.title = `${c.title} · Pingvite`;
    return () => {
      document.title = 'Pingvite';
    };
  }, [c]);

  if (isPending) {
    return (
      <Loading label="Opening the invitation…" className="min-h-[80vh] bg-cream px-4 py-10">
        <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-2">
          <Sk className="mx-auto aspect-[4/5] w-full max-w-[440px] rounded-[28px]" />
          <div className="rounded-[24px] border border-black/10 bg-white p-6">
            <Sk className="h-4 w-28 rounded-full" />
            <Sk className="mt-4 h-8 w-3/4 rounded-xl" />
            <Sk className="mt-5 h-16 rounded-2xl" />
            <Sk className="mt-3 h-16 rounded-2xl" />
            <Sk className="mt-6 h-12 rounded-full" />
          </div>
        </div>
      </Loading>
    );
  }

  if (!data || !c) {
    const notFound = (error as { status?: number } | null)?.status === 404;
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="text-3xl font-extrabold text-black">
          {notFound ? 'Invitation not found' : 'Something went wrong'}
        </h1>
        <p className="mt-2.5 text-sm text-black/65">
          {notFound
            ? 'The link may be mistyped. Ask the host to send it again.'
            : 'Check your connection and open the link again.'}
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex rounded-full bg-[#fb6107] px-6 py-3 text-sm font-bold text-snow hover:bg-[#e15403]"
        >
          Go to Pingvite
        </Link>
      </div>
    );
  }

  const setView = (view: CelebrationView) =>
    queryClient.setQueryData(['celebration', slug, Boolean(token)], view);
  const when = formatCelebrationDate(c);
  const soon = countdown(c.startsAt, c.endsAt);
  const cancelled = c.status === 'cancelled';
  const over = !soon && !cancelled;
  const occasion = occasionById(c.occasion);

  return (
    <div className="relative min-h-screen bg-cream pb-20 text-black">
      {/* A soft wash of the card colour behind everything */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] opacity-[0.12]"
        style={{
          background: `radial-gradient(60% 100% at 30% 0%, ${c.design.accent}, transparent)`,
        }}
        aria-hidden="true"
      />
      <div className="relative mx-auto max-w-6xl px-4 pt-8 sm:px-6 lg:px-8 lg:pt-12">
        {isHost && <HostPanel view={data} token={token} onChange={setView} />}

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,440px)_1fr] lg:gap-12">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <div
              className={`mx-auto w-full max-w-[440px] ${cancelled ? 'opacity-60 grayscale' : ''}`}
            >
              <CelebrationCard data={c} />
            </div>
          </div>

          <div className="space-y-5">
            {cancelled && (
              <div
                role="status"
                className="rounded-[20px] border border-danger/30 bg-danger/10 p-5"
              >
                <div className="text-lg font-extrabold text-danger">
                  This celebration has been cancelled
                </div>
                <p className="mt-1 text-sm text-black/70">
                  The host called it off. No reply is needed.
                </p>
              </div>
            )}

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-extrabold text-black ring-1 ring-black/10">
                  {occasion.label}
                </span>
                {soon && !cancelled && (
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold text-snow"
                    style={{ background: c.design.accent }}
                  >
                    <Clock className="h-3.5 w-3.5" /> {soon}
                  </span>
                )}
                {over && (
                  <span className="rounded-full bg-black/[0.06] px-3 py-1 text-xs font-extrabold text-black/60">
                    This has taken place
                  </span>
                )}
              </div>
              <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">{c.title}</h1>
              <p className="mt-1.5 text-sm font-semibold text-black/60">Hosted by {c.hostName}</p>
            </div>

            {/* Details */}
            <div className="divide-y divide-black/8 rounded-[24px] border border-black/10 bg-white shadow-sm">
              <Detail icon={<CalendarPlus className="h-5 w-5" />} title={when.day}>
                {when.times} {when.zone}
                {!when.sameZoneAsDevice && (
                  <span className="block text-xs text-black/55">
                    Your time:{' '}
                    {new Intl.DateTimeFormat(undefined, {
                      weekday: 'short',
                      hour: 'numeric',
                      minute: '2-digit',
                      timeZoneName: 'short',
                    }).format(new Date(c.startsAt))}
                  </span>
                )}
                {!cancelled && !over && (
                  <span className="mt-2.5 flex flex-wrap gap-2">
                    <a
                      href={googleCalendarUrl(c)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full border border-black/15 px-3 py-1.5 text-xs font-bold text-black hover:border-[#fb6107]"
                    >
                      Google Calendar
                    </a>
                    <button
                      type="button"
                      onClick={() => downloadIcs(c)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-black/15 px-3 py-1.5 text-xs font-bold text-black hover:border-[#fb6107]"
                    >
                      <Download className="h-3.5 w-3.5" /> Apple / Outlook
                    </button>
                  </span>
                )}
              </Detail>
              {c.isOnline ? (
                <Detail icon={<Video className="h-5 w-5" />} title="Video call">
                  {c.onlineUrl && !cancelled && (
                    <a
                      href={c.onlineUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-[#e15403] hover:underline"
                    >
                      Join the call <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </Detail>
              ) : (
                <Detail icon={<MapPin className="h-5 w-5" />} title={c.venue}>
                  <a
                    href={mapsUrl(c)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-bold text-[#e15403] hover:underline"
                  >
                    Get directions <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </Detail>
              )}
              {c.dressCode && (
                <Detail icon={<Shirt className="h-5 w-5" />} title="Dress code">
                  {c.dressCode}
                </Detail>
              )}
              {c.note && (
                <Detail icon={<Sparkles className="h-5 w-5" />} title="A note from the host">
                  {c.note}
                </Detail>
              )}
            </div>

            {!cancelled && !over && !isHost && (
              <ReplyBox view={data} slug={slug} guestKey={key} onChange={setView} />
            )}

            {!cancelled && <WhoIsComing view={data} />}

            <p className="flex flex-wrap items-center justify-center gap-x-1.5 pt-2 text-center text-xs font-semibold text-black/55">
              <Sparkles className="h-3.5 w-3.5" /> Free invitations by Pingvite.
              <Link
                to="/host?type=personal"
                className="font-extrabold text-black hover:text-[#fb6107]"
              >
                Create your own
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

const Detail: React.FC<{ icon: React.ReactNode; title: string; children?: React.ReactNode }> = ({
  icon,
  title,
  children,
}) => (
  <div className="flex gap-3.5 p-4 sm:p-5">
    <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-cream text-black/75">
      {icon}
    </span>
    <div className="min-w-0 text-sm text-black/75">
      <div className="font-extrabold text-black">{title}</div>
      {children && <div className="mt-0.5">{children}</div>}
    </div>
  </div>
);

/* ---------- Guest reply ---------- */

const ReplyBox: React.FC<{
  view: CelebrationView;
  slug: string;
  guestKey: string;
  onChange: (v: CelebrationView) => void;
}> = ({ view, slug, guestKey: key, onChange }) => {
  const c = view.celebration;
  const mine = view.mine;
  const [editing, setEditing] = useState(!mine);
  const [response, setResponse] = useState<RsvpResponse | null>(mine?.response ?? null);
  const [name, setName] = useState(mine?.name ?? readGuestName());
  const [party, setParty] = useState(mine?.guests ?? 1);
  const [note, setNote] = useState(mine?.note ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const maxParty = 1 + c.plusOnes;
  const late = c.rsvpBy && Date.now() > new Date(c.rsvpBy).getTime();
  const rsvpByText =
    c.rsvpBy &&
    new Intl.DateTimeFormat('en-GB', {
      timeZone: c.timeZone,
      day: 'numeric',
      month: 'long',
    }).format(new Date(c.rsvpBy));

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!response) return setError('Choose Going, Maybe or Can’t make it.');
    if (!name.trim()) return setError('Please add your name so the host knows who replied.');
    setSaving(true);
    setError('');
    try {
      const next = await replyToCelebration(slug, {
        guestKey: key,
        name: name.trim(),
        response,
        guests: response === 'no' ? 1 : party,
        note: note.trim(),
      });
      rememberGuestName(name.trim());
      trackFeature('celebration_rsvp', response);
      onChange(next);
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Your reply did not send. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (mine && !editing) {
    const a = ANSWERS.find((x) => x.id === mine.response)!;
    return (
      <div
        className="rounded-[24px] border border-black/10 bg-white p-5 shadow-sm sm:p-6"
        role="status"
      >
        <div className="flex items-center gap-3">
          <span
            className="flex h-11 w-11 items-center justify-center rounded-full text-snow"
            style={{ background: mine.response === 'no' ? '#6b6259' : c.design.accent }}
          >
            <a.Icon className="h-5 w-5" />
          </span>
          <div>
            <div className="text-lg font-extrabold text-black">
              {a.done}
              {mine.response === 'yes' && mine.guests > 1 ? ` · ${mine.guests} people` : ''}
            </div>
            <div className="text-xs text-black/60">
              {mine.response === 'yes'
                ? `${c.hostName.split(' ')[0]} will be so happy. See you there!`
                : mine.response === 'maybe'
                  ? 'The host will know you might come. Update your reply when you know.'
                  : 'Thanks for letting the host know.'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="mt-4 text-sm font-bold text-[#e15403] hover:text-[#fb6107]"
        >
          Change my reply
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={send}
      className="rounded-[24px] border border-black/10 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-extrabold text-black">Will you be there?</h2>
        {rsvpByText && (
          <span className={`text-xs font-semibold ${late ? 'text-rust' : 'text-black/55'}`}>
            {late ? `Replies were due by ${rsvpByText}` : `Please reply by ${rsvpByText}`}
          </span>
        )}
      </div>
      <div role="radiogroup" aria-label="Your answer" className="mt-4 grid grid-cols-3 gap-2">
        {ANSWERS.map(({ id, label, Icon }) => {
          const on = response === id;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setResponse(id)}
              className={`flex flex-col items-center gap-1.5 rounded-2xl border px-2 py-3.5 text-sm font-extrabold transition ${
                on
                  ? 'text-snow shadow-md'
                  : 'border-black/10 bg-white text-black hover:border-black/25'
              }`}
              style={
                on
                  ? {
                      background: id === 'no' ? '#6b6259' : c.design.accent,
                      borderColor: 'transparent',
                    }
                  : undefined
              }
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              {label}
            </button>
          );
        })}
      </div>

      <div data-state={response ? 'open' : 'closed'} inert={!response} className="motion-collapse">
        <div>
          <div className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="rsvp-name"
                className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-black/70"
              >
                Your name
              </label>
              <input
                id="rsvp-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={40}
                autoComplete="name"
                placeholder="So the host knows who is coming"
                className="w-full rounded-xl border border-black/15 bg-white px-3.5 py-2.5 text-sm text-black focus:border-[#fb6107] focus:outline-none focus:ring-2 focus:ring-[#fb6107]/15"
              />
            </div>
            {response !== 'no' && maxParty > 1 && (
              <div>
                <div
                  className="mb-1.5 text-xs font-extrabold uppercase tracking-wider text-black/70"
                  id="party-label"
                >
                  How many of you?
                </div>
                <div
                  className="inline-flex items-center gap-1 rounded-full border border-black/15 bg-white p-1"
                  role="group"
                  aria-labelledby="party-label"
                >
                  <button
                    type="button"
                    onClick={() => setParty((n) => Math.max(1, n - 1))}
                    disabled={party <= 1}
                    aria-label="One fewer"
                    className="flex h-9 w-9 items-center justify-center rounded-full text-black hover:bg-cream disabled:opacity-30"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span
                    className="min-w-[4.5rem] text-center text-sm font-extrabold text-black"
                    aria-live="polite"
                  >
                    {party === 1 ? 'Just me' : `${party} people`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setParty((n) => Math.min(maxParty, n + 1))}
                    disabled={party >= maxParty}
                    aria-label="One more"
                    className="flex h-9 w-9 items-center justify-center rounded-full text-black hover:bg-cream disabled:opacity-30"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                <span className="ml-3 text-xs text-black/50">Up to {maxParty}</span>
              </div>
            )}
            <div>
              <label
                htmlFor="rsvp-note"
                className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-black/70"
              >
                Note to the host{' '}
                <span className="font-semibold normal-case tracking-normal text-black/45">
                  (optional)
                </span>
              </label>
              <textarea
                id="rsvp-note"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={280}
                placeholder={
                  response === 'no'
                    ? 'Sorry to miss it! Have a wonderful time.'
                    : 'Food allergies, running late…'
                }
                className="w-full resize-none rounded-xl border border-black/15 bg-white px-3.5 py-2.5 text-sm text-black focus:border-[#fb6107] focus:outline-none focus:ring-2 focus:ring-[#fb6107]/15"
              />
            </div>
          </div>
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-3 text-sm font-semibold text-danger">
          {error}
        </p>
      )}
      <div className="mt-5 flex items-center gap-3">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-full bg-[#fb6107] px-6 py-3 text-sm font-extrabold text-snow transition hover:bg-[#e15403] disabled:opacity-60"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          {view.mine ? 'Update reply' : 'Send reply'}
        </button>
        {view.mine && (
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="text-sm font-bold text-black/60 hover:text-black"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
};

/* ---------- Who is coming (everyone sees first names) ---------- */

const WhoIsComing: React.FC<{ view: CelebrationView }> = ({ view }) => {
  const { summary } = view;
  if (summary.yes === 0 && summary.maybe === 0) return null;
  const shown = summary.goingNames.slice(0, 8);
  const more = summary.yes - shown.length;
  return (
    <div className="rounded-[24px] border border-black/10 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex items-center gap-2 text-sm font-extrabold text-black">
        <Users className="h-4 w-4 text-black/60" />
        {summary.people} {summary.people === 1 ? 'person' : 'people'} going
        {summary.maybe > 0 && (
          <span className="font-semibold text-black/55">· {summary.maybe} maybe</span>
        )}
      </div>
      {shown.length > 0 && (
        <div className="mt-3 flex items-center gap-3">
          <div className="flex -space-x-2">
            {shown.slice(0, 5).map((n, i) => (
              <span
                key={`${n}-${i}`}
                className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-white text-xs font-extrabold text-snow"
                style={{
                  background: ['#fb6107', '#5c8001', '#c2185b', '#4aa3c7', '#a0782c'][i % 5],
                }}
                aria-hidden="true"
              >
                {n.charAt(0).toUpperCase()}
              </span>
            ))}
          </div>
          <p className="text-sm text-black/70">
            {shown.join(', ')}
            {more > 0 && ` and ${more} more`}
          </p>
        </div>
      )}
    </div>
  );
};

/* ---------- Host tools ---------- */

const HostPanel: React.FC<{
  view: CelebrationView;
  token: string;
  onChange: (v: CelebrationView) => void;
}> = ({ view, token, onChange }) => {
  const c = view.celebration;
  const rsvps = view.rsvps ?? [];
  const [filter, setFilter] = useState<'all' | RsvpResponse>('all');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const link = celebrationUrl(c.slug);
  const list = filter === 'all' ? rsvps : rsvps.filter((r) => r.response === filter);
  const notes = rsvps.filter((r) => r.note).length;

  const setStatus = async (status: 'active' | 'cancelled') => {
    setBusy(true);
    try {
      onChange(await setCelebrationStatus(c.slug, token, status));
      setConfirmCancel(false);
    } finally {
      setBusy(false);
    }
  };

  const downloadCsv = () => {
    const rows = [['Name', 'Reply', 'People', 'Note', 'Replied']].concat(
      rsvps.map((r) => [
        r.name,
        r.response,
        String(r.guests),
        r.note,
        new Date(r.updatedAt).toLocaleString(),
      ])
    );
    const csv = rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([`\ufeff${csv}`], { type: 'text/csv' }));
    Object.assign(document.createElement('a'), {
      href: url,
      download: `${c.slug}-guests.csv`,
    }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <section
      aria-label="Host tools"
      className="mb-10 rounded-[28px] border border-black/10 bg-white p-5 shadow-editorial sm:p-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fb6107]/10 px-3 py-1 text-xs font-extrabold text-[#e15403]">
            You&apos;re the host
          </span>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-black">Replies so far</h2>
          <p className="text-xs text-black/55">
            Only you can see this list. Guests see first names of who is going.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(link);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-black px-4 py-2.5 text-xs font-extrabold text-white hover:bg-[#fb6107] hover:text-snow"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copied' : 'Copy guest link'}
          </button>
          <a
            href={whatsappUrl(`You're invited! ${c.title}\n${link}`)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#25d366] px-4 py-2.5 text-xs font-extrabold text-ink hover:brightness-95"
          >
            <MessageCircle className="h-4 w-4" /> WhatsApp
          </a>
          <Link
            to={`/host?type=personal&edit=${encodeURIComponent(c.slug)}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-black/15 bg-white px-4 py-2.5 text-xs font-bold text-black hover:border-[#fb6107]"
          >
            <Pencil className="h-4 w-4" /> Edit
          </Link>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2 sm:gap-3">
        {[
          {
            id: 'yes' as const,
            label: 'Going',
            value: view.summary.people,
            sub: `${view.summary.yes} ${view.summary.yes === 1 ? 'reply' : 'replies'}`,
          },
          { id: 'maybe' as const, label: 'Maybe', value: view.summary.maybe, sub: 'replies' },
          { id: 'no' as const, label: "Can't come", value: view.summary.no, sub: 'replies' },
        ].map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setFilter((f) => (f === s.id ? 'all' : s.id))}
            aria-pressed={filter === s.id}
            className={`rounded-2xl p-3 text-left transition sm:p-4 ${
              filter === s.id ? 'bg-black text-white' : 'bg-cream text-black hover:bg-black/[0.06]'
            }`}
          >
            <div className="text-[11px] font-extrabold uppercase tracking-wider opacity-70">
              {s.label}
            </div>
            <div className="text-2xl font-extrabold sm:text-3xl">{s.value}</div>
            <div className="text-[11px] opacity-60">
              {s.id === 'yes' ? `people · ${s.sub}` : s.sub}
            </div>
          </button>
        ))}
      </div>

      <div className="mt-5">
        {rsvps.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-black/15 p-6 text-center text-sm text-black/60">
            No replies yet. Share the link and they will appear here.
          </div>
        ) : (
          <>
            <div className="mb-2 flex items-center justify-between text-xs text-black/55">
              <span>
                {filter === 'all' ? `${rsvps.length} replies` : `${list.length} shown`}
                {notes > 0 && ` · ${notes} with a note`}
              </span>
              <button
                type="button"
                onClick={downloadCsv}
                className="inline-flex items-center gap-1 font-bold text-black/70 hover:text-black"
              >
                <Download className="h-3.5 w-3.5" /> Download list
              </button>
            </div>
            <ul className="max-h-[420px] divide-y divide-black/8 overflow-y-auto rounded-2xl border border-black/10">
              {list.map((r, i) => (
                <GuestRow key={`${r.name}-${i}`} r={r} />
              ))}
            </ul>
          </>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-black/8 pt-4 text-xs">
        <span className="text-black/55">
          Guest link:{' '}
          <span className="font-semibold text-black/75">{link.replace(/^https?:\/\//, '')}</span>
        </span>
        {c.status === 'cancelled' ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => setStatus('active')}
            className="font-extrabold text-olive hover:underline"
          >
            Restore this celebration
          </button>
        ) : confirmCancel ? (
          <span className="flex items-center gap-2">
            <span className="font-semibold text-black/70">Guests will see it is cancelled.</span>
            <button
              type="button"
              disabled={busy}
              onClick={() => setStatus('cancelled')}
              className="rounded-full bg-danger px-3 py-1.5 font-extrabold text-snow"
            >
              {busy ? 'Cancelling…' : 'Yes, cancel it'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmCancel(false)}
              className="font-bold text-black/60 hover:text-black"
            >
              Keep it
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmCancel(true)}
            className="font-bold text-danger hover:underline"
          >
            Cancel celebration
          </button>
        )}
      </div>
    </section>
  );
};

const GuestRow: React.FC<{ r: CelebrationRsvpDTO }> = ({ r }) => (
  <li className="flex items-start gap-3 bg-white px-4 py-3">
    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cream text-xs font-extrabold text-black/70">
      {r.name.charAt(0).toUpperCase()}
    </span>
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="text-sm font-extrabold text-black">{r.name}</span>
        <span
          className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${RESPONSE_STYLE[r.response]}`}
        >
          {r.response === 'yes' ? 'Going' : r.response === 'maybe' ? 'Maybe' : "Can't come"}
        </span>
        {r.response !== 'no' && r.guests > 1 && (
          <span className="text-[11px] font-bold text-black/55">{r.guests} people</span>
        )}
      </div>
      {r.note && <p className="mt-1 text-xs leading-relaxed text-black/70">“{r.note}”</p>}
    </div>
    <span className="shrink-0 text-[11px] text-black/45">
      {new Date(r.updatedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
    </span>
  </li>
);
