import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, Star } from 'lucide-react';
import type { EventDTO } from '../types/pingvite';
import { formatEventDate, formatMoney, getAvailability, getLowestPrice } from '../lib/format';
import { FROM_LIST } from '../lib/navigation';
import { CategoryIcon } from './CategoryIcon';
import { PingButton } from './PingButton';
import { SaveButton } from './SaveButton';

interface EventCardProps {
  event: EventDTO;
}

const FeaturedLabel: React.FC = () => (
  <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-extrabold text-black shadow-sm">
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

export const EventCard: React.FC<EventCardProps> = ({ event }) => {
  const [imgError, setImgError] = useState(false);
  const { monthShort, dayNum, weekdayShort, timeStr, zoneLabel } = formatEventDate(
    event.startTime,
    event.country
  );
  const { price, currency } = getLowestPrice(event);
  const soldOut = getAvailability(event) === 'sold-out';
  const badge = getStatusBadge(event);

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-[22px] border border-black/10 bg-white shadow-editorial transition duration-200 hover:-translate-y-1 hover:shadow-editorial-hover motion-reduce:hover:translate-y-0">
      <Link to={`/events/${event.slug}`} state={FROM_LIST} className="flex h-full flex-col">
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
          <div className="pointer-events-none absolute inset-x-0 bottom-0 translate-y-2 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-3 pr-24 opacity-0 transition duration-200 group-hover:translate-y-0 group-hover:opacity-100">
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
      <div className="absolute right-3 top-[130px] flex gap-1.5">
        <SaveButton event={event} />
        {!soldOut && <PingButton event={event} />}
      </div>
    </article>
  );
};
