import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BadgeCheck, Calendar, Globe, MapPin, Star } from 'lucide-react';
import { motion } from 'framer-motion';
import type { EventDTO } from '../types/pingvite';
import { formatEventDate, formatMoney, getAvailability, getLowestPrice } from '../lib/format';
import { CategoryIcon } from './CategoryIcon';

interface EventCardProps {
  event: EventDTO;
  variant?: 'grid' | 'horizontal';
}

const FeaturedLabel: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span
    className={`inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-extrabold text-black shadow-sm ${className}`}
  >
    <Star className="h-3 w-3 fill-[#fb6107] text-[#fb6107]" aria-hidden="true" />
    Featured
  </span>
);

function getStatusBadge(event: EventDTO): { label: string; className: string } | null {
  const availability = getAvailability(event);
  if (availability === 'sold-out') return { label: 'Sold out', className: 'bg-black text-white' };
  if (availability === 'selling-fast') {
    return { label: 'Selling fast', className: 'bg-[#f3de2c] text-black' };
  }
  if (getLowestPrice(event).price === 0) {
    return { label: 'Free', className: 'bg-[#7cb518] text-black' };
  }
  return null;
}

export const EventCard: React.FC<EventCardProps> = ({ event, variant = 'grid' }) => {
  const [imgError, setImgError] = useState(false);
  const { monthShort, dayNum, weekdayShort, timeStr, zoneLabel } = formatEventDate(
    event.startTime,
    event.country
  );
  const { price, currency } = getLowestPrice(event);
  const soldOut = getAvailability(event) === 'sold-out';
  const badge = getStatusBadge(event);

  if (variant === 'horizontal') {
    return (
      <motion.article
        whileHover={{ y: -4 }}
        transition={{ duration: 0.2 }}
        className="group relative flex w-[320px] sm:w-[370px] shrink-0 flex-col overflow-hidden rounded-[24px] border border-black/10 bg-white shadow-editorial transition-shadow hover:shadow-editorial-hover"
      >
        <Link to={`/events/${event.slug}`} className="flex h-full flex-col">
          <div className="relative h-48 w-full overflow-hidden bg-[#F9F8F6]">
            {!imgError ? (
              <img
                src={event.coverImage}
                alt={event.title}
                onError={() => setImgError(true)}
                className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                loading="lazy"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#fb6107]/20 via-[#fbb02d]/20 to-[#f3de2c]/30">
                <CategoryIcon name={event.category.icon} className="h-10 w-10 text-[#fb6107]" />
              </div>
            )}

            {/* Date Floating Badge */}
            <div className="absolute left-3.5 top-3.5 flex flex-col items-center overflow-hidden rounded-xl bg-white text-center shadow-sm">
              <span className="w-full bg-[#7cb518] px-3 py-0.5 text-[10px] font-extrabold tracking-wider text-black">
                {monthShort}
              </span>
              <span className="px-3 py-1 text-base font-extrabold leading-tight text-black">
                {dayNum}
              </span>
            </div>

            {event.isFeatured && <FeaturedLabel className="absolute bottom-3.5 left-3.5" />}

            {/* Status / City Pill */}
            <div className="absolute right-3.5 top-3.5 flex items-center gap-1.5">
              {badge && (
                <span
                  className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold shadow-sm ${badge.className}`}
                >
                  {badge.label}
                </span>
              )}
              <span className="rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-black shadow-sm backdrop-blur-sm">
                {event.isOnline ? 'Online' : event.city}
              </span>
            </div>
          </div>

          <div className="flex flex-1 flex-col justify-between p-5">
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F9F8F6] px-2.5 py-1 text-[11px] font-bold text-[#5c8001]">
                  <CategoryIcon name={event.category.icon} className="h-3 w-3" />
                  {event.category.name}
                </span>
                {event.organizer.isVerified && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#5c8001]">
                    <BadgeCheck className="h-3.5 w-3.5 text-[#7cb518]" />
                    Verified
                  </span>
                )}
              </div>

              <h3 className="line-clamp-2 text-lg font-extrabold leading-snug text-black transition group-hover:text-[#fb6107]">
                {event.title}
              </h3>

              <div className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-black/65">
                {event.isOnline ? (
                  <Globe className="h-3.5 w-3.5 shrink-0 text-[#5c8001]" />
                ) : (
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#fb6107]" />
                )}
                <span className="truncate">{event.venue}</span>
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-xs font-medium text-black/65">
                <Calendar className="h-3.5 w-3.5 shrink-0 text-black/50" />
                <span>
                  {weekdayShort}, {monthShort} {dayNum} · {timeStr} {zoneLabel}
                </span>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-black/8 pt-3.5">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-black/45">
                  {soldOut ? 'Was from' : 'Starting from'}
                </div>
                <div className="text-base font-extrabold text-black">
                  {formatMoney(price, currency)}
                </div>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-4 py-2 text-xs font-bold transition ${
                  soldOut
                    ? 'bg-black/8 text-black/70'
                    : 'bg-[#fb6107] text-white group-hover:bg-[#e15403]'
                }`}
              >
                {soldOut ? 'View Details' : 'Book Now'}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </div>
        </Link>
      </motion.article>
    );
  }

  return (
    <motion.article
      whileHover={{ y: -4 }}
      transition={{ duration: 0.2 }}
      className="group flex flex-col overflow-hidden rounded-[22px] border border-black/10 bg-white shadow-editorial transition-shadow hover:shadow-editorial-hover"
    >
      <Link to={`/events/${event.slug}`} className="flex h-full flex-col">
        <div className="relative h-44 w-full overflow-hidden bg-[#F9F8F6]">
          {!imgError ? (
            <img
              src={event.coverImage}
              alt={event.title}
              onError={() => setImgError(true)}
              className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
              loading="lazy"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#fb6107]/20 via-[#fbb02d]/20 to-[#f3de2c]/30">
              <CategoryIcon name={event.category.icon} className="h-9 w-9 text-[#fb6107]" />
            </div>
          )}

          {/* Category Badge */}
          <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-[#5c8001] shadow-sm backdrop-blur-sm">
              <CategoryIcon name={event.category.icon} className="h-3 w-3" />
              {event.category.name}
            </span>
            {event.isFeatured && <FeaturedLabel />}
          </div>

          {badge && (
            <span
              className={`absolute right-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-extrabold shadow-sm ${badge.className}`}
            >
              {badge.label}
            </span>
          )}

          {/* Hover Preview Overlay */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 translate-y-2 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-3 opacity-0 transition duration-200 group-hover:translate-y-0 group-hover:opacity-100">
            <p className="line-clamp-1 text-xs font-medium text-white">
              {event.highlights[0] || event.description}
            </p>
          </div>
        </div>

        <div className="flex flex-1 flex-col justify-between p-4">
          <div>
            <div className="flex items-center justify-between gap-2 whitespace-nowrap text-xs font-bold text-[#fb6107]">
              <span>
                {weekdayShort}, {monthShort} {dayNum} · {timeStr} {zoneLabel}
              </span>
              <span className="text-black/60">{event.isOnline ? 'Online' : event.city}</span>
            </div>

            <h3 className="mt-1.5 line-clamp-2 text-base font-extrabold leading-snug text-black transition group-hover:text-[#fb6107]">
              {event.title}
            </h3>

            <p className="mt-1.5 line-clamp-1 text-xs font-medium text-black/60">{event.venue}</p>
          </div>

          <div className="mt-4 flex items-center justify-between gap-3 border-t border-black/8 pt-3">
            <span
              className={`shrink-0 text-sm font-extrabold ${soldOut ? 'text-black/45 line-through' : 'text-black'}`}
            >
              {formatMoney(price, currency)}
            </span>
            <span
              title={event.organizer.name}
              className="inline-flex min-w-0 items-center gap-1 text-xs font-bold text-[#5c8001]"
            >
              {event.organizer.isVerified && (
                <BadgeCheck
                  className="h-3.5 w-3.5 shrink-0 text-[#7cb518]"
                  aria-label="Verified host"
                />
              )}
              <span className="truncate">{event.organizer.name}</span>
            </span>
          </div>
        </div>
      </Link>
    </motion.article>
  );
};
