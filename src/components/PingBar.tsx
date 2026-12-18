import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Send, X } from 'lucide-react';
import { usePing } from '../context/PingContext';
import { usePingvite } from '../context/PingviteContext';
import { describeEvent } from '../lib/format';
import { createPing, readName, rememberName } from '../lib/pings';
import { MAX_PING_EVENTS, type EventDTO } from '../types/pingvite';
import { PingLink } from './PingLink';
import { closeDialogThen } from '../lib/motion';
import { trackFeature } from '../lib/track';

const ShareDialog: React.FC<{ events: EventDTO[]; onClose: () => void }> = ({
  events,
  onClose,
}) => {
  const { togglePick, setPicks } = usePing();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(readName);
  const [slug, setSlug] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  // Once shared, the shortlist is done; the next one starts empty.
  const close = () =>
    closeDialogThen(dialogRef.current, () => {
      if (slug) setPicks([]);
      onClose();
    });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsSaving(true);
    try {
      setSlug(await createPing({ hostName: name, eventSlugs: events.map((ev) => ev.slug) }));
      trackFeature('ping_share');
      rememberName(name.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="ping-heading"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => e.target === e.currentTarget && close()}
      className="motion-dialog m-auto w-[calc(100%-2rem)] max-w-md rounded-[24px] bg-white p-0 text-black shadow-2xl backdrop:bg-ink/50"
    >
      <div className="p-6">
        <div className="flex items-start justify-between gap-4">
          <h2 id="ping-heading" className="text-xl font-extrabold tracking-tight">
            {slug ? 'Your link is ready' : 'Ping your friends'}
          </h2>
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="-mr-2 -mt-1.5 grid h-10 w-10 shrink-0 place-items-center rounded-full text-black/70 hover:bg-black/5 hover:text-black"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {slug ? (
          <div className="mt-2">
            <p className="mb-4 text-sm leading-relaxed text-black/75">
              Send it to your group. Friends tap the events they&apos;re in for, and you&apos;ll all
              see the votes.
            </p>
            <PingLink slug={slug} />
            <Link
              to={`/ping/${slug}`}
              onClick={close}
              className="mt-2 inline-block text-sm font-bold text-rust hover:underline"
            >
              Open the shortlist and vote yourself
            </Link>
          </div>
        ) : (
          <form onSubmit={submit}>
            <p className="mt-1 text-sm leading-relaxed text-black/75">
              Get one link. Friends vote on these events without logging in.
            </p>
            <ul className="mt-4 divide-y divide-black/10 border-y border-black/10">
              {events.map((event) => (
                <li key={event.id} className="flex items-center gap-3 py-2.5">
                  <img
                    src={event.coverImage.replace(/([?&]w=)\d+/, '$1200')}
                    alt=""
                    className="h-12 w-12 shrink-0 rounded-lg object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-extrabold">{event.title}</p>
                    <p className="truncate text-xs text-black/70">{describeEvent(event).when}</p>
                  </div>
                  {events.length > 1 && (
                    <button
                      type="button"
                      onClick={() => togglePick(event.slug)}
                      aria-label={`Remove ${event.title}`}
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-black/60 hover:bg-black/5 hover:text-black"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <label className="mt-4 block text-sm font-bold">
              Your name
              <input
                required
                maxLength={40}
                autoComplete="given-name"
                aria-describedby="ping-name-hint"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-black/15 px-3.5 py-3 text-base font-medium focus:border-[#fb6107] focus:outline-none"
              />
            </label>
            <p id="ping-name-hint" className="mt-1.5 text-xs font-medium text-black/70">
              Friends will see who the link is from.
            </p>
            {error && (
              <p role="alert" className="mt-3 text-sm font-bold text-danger">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={isSaving}
              className="mt-5 w-full rounded-full bg-[#fb6107] px-6 py-3.5 text-sm font-extrabold text-snow transition-colors hover:bg-[#e15403] disabled:opacity-60"
            >
              {isSaving ? 'Creating your link…' : 'Create link'}
            </button>
          </form>
        )}
      </div>
    </dialog>
  );
};

/** Follows the visitor down the event lists once something is picked. */
export const PingBar: React.FC = () => {
  const { events } = usePingvite();
  const { picks, setPicks, isFull, isSharing, setIsSharing } = usePing();
  const { pathname } = useLocation();

  const picked = picks
    .map((slug) => events.find((e) => e.slug === slug))
    .filter((e): e is EventDTO => Boolean(e));
  if (picked.length === 0 || (pathname !== '/' && pathname !== '/explore')) return null;

  return (
    <>
      {/* Keeps the end of the page clear of the bar. */}
      <div className="h-20 bg-cream" aria-hidden="true" />
      <div
        data-state="open"
        className="motion-sheet no-print pointer-events-none fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 px-4 pb-3 lg:bottom-0 lg:pb-4"
      >
        <div className="pointer-events-auto mx-auto flex max-w-xl items-center gap-2 rounded-full bg-black py-2 pl-3 pr-2 text-white shadow-2xl sm:gap-3">
          <div className="hidden shrink-0 -space-x-3 sm:flex">
            {picked.map((event) => (
              <img
                key={event.id}
                src={event.coverImage.replace(/([?&]w=)\d+/, '$1200')}
                alt=""
                className="h-10 w-10 rounded-full border-2 border-black object-cover"
              />
            ))}
          </div>
          <p className="min-w-0 flex-1 pl-2 text-sm font-bold leading-tight sm:pl-0" role="status">
            {picked.length} {picked.length === 1 ? 'event' : 'events'}
            <span className="block text-xs font-medium text-white/75">
              {isFull ? 'Shortlist full' : `Add up to ${MAX_PING_EVENTS}`}
            </span>
          </p>
          <button
            type="button"
            onClick={() => setPicks([])}
            className="rounded-full px-3 py-2.5 text-sm font-bold text-white/85 hover:text-white"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => setIsSharing(true)}
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#fb6107] px-5 py-2.5 text-sm font-extrabold transition-colors hover:bg-[#e15403]"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            Ask friends
          </button>
        </div>
      </div>
      {isSharing && <ShareDialog events={picked} onClose={() => setIsSharing(false)} />}
    </>
  );
};
