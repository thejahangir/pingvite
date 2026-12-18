import React, { useEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  BadgeCheck,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Download,
  ExternalLink,
  MapPin,
  Printer,
  Ticket,
} from 'lucide-react';
import { usePingvite } from '../context/PingviteContext';
import { Underlined } from '../components/BrushStroke';
import { buildGoogleCalendarUrl, formatEventDate, formatMoney } from '../lib/format';
import { trackFeature } from '../lib/track';

export const MyTicketsPage: React.FC = () => {
  const { bookings } = usePingvite();
  const location = useLocation();
  const newBookingCode = (location.state as { newBookingCode?: string } | null)?.newBookingCode;

  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
  const now = Date.now();

  const { upcoming, past } = useMemo(() => {
    const up: typeof bookings = [];
    const pa: typeof bookings = [];
    for (const b of bookings) {
      const endMs = new Date(b.event.endTime).getTime();
      if (endMs >= now) {
        up.push(b);
      } else {
        pa.push(b);
      }
    }
    return { upcoming: up, past: pa };
  }, [bookings, now]);

  const activeList = tab === 'upcoming' ? upcoming : past;

  // What is being printed: one booking, or one pass in it. Everything else is hidden on paper.
  const [printing, setPrinting] = useState<{ bookingId: string; ticketId?: string } | null>(null);
  useEffect(() => {
    const done = () => setPrinting(null);
    window.addEventListener('afterprint', done);
    return () => window.removeEventListener('afterprint', done);
  }, []);
  const printOnly = (bookingId: string, ticketId?: string) => {
    // Hide the others before the print dialog takes its snapshot.
    trackFeature('ticket_print', ticketId ? 'one pass' : 'booking');
    flushSync(() => setPrinting({ bookingId, ticketId }));
    window.print();
  };

  const downloadIcs = (bookingId: string) => {
    trackFeature('calendar_add', 'ics');
    const booking = bookings.find((b) => b.id === bookingId);
    if (!booking) return;
    const fmt = (iso: string) =>
      new Date(iso).toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Pingvite//pingvite.in//EN',
      'BEGIN:VEVENT',
      `UID:${booking.bookingCode}@pingvite.in`,
      `DTSTAMP:${fmt(new Date().toISOString())}`,
      `DTSTART:${fmt(booking.event.startTime)}`,
      `DTEND:${fmt(booking.event.endTime)}`,
      `SUMMARY:${booking.event.title}`,
      `LOCATION:${booking.event.venue}, ${booking.event.city}`,
      `DESCRIPTION:Booking Code: ${booking.bookingCode}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${booking.bookingCode}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-cream py-10 text-black">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="no-print flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#7cb518]/15 px-3 py-1 text-xs font-extrabold text-olive">
              <Ticket className="h-3.5 w-3.5" />
              Digital Passes
            </span>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-black sm:text-4xl">
              My <Underlined>Tickets</Underlined>
            </h1>
            <p className="mt-2.5 text-sm text-black/65">
              Present the scannable QR code at the venue entrance for instant check-in.
            </p>
          </div>

          <div className="inline-flex rounded-full border border-black/10 bg-white p-1 shadow-sm">
            <button
              type="button"
              onClick={() => setTab('upcoming')}
              className={`rounded-full px-4 py-2 text-xs font-extrabold transition ${
                tab === 'upcoming' ? 'bg-[#fb6107] text-snow' : 'text-black/70 hover:text-black'
              }`}
            >
              Upcoming ({upcoming.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('past')}
              className={`rounded-full px-4 py-2 text-xs font-extrabold transition ${
                tab === 'past' ? 'bg-black text-white' : 'text-black/70 hover:text-black'
              }`}
            >
              Past ({past.length})
            </button>
          </div>
        </div>

        {/* Newly Booked Confirmation */}
        {newBookingCode && (
          <div className="no-print mt-6 flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-[#7cb518]/40 bg-[#7cb518]/15 p-4">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="h-6 w-6 shrink-0 text-olive" />
              <div>
                <div className="text-sm font-extrabold text-black">
                  Booking Confirmed! Code: {newBookingCode}
                </div>
                <div className="text-xs text-black/75">
                  Your instant QR pass is ready below. Save to your calendar or print anytime.
                </div>
              </div>
            </div>
            <span className="rounded-full bg-[#7cb518] px-3 py-1 text-xs font-extrabold text-ink">
              Confirmed
            </span>
          </div>
        )}

        {/* Ticket List */}
        {activeList.length === 0 ? (
          <div className="mt-8 rounded-[24px] border border-black/10 bg-white p-12 text-center shadow-editorial">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f3de2c]/40 text-[#fb6107]">
              <Ticket className="h-7 w-7" />
            </div>
            <h2 className="mt-4 text-xl font-extrabold text-black">
              No {tab} tickets yet
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-black/65">
              Explore concerts, supper clubs, summits, and workshops happening across Bengaluru,
              Mumbai, Delhi, Dubai, and Doha.
            </p>
            <Link
              to="/"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#fb6107] px-6 py-3 text-sm font-extrabold text-snow hover:bg-[#e15403]"
            >
              Discover Events
            </Link>
          </div>
        ) : (
          <div className="mt-8 space-y-8">
            {activeList.map((booking) => {
              const dt = formatEventDate(booking.event.startTime, booking.event.country);

              return (
                <div
                  key={booking.id}
                  className={`print-ticket overflow-hidden rounded-[24px] border border-black/10 bg-white shadow-editorial ${
                    printing && printing.bookingId !== booking.id ? 'print-hide' : ''
                  }`}
                >
                  {/* Top Event Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-black/8 bg-gradient-to-r from-warm via-white to-limewash px-6 py-4">
                    <div className="flex items-center gap-3">
                      <span className="rounded-full bg-[#f3de2c] px-3 py-1 text-xs font-extrabold text-ink">
                        {booking.bookingCode}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#7cb518]/15 px-2.5 py-1 text-xs font-bold text-olive">
                        <BadgeCheck className="h-3.5 w-3.5 text-[#7cb518]" />
                        {booking.status.toUpperCase()}
                      </span>
                    </div>

                    <div className="no-print flex flex-wrap items-center gap-2">
                      <a
                        href={buildGoogleCalendarUrl(booking.event)}
                        onClick={() => trackFeature('calendar_add', 'google')}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full border border-black/12 bg-white px-3.5 py-1.5 text-xs font-bold text-black hover:border-[#fb6107] hover:text-[#fb6107]"
                      >
                        <CalendarPlus className="h-3.5 w-3.5" />
                        Google Calendar
                      </a>
                      <button
                        type="button"
                        onClick={() => downloadIcs(booking.id)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-black/12 bg-white px-3.5 py-1.5 text-xs font-bold text-black hover:border-olive"
                      >
                        <Download className="h-3.5 w-3.5" />
                        .ICS
                      </button>
                      <button
                        type="button"
                        onClick={() => printOnly(booking.id)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-black px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#fb6107]"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        {booking.tickets.length > 1
                          ? `Print all ${booking.tickets.length} passes`
                          : 'Print / Save PDF'}
                      </button>
                    </div>
                  </div>

                  {/* Individual Digital Passes */}
                  <div className="divide-y divide-dashed divide-black/15">
                    {booking.tickets.map((ticket, idx) => (
                      <div
                        key={ticket.id}
                        className={`print-pass grid grid-cols-1 gap-6 p-6 md:grid-cols-12 md:items-center ${
                          printing?.ticketId && printing.ticketId !== ticket.id ? 'print-hide' : ''
                        }`}
                      >
                        {/* Pass Info */}
                        <div className="md:col-span-8 space-y-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-[#fb6107]/10 px-2.5 py-0.5 text-[11px] font-extrabold text-[#fb6107]">
                              Pass {idx + 1} of {booking.tickets.length} · {ticket.tierName}
                            </span>
                            {booking.tickets.length > 1 && (
                              <button
                                type="button"
                                onClick={() => printOnly(booking.id, ticket.id)}
                                aria-label={`Print pass ${idx + 1} only`}
                                className="no-print ml-auto inline-flex items-center gap-1 rounded-full border border-black/12 px-2.5 py-0.5 text-[11px] font-bold text-black/70 hover:border-[#fb6107] hover:text-[#fb6107]"
                              >
                                <Printer className="h-3 w-3" /> Print this pass
                              </button>
                            )}
                            {ticket.checkedIn && (
                              <span className="rounded-full bg-black/10 px-2.5 py-0.5 text-[11px] font-bold text-black/70">
                                Checked In
                              </span>
                            )}
                          </div>

                          <Link
                            to={`/events/${booking.event.slug}`}
                            className="group inline-flex items-center gap-2 text-xl font-extrabold text-black hover:text-[#fb6107]"
                          >
                            {booking.event.title}
                            <ExternalLink className="no-print h-4 w-4 opacity-40 group-hover:opacity-100" />
                          </Link>

                          <div className="grid grid-cols-1 gap-2.5 text-sm sm:grid-cols-2">
                            <div className="flex items-center gap-2 text-black/75">
                              <Calendar className="h-4 w-4 shrink-0 text-[#fb6107]" />
                              <span className="font-semibold">
                                {dt.fullDate} · {dt.timeStr} {dt.zoneLabel}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 text-black/75">
                              <MapPin className="h-4 w-4 shrink-0 text-olive" />
                              <span className="truncate font-semibold print:whitespace-normal">
                                {booking.event.venue}, {booking.event.city}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-6 pt-1 text-xs">
                            <div>
                              <span className="block font-bold uppercase tracking-wider text-black/45">
                                Attendee
                              </span>
                              <span className="text-sm font-extrabold text-black">
                                {ticket.attendeeName}
                              </span>
                            </div>
                            <div>
                              <span className="block font-bold uppercase tracking-wider text-black/45">
                                Paid
                              </span>
                              <span className="text-sm font-extrabold text-black">
                                {formatMoney(ticket.price, ticket.currency)}
                              </span>
                            </div>
                            <div>
                              <span className="block font-bold uppercase tracking-wider text-black/45">
                                Booking ID
                              </span>
                              <span className="font-mono text-sm font-bold text-black">
                                {booking.bookingCode}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* QR Code Panel */}
                        <div className="flex flex-col items-center justify-center rounded-2xl border border-black/10 bg-canvas p-4 md:col-span-4">
                          <div className="rounded-xl bg-white p-3 shadow-sm">
                            <QRCodeSVG
                              value={ticket.qrCodeValue}
                              size={132}
                              level="M"
                              fgColor="#000000"
                              bgColor="#FFFFFF"
                            />
                          </div>
                          <span className="mt-2 font-mono text-[10px] font-bold tracking-wider text-black/60">
                            {ticket.qrCodeValue.slice(0, 24)}
                          </span>
                          <span className="mt-0.5 text-[11px] font-extrabold text-olive">
                            Scan at Entry Gate
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
