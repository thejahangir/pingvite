import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar, CheckCircle2, MapPin, Sparkles, Ticket, Users } from 'lucide-react';
import type { EventDTO } from '../types/pingvite';
import { formatMoney, getAvailability, getLowestPrice, getRemaining } from '../lib/format';
import { FROM_INVITE } from '../lib/navigation';

/** Black or white, whichever reads better on the colour. */
export function getTextOn(hex: string): '#000000' | '#FFFFFF' {
  const value = parseInt(hex.replace('#', ''), 16);
  if (Number.isNaN(value)) return '#000000';
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#000000' : '#FFFFFF';
}

/** "From ₹499 · 32 spots left", or why it can't be booked. */
export function describeSeats(event: EventDTO): { canBook: boolean; price: string; spots: string } {
  if (getAvailability(event) === 'sold-out') {
    return { canBook: false, price: 'Sold out', spots: 'No spots left' };
  }
  const { price, currency } = getLowestPrice(event);
  const left = event.ticketTiers.reduce((sum, t) => sum + getRemaining(t), 0);
  return {
    canBook: new Date(event.endTime).getTime() > Date.now(),
    price: price === 0 ? 'Free' : `From ${formatMoney(price, currency)}`,
    spots: left <= 50 ? `Only ${left} ${left === 1 ? 'spot' : 'spots'} left` : `${left} spots left`,
  };
}

interface InvitationCardProps {
  templateName: string;
  italicTitle?: boolean;
  title: string;
  message: string;
  dateText: string;
  venueText: string;
  accentColor: string;
  rsvpEnabled: boolean;
  rsvpSent: boolean;
  rsvpCount?: number;
  onRsvp: () => void;
  /** The event this invitation sells seats for. */
  event?: EventDTO;
}

export const InvitationCard = React.forwardRef<HTMLDivElement, InvitationCardProps>(
  (
    {
      templateName,
      italicTitle,
      title,
      message,
      dateText,
      venueText,
      accentColor,
      rsvpEnabled,
      rsvpSent,
      rsvpCount,
      onRsvp,
      event,
    },
    ref
  ) => {
    const textOn = getTextOn(accentColor);
    const seats = event ? describeSeats(event) : null;
    const going =
      rsvpCount === undefined
        ? rsvpSent
          ? "You're on the list"
          : 'Guests confirm in one tap'
        : `${rsvpCount} ${rsvpCount === 1 ? 'guest' : 'guests'} going${rsvpSent ? ', including you' : ''}`;

    const infoTile = (icon: React.ReactNode, label: string, value: string) => (
      <div className="flex items-start gap-3">
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
          style={{ backgroundColor: accentColor, color: textOn }}
        >
          {icon}
        </div>
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-black/50">
            {label}
          </div>
          <div className="mt-0.5 text-sm font-extrabold text-black">{value}</div>
        </div>
      </div>
    );

    return (
      <div
        ref={ref}
        className="relative overflow-hidden rounded-[28px] border-2 bg-white p-7 shadow-editorial-hover transition-all sm:p-10"
        style={{ borderColor: accentColor }}
      >
        <div className="absolute inset-x-0 top-0 h-3" style={{ backgroundColor: accentColor }} />
        <div
          className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full opacity-15"
          style={{ backgroundColor: accentColor }}
        />

        <div className="relative z-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wider"
              style={{ backgroundColor: accentColor, color: textOn }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {templateName} · You&apos;re Invited
            </span>
            <span className="text-xs font-bold text-black/50">pingvite.in</span>
          </div>

          <h2
            className={`mt-6 text-3xl font-extrabold tracking-tight text-black sm:text-4xl ${
              italicTitle ? 'font-bold italic' : ''
            }`}
          >
            {title || 'Your Event Title'}
          </h2>

          <p className="mt-4 max-w-xl whitespace-pre-line text-base leading-relaxed text-black/80">
            {message || 'Add your personal invitation message here.'}
          </p>

          <div className="mt-8 grid grid-cols-1 gap-4 rounded-[20px] bg-[#F9F8F6] p-5 sm:grid-cols-2">
            {infoTile(<Calendar className="h-5 w-5" />, 'When', dateText || 'Date & Time')}
            {infoTile(<MapPin className="h-5 w-5" />, 'Where', venueText || 'Venue Location')}
          </div>

          {(seats || rsvpEnabled) && (
            <div className="mt-7 border-t border-black/10 pt-6">
              {seats && (
                <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <span className="text-lg font-extrabold text-black">{seats.price}</span>
                  <span className="text-xs font-bold text-[#5c8001]">{seats.spots}</span>
                </div>
              )}
              <div className="flex flex-wrap items-center gap-3">
                {event && seats?.canBook && (
                  <Link
                    to={`/events/${event.slug}`}
                    state={FROM_INVITE}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#fb6107] px-7 py-3.5 text-sm font-extrabold text-white shadow-md transition hover:bg-[#e15403] sm:flex-none"
                  >
                    <Ticket className="h-4 w-4" />
                    Book my seat
                  </Link>
                )}
                {rsvpEnabled && (
                  <button
                    type="button"
                    onClick={onRsvp}
                    disabled={rsvpSent}
                    aria-pressed={rsvpSent}
                    className={`inline-flex flex-1 items-center justify-center gap-2 rounded-full px-7 py-3.5 text-sm font-extrabold transition sm:flex-none ${
                      seats?.canBook
                        ? 'border-2 bg-white text-black hover:bg-[#F9F8F6]'
                        : 'shadow-md hover:opacity-90'
                    } disabled:cursor-default`}
                    style={
                      seats?.canBook
                        ? { borderColor: accentColor }
                        : { backgroundColor: accentColor, color: textOn }
                    }
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {rsvpSent
                      ? "You're in"
                      : seats?.canBook
                        ? "I'll be there"
                        : 'RSVP · Count Me In'}
                  </button>
                )}
              </div>
              {rsvpEnabled && (
                <div className="mt-3 flex items-center gap-2 text-xs font-bold text-black/65">
                  <Users className="h-4 w-4 text-[#7cb518]" />
                  <span>{going}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }
);
InvitationCard.displayName = 'InvitationCard';
