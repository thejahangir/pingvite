import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQueries } from '@tanstack/react-query';
import {
  ArrowRight,
  CalendarPlus,
  Check,
  Compass,
  Heart,
  MapPin,
  Navigation,
  PartyPopper,
  Plus,
  Sparkles,
  Ticket,
  TrendingUp,
  UserRound,
} from 'lucide-react';
import { usePingvite, useUser } from '../context/PingviteContext';
import { UserAvatar } from '../components/UserAvatar';
import { EventCard } from '../components/EventCard';
import { Underlined } from '../components/BrushStroke';
import { savedEvents } from '../lib/localList';
import {
  buildGoogleCalendarUrl,
  formatEventDate,
  formatMoney,
  getAvailability,
} from '../lib/format';
import { countdown, fetchCelebration, hostedCelebrations } from '../lib/celebrations';
import { greeting, hostedEventsFor, profileChecklist, salesFor } from '../lib/account';
import type { BookingDTO, CurrencyCode, EventDTO } from '../types/pingvite';

const card = 'rounded-[24px] border border-black/10 bg-white p-5 shadow-sm sm:p-6';

/** "Tomorrow", "In 5 days", "Today" or "Happening now" for an event. */
function whenLabel(ev: EventDTO, now = Date.now()) {
  const start = new Date(ev.startTime).getTime();
  if (now >= start) return 'Happening now';
  const midnight = (t: number) => new Date(t).setHours(0, 0, 0, 0);
  const days = Math.round((midnight(start) - midnight(now)) / 86_400_000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return `In ${days} days`;
}

const SectionHead: React.FC<{
  title: string;
  sub?: string;
  action?: { to: string; label: string };
}> = ({ title, sub, action }) => (
  <div className="mb-4 flex items-end justify-between gap-3">
    <div>
      <h2 className="text-lg font-extrabold tracking-tight text-black">{title}</h2>
      {sub && <p className="text-xs text-black/55">{sub}</p>}
    </div>
    {action && (
      <Link
        to={action.to}
        className="group inline-flex shrink-0 items-center gap-1 text-xs font-bold text-[#e15403] hover:text-[#fb6107]"
      >
        {action.label}
        <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
      </Link>
    )}
  </div>
);

export const DashboardPage: React.FC = () => {
  const { bookings, events, categories, selectedCity } = usePingvite();
  const user = useUser();
  const savedSlugs = savedEvents.use();
  const celebrations = hostedCelebrations.use();
  const now = Date.now();

  const upcoming = useMemo(
    () =>
      bookings
        .filter((b) => new Date(b.event.endTime).getTime() >= now)
        .sort((a, b) => a.event.startTime.localeCompare(b.event.startTime)),
    [bookings, now]
  );
  const past = bookings.filter((b) => new Date(b.event.endTime).getTime() < now);

  const saved = savedSlugs
    .map((slug) => events.find((e) => e.slug === slug))
    .filter((e): e is EventDTO => Boolean(e) && new Date(e!.endTime).getTime() >= now)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const hosted = hostedEventsFor(events, user);
  const sales = salesFor(hosted.events);

  // Suggestions: the person's city and interests, skipping what they already booked.
  const picks = useMemo(() => {
    const booked = new Set(bookings.map((b) => b.event.slug));
    const city = user.homeCity ?? (selectedCity !== 'All Cities' ? selectedCity : null);
    const liked = new Set(user.interests ?? []);
    const score = (e: EventDTO) =>
      (city && e.city === city ? 2 : 0) +
      (liked.has(e.category.slug) ? 3 : 0) +
      (e.isFeatured ? 1 : 0);
    return events
      .filter(
        (e) =>
          new Date(e.startTime).getTime() > now &&
          !booked.has(e.slug) &&
          getAvailability(e) !== 'sold-out'
      )
      .sort((a, b) => score(b) - score(a) || a.startTime.localeCompare(b.startTime))
      .slice(0, 4);
  }, [events, bookings, user.homeCity, user.interests, selectedCity, now]);

  const checklist = profileChecklist(user);
  const doneSteps = checklist.filter((c) => c.done).length;
  const firstName = user.name.trim().split(/\s+/)[0] || 'there';

  const stats = [
    {
      to: '/my-tickets',
      icon: Ticket,
      value: upcoming.length,
      label: upcoming.length === 1 ? 'Upcoming plan' : 'Upcoming plans',
      tone: 'bg-[#f3de2c] text-ink',
    },
    {
      to: '/saved',
      icon: Heart,
      value: saved.length,
      label: 'Saved events',
      tone: 'bg-[#fb6107] text-snow',
    },
    {
      to: '#celebrations',
      icon: PartyPopper,
      value: celebrations.length,
      label: celebrations.length === 1 ? 'Celebration' : 'Celebrations',
      tone: 'bg-[#7cb518] text-ink',
    },
    {
      to: '/host#dashboard',
      icon: TrendingUp,
      value: sales.sold,
      label: 'Tickets sold',
      tone: 'bg-black text-white',
    },
  ];

  return (
    <div className="min-h-screen bg-cream pb-20 text-black">
      {/* Header */}
      <section className="border-b border-black/10 bg-gradient-to-br from-warm via-white to-limewash">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-4">
              <Link to="/profile" aria-label="Edit your profile" className="shrink-0">
                <UserAvatar
                  name={user.name}
                  photo={user.avatarUrl}
                  className="h-16 w-16 text-2xl ring-4 ring-white sm:h-20 sm:w-20 sm:text-3xl"
                />
              </Link>
              <div>
                <p className="text-sm font-semibold text-black/60">{greeting()},</p>
                <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
                  <Underlined>{firstName}</Underlined>
                </h1>
                <p className="mt-1.5 text-sm text-black/65">
                  {upcoming.length > 0
                    ? `Next up: ${upcoming[0].event.title}, ${whenLabel(upcoming[0].event, now).toLowerCase()}.`
                    : 'Your plans, saved events and everything you host, in one place.'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                to="/explore"
                className="inline-flex items-center gap-2 rounded-full bg-[#fb6107] px-5 py-3 text-sm font-extrabold text-snow shadow-md transition hover:bg-[#e15403]"
              >
                <Compass className="h-4 w-4" /> Find events
              </Link>
              <Link
                to="/host"
                className="inline-flex items-center gap-2 rounded-full border border-black/15 bg-white px-5 py-3 text-sm font-bold text-black transition hover:border-[#fb6107]"
              >
                <Plus className="h-4 w-4" /> Host an event
              </Link>
              <Link
                to="/host?type=personal"
                className="inline-flex items-center gap-2 rounded-full border border-black/15 bg-white px-5 py-3 text-sm font-bold text-black transition hover:border-[#fb6107]"
              >
                <PartyPopper className="h-4 w-4" /> Plan a celebration
              </Link>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {stats.map((s) => {
              const inner = (
                <>
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${s.tone}`}
                  >
                    <s.icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-2xl font-extrabold leading-none">{s.value}</span>
                    <span className="mt-1 block truncate text-xs font-semibold text-black/60">
                      {s.label}
                    </span>
                  </span>
                </>
              );
              const cls =
                'flex items-center gap-3 rounded-[20px] border border-black/10 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-[#fb6107]/50 hover:shadow-md';
              return s.to.startsWith('#') ? (
                <a key={s.label} href={s.to} className={cls}>
                  {inner}
                </a>
              ) : (
                <Link key={s.label} to={s.to} className={cls}>
                  {inner}
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <div className="mx-auto mt-8 grid max-w-7xl grid-cols-1 gap-6 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        <div className="space-y-6 lg:col-span-8">
          <NextUp booking={upcoming[0]} more={upcoming.length - 1} now={now} />
          <Celebrations list={celebrations} now={now} />
          <HostedEvents events={hosted.events} sample={hosted.sample} sales={sales} />
        </div>

        <aside className="space-y-6 lg:col-span-4">
          {/* Profile */}
          <section className={card} aria-labelledby="profile-card">
            <div className="flex items-center gap-3">
              <UserAvatar name={user.name} photo={user.avatarUrl} className="h-12 w-12 text-lg" />
              <div className="min-w-0">
                <h2 id="profile-card" className="truncate text-base font-extrabold">
                  {user.name}
                </h2>
                <p className="truncate text-xs text-black/55">
                  {user.homeCity ? `${user.homeCity} · ` : ''}
                  {user.joinedAt
                    ? `Member since ${new Date(user.joinedAt).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}`
                    : user.email}
                </p>
              </div>
            </div>
            {doneSteps < checklist.length ? (
              <>
                <div className="mt-5 flex items-center justify-between text-xs font-bold">
                  <span>Profile {Math.round((doneSteps / checklist.length) * 100)}% complete</span>
                  <span className="text-black/50">
                    {doneSteps}/{checklist.length}
                  </span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-black/[0.07]">
                  <div
                    className="h-full rounded-full bg-[#7cb518] transition-all"
                    style={{ width: `${(doneSteps / checklist.length) * 100}%` }}
                  />
                </div>
                <ul className="mt-4 space-y-2">
                  {checklist.map((c) => (
                    <li key={c.id} className="flex items-center gap-2.5 text-sm">
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                          c.done ? 'bg-[#7cb518] text-ink' : 'border-2 border-black/15'
                        }`}
                      >
                        {c.done && <Check className="h-3 w-3" strokeWidth={3} />}
                      </span>
                      <span className={c.done ? 'text-black/45 line-through' : 'font-semibold'}>
                        {c.label}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-xs text-black/55">
                  A complete profile gets you better picks and faster checkout.
                </p>
              </>
            ) : (
              <p className="mt-4 flex items-center gap-2 rounded-2xl bg-limewash p-3 text-xs font-semibold text-olive">
                <Check className="h-4 w-4" /> Your profile is complete.
              </p>
            )}
            <Link
              to="/profile"
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full border border-black/15 py-2.5 text-sm font-bold transition hover:border-[#fb6107]"
            >
              <UserRound className="h-4 w-4" /> Edit profile
            </Link>
          </section>

          {/* Saved */}
          <section className={card}>
            <SectionHead
              title="Saved for later"
              sub="Soonest first"
              action={saved.length > 0 ? { to: '/saved', label: 'See all' } : undefined}
            />
            {saved.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-black/15 p-4 text-center text-sm text-black/60">
                Tap the <Heart className="inline h-3.5 w-3.5 text-[#fb6107]" /> on any event to keep
                it here while you decide.
              </p>
            ) : (
              <ul className="space-y-3">
                {saved.slice(0, 3).map((e) => (
                  <MiniEvent key={e.id} event={e} />
                ))}
              </ul>
            )}
          </section>

          {/* Story */}
          <section className="rounded-[24px] bg-ink p-5 text-snow shadow-sm ring-1 ring-black/10 sm:p-6">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#f3de2c]">
              <Sparkles className="h-4 w-4" /> Your Pingvite so far
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-4">
              {[
                { label: 'Events attended', value: past.length },
                {
                  label: 'Tickets booked',
                  value: bookings.reduce((n, b) => n + b.tickets.length, 0),
                },
                {
                  label: 'Cities explored',
                  value: new Set(bookings.map((b) => b.event.city)).size,
                },
                { label: 'Celebrations hosted', value: celebrations.length },
              ].map((s) => (
                <div key={s.label}>
                  <dt className="text-[11px] font-semibold text-snow/60">{s.label}</dt>
                  <dd className="text-2xl font-extrabold">{s.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        </aside>
      </div>

      {/* Picks */}
      {picks.length > 0 && (
        <section className="mx-auto mt-12 max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHead
            title="Picked for you"
            sub={
              user.interests?.length
                ? `Based on ${user.interests
                    .map((s) => categories.find((c) => c.slug === s)?.name)
                    .filter(Boolean)
                    .slice(0, 2)
                    .join(' and ')}${user.homeCity ? ` in ${user.homeCity}` : ''}`
                : 'Tell us what you love in your profile for better picks'
            }
            action={{ to: '/explore', label: 'Explore all' }}
          />
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {picks.map((e) => (
              <EventCard key={e.id} event={e} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

const MiniEvent: React.FC<{ event: EventDTO }> = ({ event }) => {
  const d = formatEventDate(event.startTime, event.country);
  return (
    <li>
      <Link to={`/events/${event.slug}`} className="group flex items-center gap-3">
        <img
          src={event.coverImage}
          alt=""
          loading="lazy"
          className="h-14 w-14 shrink-0 rounded-xl object-cover"
        />
        <span className="min-w-0">
          <span className="block truncate text-sm font-extrabold group-hover:text-[#e15403]">
            {event.title}
          </span>
          <span className="block truncate text-xs text-black/55">
            {d.weekdayShort}, {d.dayNum} {d.monthShort} · {event.city}
          </span>
        </span>
      </Link>
    </li>
  );
};

const NextUp: React.FC<{ booking?: BookingDTO; more: number; now: number }> = ({
  booking,
  more,
  now,
}) => {
  if (!booking) {
    return (
      <section className={`${card} flex flex-col items-center py-10 text-center`}>
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-warm text-[#fb6107]">
          <Ticket className="h-7 w-7" />
        </span>
        <h2 className="mt-4 text-xl font-extrabold">Nothing planned yet</h2>
        <p className="mt-1.5 max-w-sm text-sm text-black/60">
          Concerts, supper clubs, workshops and more are happening near you this week.
        </p>
        <Link
          to="/explore"
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#fb6107] px-6 py-3 text-sm font-extrabold text-snow hover:bg-[#e15403]"
        >
          <Compass className="h-4 w-4" /> Find something to do
        </Link>
      </section>
    );
  }
  const ev = booking.event;
  const d = formatEventDate(ev.startTime, ev.country);
  const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${ev.venue}, ${ev.city}`)}`;
  return (
    <section
      aria-labelledby="next-up"
      className="overflow-hidden rounded-[24px] border border-black/10 bg-white shadow-sm"
    >
      <div className="grid sm:grid-cols-5">
        <div className="relative sm:col-span-2">
          <img
            src={ev.coverImage}
            alt=""
            className="h-48 w-full object-cover sm:h-full sm:min-h-[260px]"
          />
          <span className="absolute left-3 top-3 rounded-full bg-[#fb6107] px-3 py-1 text-xs font-extrabold text-snow shadow">
            {whenLabel(ev, now)}
          </span>
        </div>
        <div className="p-5 sm:col-span-3 sm:p-6">
          <div className="text-xs font-extrabold uppercase tracking-wider text-[#e15403]">
            Next up
          </div>
          <h2 id="next-up" className="mt-1 text-2xl font-extrabold leading-tight tracking-tight">
            <Link to={`/events/${ev.slug}`} className="hover:text-[#e15403]">
              {ev.title}
            </Link>
          </h2>
          <div className="mt-3 space-y-1.5 text-sm text-black/70">
            <div className="flex items-center gap-2">
              <CalendarPlus className="h-4 w-4 shrink-0 text-black/45" />
              {d.fullDate} · {d.timeStr} {d.zoneLabel}
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0 text-black/45" />
              <span className="truncate">{ev.isOnline ? 'Online' : `${ev.venue}, ${ev.city}`}</span>
            </div>
            <div className="flex items-center gap-2">
              <Ticket className="h-4 w-4 shrink-0 text-black/45" />
              {booking.tickets.length} {booking.tickets.length === 1 ? 'ticket' : 'tickets'} · Code{' '}
              <span className="font-mono font-bold text-black">{booking.bookingCode}</span>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link
              to="/my-tickets"
              className="inline-flex items-center gap-1.5 rounded-full bg-black px-4 py-2.5 text-xs font-extrabold text-white hover:bg-[#fb6107] hover:text-snow"
            >
              <Ticket className="h-4 w-4" /> Show ticket
            </Link>
            <a
              href={buildGoogleCalendarUrl(ev)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-black/15 px-4 py-2.5 text-xs font-bold hover:border-[#fb6107]"
            >
              <CalendarPlus className="h-4 w-4" /> Add to calendar
            </a>
            {!ev.isOnline && (
              <a
                href={maps}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-black/15 px-4 py-2.5 text-xs font-bold hover:border-[#fb6107]"
              >
                <Navigation className="h-4 w-4" /> Directions
              </a>
            )}
          </div>
          {more > 0 && (
            <Link
              to="/my-tickets"
              className="mt-4 inline-block text-xs font-bold text-black/60 hover:text-black"
            >
              + {more} more {more === 1 ? 'plan' : 'plans'} coming up
            </Link>
          )}
        </div>
      </div>
    </section>
  );
};

const Celebrations: React.FC<{
  list: ReturnType<typeof hostedCelebrations.use>;
  now: number;
}> = ({ list, now }) => {
  const shown = list.slice(0, 6);
  const replies = useQueries({
    queries: shown.map((c) => ({
      queryKey: ['celebration', c.slug, true],
      queryFn: () => fetchCelebration(c.slug, { token: c.token }),
      staleTime: 30_000,
    })),
  });

  return (
    <section id="celebrations" className={`${card} scroll-mt-24`}>
      <SectionHead
        title="Your celebrations"
        sub="Personal invitations you host · free"
        action={{ to: '/host?type=personal', label: 'New invitation' }}
      />
      {shown.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-limewash/70 p-6 text-center sm:flex-row sm:text-left">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-olive">
            <PartyPopper className="h-6 w-6" />
          </span>
          <div className="flex-1">
            <div className="font-extrabold">A birthday or anniversary coming up?</div>
            <p className="text-sm text-black/65">
              Design a card, share one private link and watch the replies come in. Always free.
            </p>
          </div>
          <Link
            to="/host?type=personal"
            className="shrink-0 rounded-full bg-[#fb6107] px-5 py-2.5 text-sm font-extrabold text-snow hover:bg-[#e15403]"
          >
            Plan one
          </Link>
        </div>
      ) : (
        <ul className="divide-y divide-black/[0.07]">
          {shown.map((c, i) => {
            const q = replies[i];
            const view = q.data;
            const status = view?.celebration.status;
            const when = countdown(c.startsAt, view?.celebration.endsAt ?? null, now);
            return (
              <li key={c.slug}>
                <Link
                  to={`/celebrate/${c.slug}#host=${c.token}`}
                  className="group flex items-center gap-3 py-3"
                >
                  <img
                    src={c.photoUrl.replace(/([?&]w=)\d+/, '$1200')}
                    alt=""
                    className="h-12 w-12 shrink-0 rounded-xl object-cover"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-extrabold group-hover:text-[#e15403]">
                      {view?.celebration.title ?? c.title}
                    </span>
                    <span className="block truncate text-xs text-black/55">
                      {status === 'cancelled' ? 'Cancelled' : (when ?? 'Took place')}
                      {' · '}
                      {new Date(c.startsAt).toLocaleDateString('en-GB', {
                        day: 'numeric',
                        month: 'short',
                      })}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    {view ? (
                      <>
                        <span className="block text-lg font-extrabold leading-none">
                          {view.summary.people}
                        </span>
                        <span className="text-[11px] text-black/55">
                          going{view.summary.maybe ? ` · ${view.summary.maybe} maybe` : ''}
                        </span>
                      </>
                    ) : q.isError ? (
                      <span className="text-[11px] text-black/45">Replies</span>
                    ) : (
                      <span className="skeleton block h-8 w-12 rounded-lg" aria-hidden="true" />
                    )}
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-black/30 transition group-hover:translate-x-0.5 group-hover:text-[#e15403]" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

const HostedEvents: React.FC<{
  events: EventDTO[];
  sample: boolean;
  sales: ReturnType<typeof salesFor>;
}> = ({ events, sample, sales }) => {
  const revenue = Object.entries(sales.revenue)
    .filter(([, v]) => v)
    .map(([cur, v]) => formatMoney(v!, cur as CurrencyCode));
  return (
    <section className={card}>
      <SectionHead
        title="Events you host"
        sub={
          sample
            ? 'Sample events: yours appear here once you publish'
            : 'Ticketed events on Pingvite'
        }
        action={{ to: '/host#dashboard', label: 'Organizer Studio' }}
      />
      <div className="mb-4 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-cream p-3.5">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-black/55">
            Tickets sold
          </div>
          <div className="text-2xl font-extrabold">
            {sales.sold}
            <span className="text-sm font-semibold text-black/45"> / {sales.capacity}</span>
          </div>
        </div>
        <div className="rounded-2xl bg-cream p-3.5">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-black/55">
            Revenue
          </div>
          <div className="truncate text-2xl font-extrabold">{revenue.join(' + ') || '—'}</div>
        </div>
      </div>
      <ul className="space-y-3">
        {events.slice(0, 4).map((ev) => {
          const sold = ev.ticketTiers.reduce((n, t) => n + t.soldQuantity, 0);
          const total = ev.ticketTiers.reduce((n, t) => n + t.totalQuantity, 0) || 1;
          const d = formatEventDate(ev.startTime, ev.country);
          return (
            <li key={ev.id}>
              <Link
                to={`/events/${ev.slug}`}
                className="group flex items-center gap-3 rounded-2xl p-1.5 transition hover:bg-cream"
              >
                <img
                  src={ev.coverImage}
                  alt=""
                  loading="lazy"
                  className="h-14 w-20 shrink-0 rounded-xl object-cover"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-extrabold group-hover:text-[#e15403]">
                    {ev.title}
                  </span>
                  <span className="block truncate text-xs text-black/55">
                    {d.dayNum} {d.monthShort} · {ev.city}
                  </span>
                  <span className="mt-1.5 flex items-center gap-2">
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-black/[0.07]">
                      <span
                        className="block h-full rounded-full bg-[#fb6107]"
                        style={{ width: `${Math.min(100, (sold / total) * 100)}%` }}
                      />
                    </span>
                    <span className="shrink-0 text-[11px] font-bold text-black/60">
                      {sold}/{total}
                    </span>
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <Link
        to="/host"
        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full border border-dashed border-black/20 py-2.5 text-sm font-bold text-black/70 transition hover:border-[#fb6107] hover:text-black"
      >
        <Plus className="h-4 w-4" /> Host a new event
      </Link>
    </section>
  );
};
