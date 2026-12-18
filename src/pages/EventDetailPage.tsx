import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BadgeCheck,
  Calendar,
  CheckCircle2,
  Clock,
  Globe,
  MapPin,
  Minus,
  Plus,
  Share2,
  ShieldCheck,
  Sparkles,
  Ticket,
  LogIn,
} from 'lucide-react';
import { usePingvite } from '../context/PingviteContext';
import { loginHref } from '../components/Navbar';
import {
  formatEventDate,
  formatMoney,
  getAvailability,
  getLowestPrice,
  getRemaining,
} from '../lib/format';
import type { TicketTierDTO } from '../types/pingvite';
import { CategoryIcon } from '../components/CategoryIcon';
import { useCoverAccent } from '../lib/useCoverAccent';
import { useTheme } from '../lib/theme';
import { recentEvents } from '../lib/localList';
import { SaveButton } from '../components/SaveButton';
import { usePresence } from '../lib/motion';
import { trackFeature } from '../lib/track';
import { EventDetailSkeleton } from '../components/Skeleton';

/** Events where this visit already counted a booking start. */
const bookingStarted = new Set<string>();

export const EventDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { state } = useLocation();
  const { getEventBySlug, createBooking, user, isLoadingEvents } = usePingvite();

  const event = slug ? getEventBySlug(slug) : undefined;
  // The page takes its mood from the cover photo; buttons keep the brand orange.
  const photoColours = useCoverAccent(event?.coverImage);
  const { theme } = useTheme();
  const cover = photoColours && (theme === 'dark' ? photoColours.dark : photoColours);
  // Remembered for "Pick up where you left off" on the home page.
  useEffect(() => {
    if (event) recentEvents.add(event.slug);
  }, [event?.slug]); // eslint-disable-line react-hooks/exhaustive-deps
  // Only holds tiers the visitor has changed; selectedItems adds the default.
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [attendeeName, setAttendeeName] = useState(user?.name ?? '');
  // Fill in the name once the account has loaded.
  useEffect(() => {
    if (user) setAttendeeName((n) => n || user.name);
  }, [user]);
  const [isBooking, setIsBooking] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [activePhoto, setActivePhoto] = useState(0);
  const [ticketPanel, setTicketPanel] = useState<HTMLDivElement | null>(null);
  const [panelIsBelow, setPanelIsBelow] = useState(false);
  const bookingBar = usePresence(panelIsBelow);

  // Phones show a fixed booking bar until the ticket panel scrolls into view.
  useEffect(() => {
    if (!ticketPanel) return;
    const observer = new IntersectionObserver(([entry]) => {
      setPanelIsBelow(!entry.isIntersecting && entry.boundingClientRect.top > 0);
    });
    observer.observe(ticketPanel);
    return () => observer.disconnect();
  }, [ticketPanel]);

  // "Book my seat" on an invitation opens the page at the tickets.
  const openTickets = Boolean(state?.openTickets);
  useEffect(() => {
    if (!openTickets || !ticketPanel) return;
    const timer = window.setTimeout(() => {
      ticketPanel.scrollIntoView({ block: 'start' });
      ticketPanel.focus({ preventScroll: true });
    });
    return () => window.clearTimeout(timer);
  }, [openTickets, ticketPanel]);

  const selectedItems = useMemo(() => {
    if (!event) return [];
    // Start with one ticket in the first tier that still has seats.
    const defaultTier = event.ticketTiers.find((t) => getRemaining(t) > 0);
    return event.ticketTiers
      .map((tier) => ({
        tier,
        quantity: Math.min(
          quantities[tier.id] ?? (tier.id === defaultTier?.id ? 1 : 0),
          getRemaining(tier)
        ),
      }))
      .filter((x) => x.quantity > 0);
  }, [event, quantities]);

  const totalTickets = selectedItems.reduce((acc, item) => acc + item.quantity, 0);
  const subtotal = selectedItems.reduce((acc, item) => acc + item.tier.price * item.quantity, 0);
  const currency = event?.ticketTiers[0]?.currency ?? 'INR';

  // Still loading: show the page's shape, not "Event not found".
  if (!event && isLoadingEvents) return <EventDetailSkeleton />;
  if (!event) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="text-3xl font-extrabold text-black">Event not found</h1>
        <p className="mt-2 text-sm text-black/65">
          This event may have ended or moved. Explore all live experiences on Pingvite.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#fb6107] px-6 py-3 text-sm font-bold text-snow"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Discovery
        </Link>
      </div>
    );
  }

  const soldOut = getAvailability(event) === 'sold-out';
  const startFmt = formatEventDate(event.startTime, event.country);
  const endFmt = formatEventDate(event.endTime, event.country);
  const endsSameDay = startFmt.fullDate === endFmt.fullDate;
  const lowest = getLowestPrice(event);
  const photos = event.gallery.length > 0 ? event.gallery : [event.coverImage];

  const getQuantity = (tier: TicketTierDTO) =>
    selectedItems.find((item) => item.tier.id === tier.id)?.quantity ?? 0;

  const adjustQty = (tier: TicketTierDTO, delta: number) => {
    const next = Math.max(0, Math.min(10, getRemaining(tier), getQuantity(tier) + delta));
    if (delta > 0 && !bookingStarted.has(event.slug)) {
      bookingStarted.add(event.slug);
      trackFeature('booking_start', event.slug);
    }
    setQuantities((prev) => ({ ...prev, [tier.id]: next }));
  };

  const goToTickets = () => {
    ticketPanel?.scrollIntoView();
    ticketPanel?.focus({ preventScroll: true });
  };

  const handleShare = () => {
    trackFeature('share_link', event.slug);
    navigator.clipboard?.writeText(window.location.href).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate(loginHref(`/events/${event.slug}`));
      return;
    }
    if (totalTickets === 0) {
      setBookingError('Please select at least 1 ticket tier.');
      return;
    }
    setBookingError('');
    setIsBooking(true);
    try {
      const booking = await createBooking({
        eventId: event.id,
        attendeeName: attendeeName.trim() || user.name,
        attendeeEmail: user.email,
        items: selectedItems.map((i) => ({ tierId: i.tier.id, quantity: i.quantity })),
      });
      navigate('/my-tickets', { state: { newBookingCode: booking.bookingCode } });
    } catch (err) {
      setBookingError(err instanceof Error ? err.message : 'Unable to complete booking.');
    } finally {
      setIsBooking(false);
    }
  };

  return (
    <div
      className="relative isolate min-h-screen bg-canvas pb-20 text-black"
      style={
        cover
          ? ({
              '--ev-tint': cover.tint,
              '--ev-accent': cover.accent,
              '--ev-soft': cover.soft,
            } as React.CSSProperties)
          : undefined
      }
    >
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-x-0 top-0 -z-10 h-[680px] transition-opacity duration-700 ${
          cover ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          backgroundImage: cover
            ? `linear-gradient(to bottom, ${cover.tint}, rgb(var(--c-canvas)))`
            : undefined,
        }}
      />
      {/* Top Breadcrumb Bar */}
      <div className="border-b border-black/8 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <Link
            to="/"
            onClick={(e) => {
              // Step back to the list as it was, unless opening a new tab.
              if (!(state?.fromList || state?.fromInvite) || e.ctrlKey || e.metaKey || e.shiftKey)
                return;
              e.preventDefault();
              navigate(-1);
            }}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-black/75 hover:text-[#fb6107]"
          >
            <ArrowLeft className="h-4 w-4" />
            {state?.fromInvite
              ? 'Back to invitation'
              : state?.fromList
                ? 'Back to events'
                : 'All events'}
          </Link>
          <div className="flex items-center gap-2">
            <SaveButton event={event} withLabel className="min-h-8" />
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 rounded-full border border-black/12 bg-cream px-4 py-1.5 text-xs font-bold text-black hover:border-[#fb6107]"
            >
              <Share2 className="h-3.5 w-3.5" />
              {copiedLink ? 'Link Copied!' : 'Share Event'}
            </button>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Column: Gallery + Details */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-6">
            {/* Cover Gallery */}
            <div className="overflow-hidden rounded-[24px] border border-black/10 bg-white shadow-editorial">
              <div className="relative h-72 sm:h-96 w-full bg-cream">
                <img
                  src={photos[activePhoto] || event.coverImage}
                  alt={event.title}
                  className="h-full w-full object-cover"
                />
                <div className="absolute left-4 top-4 flex flex-wrap gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-xs font-extrabold text-[color:var(--ev-accent,rgb(var(--c-olive)))] shadow-sm">
                    <CategoryIcon name={event.category.icon} className="h-3.5 w-3.5" />
                    {event.category.name}
                  </span>
                  <span
                    className={`rounded-full px-3 py-1.5 text-xs font-extrabold shadow-sm ${
                      soldOut ? 'bg-ink text-snow' : 'bg-[#7cb518] text-ink'
                    }`}
                  >
                    {soldOut ? 'Sold out' : 'Instant Booking'}
                  </span>
                </div>
              </div>

              {photos.length > 1 && (
                <div className="flex gap-2.5 overflow-x-auto p-3.5 bg-white border-t border-black/8">
                  {photos.map((src, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActivePhoto(idx)}
                      className={`h-16 w-24 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                        activePhoto === idx
                          ? 'border-[color:var(--ev-accent,#7cb518)]'
                          : 'border-transparent opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img src={src} alt="" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Event Title & Organizer Card */}
            <div className="rounded-[24px] border border-black/10 bg-white p-6 sm:p-8 shadow-editorial">
              <h1 className="text-2xl font-extrabold tracking-tight text-black sm:text-4xl">
                {event.title}
              </h1>

              {/* Key Info Pills */}
              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex items-start gap-3 rounded-2xl bg-[color:var(--ev-tint,rgb(var(--c-cream)))] p-4 transition-colors duration-700">
                  <Calendar className="mt-0.5 h-5 w-5 shrink-0 text-[color:var(--ev-accent,#fb6107)]" />
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-black/50">
                      Date & Time
                    </div>
                    <div className="mt-0.5 text-sm font-bold text-black">{startFmt.fullDate}</div>
                    <div className="mt-0.5 flex items-center gap-1 text-xs text-black/70">
                      <Clock className="h-3.5 w-3.5" />
                      <span>
                        {startFmt.timeStr} – {endsSameDay ? '' : `${endFmt.fullDate}, `}
                        {endFmt.timeStr}
                        {startFmt.zoneLabel && ` ${startFmt.zoneLabel} (${event.city} time)`}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-2xl bg-[color:var(--ev-tint,rgb(var(--c-cream)))] p-4 transition-colors duration-700">
                  {event.isOnline ? (
                    <Globe className="mt-0.5 h-5 w-5 shrink-0 text-olive" />
                  ) : (
                    <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[color:var(--ev-accent,#fb6107)]" />
                  )}
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-black/50">
                      {event.isOnline ? 'Online Access' : 'Venue'}
                    </div>
                    <div className="mt-0.5 text-sm font-bold text-black">{event.venue}</div>
                    <div className="mt-0.5 text-xs text-black/70">
                      {event.city}, {event.country}
                    </div>
                  </div>
                </div>
              </div>

              {/* Organizer Verified Card */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#7cb518]/40 bg-[#7cb518]/10 p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#7cb518] text-base font-extrabold text-ink">
                    {event.organizer.name.charAt(0)}
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-extrabold text-black">
                        {event.organizer.name}
                      </span>
                      {event.organizer.isVerified && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#7cb518] px-2 py-0.5 text-[10px] font-extrabold text-ink">
                          <BadgeCheck className="h-3 w-3" />
                          Verified
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-black/65">
                      Trusted Pingvite Host · Instant e-ticket delivery
                    </p>
                  </div>
                </div>
                <Link
                  to={`/invitations?event=${encodeURIComponent(event.id)}`}
                  className="text-xs font-bold text-olive hover:underline"
                >
                  Create invite for friends →
                </Link>
              </div>

              {/* About */}
              <div className="mt-7">
                <h2 className="text-lg font-extrabold text-black">About this experience</h2>
                <p className="mt-2.5 text-base leading-relaxed text-black/80">
                  {event.description}
                </p>
              </div>

              {/* Highlights */}
              {event.highlights.length > 0 && (
                <div className="mt-7">
                  <h3 className="text-base font-extrabold text-black">What&apos;s included</h3>
                  <ul className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {event.highlights.map((item, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 rounded-2xl bg-[color:var(--ev-tint,rgb(var(--c-cream)))] p-3 text-sm text-black/85 transition-colors duration-700"
                      >
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[color:var(--ev-accent,#7cb518)]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Venue Map Placeholder */}
              <div className="mt-7">
                <h3 className="text-base font-extrabold text-black">
                  {event.isOnline ? 'Stream & Joining Details' : 'Location & Directions'}
                </h3>
                <div className="mt-3 flex flex-col justify-between gap-4 rounded-[20px] border border-black/10 bg-gradient-to-br from-cream via-white to-warm p-5 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#f3de2c] text-ink">
                      {event.isOnline ? (
                        <Globe className="h-5 w-5" />
                      ) : (
                        <MapPin className="h-5 w-5" />
                      )}
                    </div>
                    <div>
                      <div className="text-sm font-extrabold text-black">{event.venue}</div>
                      <div className="text-xs text-black/65">
                        {event.isOnline
                          ? 'Joining link is unlocked on your digital QR pass immediately after booking.'
                          : `${event.city}, ${event.country} · Exact pin & entry gate sent with your ticket.`}
                      </div>
                    </div>
                  </div>
                  {!event.isOnline && (
                    <a
                      href={`https://maps.google.com/?q=${encodeURIComponent(`${event.venue}, ${event.city}`)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="shrink-0 rounded-full border border-black/15 bg-white px-4 py-2 text-xs font-bold text-black hover:border-[#fb6107] hover:text-[#fb6107]"
                    >
                      Open in Maps
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Sticky Ticket Selector */}
          <div className="lg:col-span-5 xl:col-span-4">
            <div
              ref={setTicketPanel}
              tabIndex={-1}
              className={`scroll-mt-20 rounded-[24px] border border-black/10 bg-white p-6 shadow-editorial transition-colors duration-700 focus:outline-none lg:sticky lg:top-24 ${
                cover ? 'border-t-4 border-t-[color:var(--ev-accent)]' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-lg font-extrabold text-black">
                  <Ticket className="h-5 w-5 text-[#fb6107]" />
                  Select Tickets
                </h2>
                <span className="rounded-full bg-[#f3de2c] px-2.5 py-1 text-[11px] font-extrabold text-ink">
                  Zero Hidden Fees
                </span>
              </div>

              <form onSubmit={handleCheckout} className="mt-5 space-y-4">
                <div className="space-y-3">
                  {event.ticketTiers.map((tier) => {
                    const remaining = getRemaining(tier);
                    const qty = getQuantity(tier);

                    return (
                      <div
                        key={tier.id}
                        className={`rounded-2xl border p-4 transition ${
                          qty > 0 ? 'border-[#7cb518] bg-limewash' : 'border-black/10 bg-cream'
                        } ${remaining === 0 ? 'opacity-60' : ''}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-sm font-extrabold text-black">{tier.name}</div>
                            <div
                              className={`mt-0.5 text-xs font-semibold ${
                                remaining > 0 ? 'text-olive' : 'text-black'
                              }`}
                            >
                              {remaining > 0
                                ? `${remaining} ${remaining === 1 ? 'spot' : 'spots'} left`
                                : 'Sold out'}
                            </div>
                          </div>
                          <div className="text-base font-extrabold text-black">
                            {formatMoney(tier.price, tier.currency)}
                          </div>
                        </div>

                        {remaining > 0 && (
                          <div className="mt-3 flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => adjustQty(tier, -1)}
                              disabled={qty === 0}
                              aria-label={`Decrease ${tier.name} quantity`}
                              className="flex h-8 w-8 items-center justify-center rounded-full border border-black/15 bg-white text-black disabled:opacity-40"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-7 text-center text-sm font-extrabold text-black">
                              {qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => adjustQty(tier, 1)}
                              disabled={qty >= Math.min(10, remaining)}
                              aria-label={`Increase ${tier.name} quantity`}
                              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#fb6107] text-snow disabled:opacity-40"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {soldOut ? (
                  <div className="border-t border-black/10 pt-4 text-center">
                    <p className="text-base font-extrabold text-black">This event is sold out</p>
                    <p className="mt-1 text-sm text-black/70">
                      Every ticket has been booked. Take a look at similar events instead.
                    </p>
                    <Link
                      to={`/explore?category=${event.category.slug}`}
                      className="mt-4 flex w-full items-center justify-center rounded-full bg-[#fb6107] px-6 py-3.5 text-sm font-extrabold text-snow shadow-md transition hover:bg-[#e15403]"
                    >
                      See more {event.category.name}
                    </Link>
                  </div>
                ) : (
                  <>
                    {/* Attendee Quick Details */}
                    {user ? (
                      <div className="space-y-2 border-t border-black/10 pt-4">
                        <div>
                          <label
                            htmlFor="attendee-name"
                            className="mb-1 block text-xs font-bold text-black/70"
                          >
                            Name on the pass
                          </label>
                          <input
                            id="attendee-name"
                            type="text"
                            required
                            value={attendeeName}
                            onChange={(e) => setAttendeeName(e.target.value)}
                            className="w-full rounded-xl border border-black/15 px-3 py-2 text-sm text-black focus:border-[#fb6107] focus:outline-none"
                          />
                        </div>
                        <p className="text-[11px] font-semibold text-black/55">
                          Tickets are saved to your account,{' '}
                          <span className="text-black/75">{user.email}</span>
                        </p>
                      </div>
                    ) : (
                      <p className="border-t border-black/10 pt-4 text-xs font-semibold text-black/60">
                        Sign in or create a free account to book. It takes a few seconds, and your
                        tickets stay with you on every device.
                      </p>
                    )}

                    {/* Live Subtotal */}
                    <div className="rounded-2xl bg-cream p-4">
                      <div className="flex items-center justify-between text-xs font-semibold text-black/65">
                        <span>Tickets ({totalTickets})</span>
                        <span>{formatMoney(subtotal, currency)}</span>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-xs font-semibold text-olive">
                        <span>Pingvite Instant Pass Fee</span>
                        <span>Included</span>
                      </div>
                      <div className="mt-3 flex items-center justify-between border-t border-black/10 pt-3">
                        <span className="text-sm font-extrabold text-black">Total Payable</span>
                        <span className="text-xl font-extrabold text-black">
                          {totalTickets > 0 ? formatMoney(subtotal, currency) : '—'}
                        </span>
                      </div>
                    </div>

                    {bookingError && (
                      <div className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
                        {bookingError}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isBooking || (Boolean(user) && totalTickets === 0)}
                      className="flex w-full items-center justify-center gap-2 rounded-full bg-[#fb6107] px-6 py-3.5 text-sm font-extrabold text-snow shadow-md transition hover:bg-[#e15403] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {user ? <Sparkles className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
                      {!user
                        ? 'Sign in to book'
                        : isBooking
                        ? 'Confirming Instant Pass...'
                        : `Book Spot${totalTickets > 0 ? ` · ${formatMoney(subtotal, currency)}` : ''}`}
                    </button>

                    <div className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-black/55">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#7cb518]" />
                      <span>Instant QR code generated in My Ticket</span>
                    </div>
                  </>
                )}
              </form>
            </div>
          </div>
        </div>
      </div>

      {/* Phone and tablet booking bar */}
      {bookingBar.mounted && (
        <div
          data-state={bookingBar.state}
          className="motion-sheet no-print fixed inset-x-0 bottom-0 z-30 border-t border-black/10 bg-white px-4 py-3 shadow-[0_-4px_20px_rgba(0,0,0,0.08)] lg:hidden">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-black/65">
                {soldOut
                  ? 'No tickets left'
                  : totalTickets > 0
                    ? `${totalTickets} ${totalTickets === 1 ? 'ticket' : 'tickets'}`
                    : 'From'}
              </div>
              <div className="truncate text-lg font-extrabold text-black">
                {soldOut
                  ? 'Sold out'
                  : totalTickets > 0
                    ? formatMoney(subtotal, currency)
                    : formatMoney(lowest.price, lowest.currency)}
              </div>
            </div>
            {soldOut ? (
              <Link
                to={`/explore?category=${event.category.slug}`}
                className="shrink-0 rounded-full bg-[#fb6107] px-6 py-3.5 text-sm font-extrabold text-snow"
              >
                See similar
              </Link>
            ) : (
              <button
                type="button"
                onClick={goToTickets}
                className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#fb6107] px-6 py-3.5 text-sm font-extrabold text-snow"
              >
                <Ticket className="h-4 w-4" />
                Get tickets
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
