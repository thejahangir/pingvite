import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Calendar, ChevronLeft, ChevronRight, MapPin, Ticket, X } from 'lucide-react';
import type { EventDTO } from '../types/pingvite';
import { describeEvent } from '../lib/format';
import { FROM_LIST, KEEP_SCROLL } from '../lib/navigation';
import { useSessionState } from '../lib/useSessionState';
import { PingButton } from './PingButton';
import { SaveButton } from './SaveButton';

const STORY_MS = 6000;
/** A press longer than this pauses the story instead of skipping it. */
const HOLD_MS = 220;
const SWIPE_PX = 50;

interface StoryState {
  story?: number;
}

/** Round previews of the featured events, for phones. Tapping one opens the stories. */
export const StoryBubbles: React.FC<{ events: EventDTO[] }> = ({ events }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [seen, setSeen] = useSessionState<string[]>('pingvite_stories_seen_v1', []);
  const openIndex = (location.state as StoryState | null)?.story;

  const here = location.pathname + location.search;
  const open = (index: number) => {
    // A history entry of its own, so Back closes the viewer.
    navigate(here, { state: { ...KEEP_SCROLL, story: index } });
  };
  // Remembers the story on screen, so coming back from an event reopens it.
  const showing = useCallback(
    (index: number) => navigate(here, { replace: true, state: { ...KEEP_SCROLL, story: index } }),
    [navigate, here]
  );

  const markSeen = useCallback(
    (slug: string) => setSeen((prev) => (prev.includes(slug) ? prev : [...prev, slug])),
    [setSeen]
  );

  if (events.length === 0) return null;

  return (
    <>
      <ul
        aria-label="Featured event stories"
        className="-mx-4 mt-5 flex gap-3.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:hidden"
      >
        {events.map((event, i) => {
          const isSeen = seen.includes(event.slug);
          return (
            <li key={event.id} className="shrink-0">
              <button
                type="button"
                onClick={() => open(i)}
                className="flex w-[76px] flex-col items-center gap-1.5 text-center"
              >
                <span
                  className={`rounded-full p-[3px] ${
                    isSeen ? 'bg-black/15' : 'bg-[conic-gradient(#fb6107,#fbb02d,#7cb518,#fb6107)]'
                  }`}
                >
                  <span className="block rounded-full bg-white p-[2px]">
                    <img
                      src={event.coverImage}
                      alt=""
                      loading="lazy"
                      className="h-[62px] w-[62px] rounded-full object-cover"
                    />
                  </span>
                </span>
                <span className="line-clamp-2 text-[11px] font-bold leading-tight text-black">
                  {event.title}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {openIndex !== undefined && events.length > 0 && (
        <StoryViewer
          events={events}
          startIndex={Math.min(Math.max(0, openIndex), events.length - 1)}
          onSeen={markSeen}
          onShow={showing}
          onClose={() => navigate(-1)}
        />
      )}
    </>
  );
};

interface StoryViewerProps {
  events: EventDTO[];
  startIndex: number;
  onSeen: (slug: string) => void;
  onShow: (index: number) => void;
  onClose: () => void;
}

/** Full-screen featured events, one at a time, like stories. */
const StoryViewer: React.FC<StoryViewerProps> = ({
  events,
  startIndex,
  onSeen,
  onShow,
  onClose,
}) => {
  const [index, setIndex] = useState(startIndex);
  const [held, setHeld] = useState(false);
  const [dragY, setDragY] = useState(0);
  const press = useRef<{ x: number; y: number; time: number } | null>(null);
  const holdTimer = useRef<number | undefined>(undefined);
  const closeRef = useRef<HTMLButtonElement>(null);
  const reduceMotion = useRef(
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ).current;

  const event = events[index];
  const { when, where, price } = describeEvent(event);

  const next = useCallback(() => {
    if (index >= events.length - 1) onClose();
    else setIndex(index + 1);
  }, [index, events.length, onClose]);
  const previous = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);

  useEffect(() => onSeen(event.slug), [event.slug, onSeen]);
  useEffect(() => {
    if (index !== startIndex) onShow(index);
    // Only when the visitor moves to another story.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  // Load the next photo early so the swap is instant.
  useEffect(() => {
    const upcoming = events[index + 1];
    if (upcoming) new Image().src = upcoming.coverImage;
  }, [events, index]);

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
      previousFocus?.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') previous();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, previous, onClose]);

  // Pause while the page is hidden, such as when switching apps.
  const [hidden, setHidden] = useState(document.hidden);
  useEffect(() => {
    const onVisibility = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);
  const paused = held || hidden || dragY > 0;

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    press.current = { x: e.clientX, y: e.clientY, time: Date.now() };
    holdTimer.current = window.setTimeout(() => setHeld(true), HOLD_MS);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!press.current) return;
    setDragY(Math.max(0, e.clientY - press.current.y));
  };
  const endPress = (e: React.PointerEvent) => {
    window.clearTimeout(holdTimer.current);
    const start = press.current;
    press.current = null;
    const wasHeld = held;
    setHeld(false);
    setDragY(0);
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (dy > SWIPE_PX * 2 && Math.abs(dy) > Math.abs(dx)) return onClose();
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy)) {
      return dx < 0 ? next() : previous();
    }
    if (wasHeld || Date.now() - start.time > HOLD_MS) return;
    if (e.clientX < window.innerWidth / 3) previous();
    else next();
  };
  const cancelPress = () => {
    window.clearTimeout(holdTimer.current);
    press.current = null;
    setHeld(false);
    setDragY(0);
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Featured events"
      data-state="open"
      className="motion-modal fixed inset-0 z-[100] bg-ink text-snow"
    >
      <div
        className="absolute inset-0 select-none overflow-hidden transition-transform duration-150"
        style={{
          transform: dragY
            ? `translateY(${dragY}px) scale(${1 - Math.min(dragY, 300) / 1500})`
            : undefined,
          touchAction: 'none',
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endPress}
        onPointerCancel={cancelPress}
        onContextMenu={(e) => e.preventDefault()}
      >
        <img
          key={event.id}
          src={event.coverImage}
          alt=""
          draggable={false}
          style={{ animationPlayState: paused ? 'paused' : 'running' }}
          className="absolute inset-0 h-full w-full object-cover motion-safe:animate-[story-zoom_6s_linear_forwards]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-ink/60 via-transparent to-ink/90" />
      </div>

      {/* Progress, one bar per story */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex gap-1 px-3 pt-[max(12px,env(safe-area-inset-top))]">
        {events.map((e, i) => (
          <span key={e.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-snow/35">
            {i < index && <span className="block h-full w-full bg-snow" />}
            {i === index &&
              (reduceMotion ? (
                <span className="block h-full w-full bg-snow" />
              ) : (
                <span
                  key={event.id}
                  className="hero-progress block h-full w-full origin-left bg-snow"
                  style={{
                    animationDuration: `${STORY_MS}ms`,
                    animationPlayState: paused ? 'paused' : 'running',
                  }}
                  onAnimationEnd={next}
                />
              ))}
          </span>
        ))}
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between gap-3 px-4 pt-[max(28px,calc(env(safe-area-inset-top)+16px))]">
        <span className="rounded-full bg-white/95 px-3 py-1 text-xs font-extrabold text-olive">
          {event.category.name}
        </span>
        <span className="sr-only" aria-live="polite">
          Story {index + 1} of {events.length}: {event.title}
        </span>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close stories"
          className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full bg-ink/35 backdrop-blur-sm"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* For screen readers and keyboards; touch uses the sides of the photo. */}
      <button
        type="button"
        onClick={previous}
        disabled={index === 0}
        aria-label="Previous story"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-1/2 focus:rounded-full focus:bg-ink/50 focus:p-2"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <button
        type="button"
        onClick={next}
        aria-label="Next story"
        className="sr-only focus:not-sr-only focus:absolute focus:right-3 focus:top-1/2 focus:rounded-full focus:bg-ink/50 focus:p-2"
      >
        <ChevronRight className="h-5 w-5" />
      </button>

      <div
        className={`pointer-events-none absolute inset-x-0 bottom-0 px-5 pb-[max(20px,env(safe-area-inset-bottom))] transition-opacity ${
          dragY ? 'opacity-0' : ''
        }`}
      >
        <h2 className="text-[28px] font-extrabold leading-tight tracking-tight">{event.title}</h2>
        <p className="mt-2 line-clamp-2 text-sm text-snow/85">{event.description}</p>
        <div className="mt-3 flex flex-col gap-1.5 text-sm font-semibold">
          <span className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
            {when}
          </span>
          <span className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="line-clamp-1">{where}</span>
          </span>
        </div>
        <div className="pointer-events-auto mt-5 flex items-center gap-3">
          <Link
            to={`/events/${event.slug}`}
            state={FROM_LIST}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#fb6107] px-5 py-3.5 text-sm font-extrabold text-snow hover:bg-[#e15403]"
          >
            <Ticket className="h-4 w-4" aria-hidden="true" />
            Book · {price}
          </Link>
          <SaveButton event={event} className="min-h-[48px] min-w-[48px]" />
          <PingButton event={event} className="min-h-[48px] px-4" />
        </div>
      </div>
    </div>,
    document.body
  );
};
