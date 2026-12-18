import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Info, Megaphone, TriangleAlert, X } from 'lucide-react';
import { closeDialogThen, usePresence } from '../lib/motion';
import { trackFeature } from '../lib/track';

export interface PublicAnnouncement {
  id: string;
  kind: 'text' | 'image';
  title: string;
  message: string;
  imageUrl: string | null;
  imageAlt: string;
  linkUrl: string | null;
  linkLabel: string;
  tone: 'info' | 'promo' | 'warning';
}

const DISMISSED_KEY = 'pingvite_dismissed_announcements_v1';
const SEEN_KEY = 'pingvite_seen_announcements';

/** Announcements this browser has closed, so they never show again. */
const dismissed = {
  read(): string[] {
    try {
      const v = JSON.parse(localStorage.getItem(DISMISSED_KEY) ?? '[]');
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  },
  add(id: string) {
    try {
      localStorage.setItem(DISMISSED_KEY, JSON.stringify([id, ...dismissed.read()].slice(0, 200)));
    } catch {
      // Without storage it can come back on the next visit; nothing worse.
    }
  },
};

/** Counts a view once per visit, for the admin's numbers. */
function markSeen(id: string) {
  try {
    const seen = new Set(JSON.parse(sessionStorage.getItem(SEEN_KEY) ?? '[]') as string[]);
    if (seen.has(id)) return;
    seen.add(id);
    sessionStorage.setItem(SEEN_KEY, JSON.stringify([...seen]));
  } catch {
    // Count it anyway.
  }
  trackFeature('announcement_view', id);
}

const isInternal = (url: string) => url.startsWith('/');

export const TONES = {
  info: { wrap: 'bg-ink text-snow', icon: Info, accent: 'text-[#f3de2c]' },
  promo: { wrap: 'bg-[#fb6107] text-snow', icon: Megaphone, accent: 'text-snow' },
  warning: { wrap: 'bg-[#f3de2c] text-ink', icon: TriangleAlert, accent: 'text-ink' },
} as const;

/** Shows the team's announcements: text as a banner, an image as a pop-up. */
export const Announcements: React.FC = () => {
  const { data } = useQuery({
    queryKey: ['announcements'],
    queryFn: async () => {
      const res = await fetch('/api/site/announcements');
      if (!res.ok) return [];
      return ((await res.json()) as { announcements: PublicAnnouncement[] }).announcements;
    },
    staleTime: 5 * 60_000,
  });
  const [closed, setClosed] = useState<string[]>(() => dismissed.read());
  const list = (data ?? []).filter((a) => !closed.includes(a.id));
  const banner = list.find((a) => a.kind === 'text');
  const popup = list.find((a) => a.kind === 'image');

  const close = (a: PublicAnnouncement, how: 'dismiss' | 'click') => {
    dismissed.add(a.id);
    setClosed((c) => [...c, a.id]);
    trackFeature(how === 'click' ? 'announcement_click' : 'announcement_dismiss', a.id);
  };

  return (
    <>
      {banner && <Banner key={banner.id} a={banner} onClose={close} />}
      {popup && <Popup key={popup.id} a={popup} onClose={close} />}
    </>
  );
};

type CloseFn = (a: PublicAnnouncement, how: 'dismiss' | 'click') => void;

const Banner: React.FC<{ a: PublicAnnouncement; onClose: CloseFn }> = ({ a, onClose }) => {
  const [open, setOpen] = useState(true);
  const presence = usePresence(open);
  const tone = TONES[a.tone] ?? TONES.info;
  useEffect(() => markSeen(a.id), [a.id]);

  const finish = (how: 'dismiss' | 'click') => {
    setOpen(false);
    // Let it slide away before it leaves the list.
    setTimeout(() => onClose(a, how), 160);
  };
  if (!presence.mounted) return null;

  const link =
    a.linkUrl &&
    (isInternal(a.linkUrl) ? (
      <Link
        to={a.linkUrl}
        onClick={() => finish('click')}
        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 text-xs font-extrabold underline-offset-2 hover:bg-white/25"
      >
        {a.linkLabel} <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    ) : (
      <a
        href={a.linkUrl}
        target="_blank"
        rel="noreferrer"
        onClick={() => finish('click')}
        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 text-xs font-extrabold hover:bg-white/25"
      >
        {a.linkLabel} <ArrowRight className="h-3.5 w-3.5" />
      </a>
    ));

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[76px] z-40 flex justify-center px-3">
      <div
        role="region"
        aria-label="Announcement"
        data-state={presence.state}
        className={`motion-drop pointer-events-auto flex w-full max-w-3xl items-start gap-3 rounded-2xl px-4 py-3 shadow-2xl sm:items-center ${tone.wrap}`}
      >
        <tone.icon
          className={`mt-0.5 h-5 w-5 shrink-0 sm:mt-0 ${tone.accent}`}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1 text-sm leading-snug">
          {a.title && <span className="font-extrabold">{a.title} </span>}
          <span className="opacity-90">{a.message}</span>
        </div>
        {link}
        <button
          type="button"
          onClick={() => finish('dismiss')}
          aria-label="Close announcement"
          className="-mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition hover:bg-black/15"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

const Popup: React.FC<{ a: PublicAnnouncement; onClose: CloseFn }> = ({ a, onClose }) => {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    markSeen(a.id);
  }, [a.id]);

  const finish = (how: 'dismiss' | 'click') => closeDialogThen(ref.current, () => onClose(a, how));

  return (
    <dialog
      ref={ref}
      aria-labelledby={a.title ? `ann-${a.id}` : undefined}
      aria-label={a.title ? undefined : 'Announcement'}
      onCancel={(e) => {
        e.preventDefault();
        finish('dismiss');
      }}
      onClick={(e) => e.target === ref.current && finish('dismiss')}
      className="motion-dialog m-auto w-[min(92vw,560px)] overflow-hidden rounded-[24px] bg-white p-0 text-black shadow-2xl backdrop:bg-ink/60 backdrop:backdrop-blur-sm"
    >
      <div className="relative">
        <img
          src={a.imageUrl ?? ''}
          alt={a.imageAlt}
          className="max-h-[70vh] w-full bg-black/5 object-contain"
        />
        <button
          type="button"
          onClick={() => finish('dismiss')}
          aria-label="Close announcement"
          className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-ink/70 text-snow backdrop-blur transition hover:bg-ink"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      {(a.title || a.message || a.linkUrl) && (
        <div className="p-5">
          {a.title && (
            <h2 id={`ann-${a.id}`} className="text-lg font-extrabold">
              {a.title}
            </h2>
          )}
          {a.message && <p className="mt-1 text-sm text-black/70">{a.message}</p>}
          {a.linkUrl &&
            (isInternal(a.linkUrl) ? (
              <Link
                to={a.linkUrl}
                onClick={() => finish('click')}
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#fb6107] px-5 py-2.5 text-sm font-extrabold text-snow hover:bg-[#e15403]"
              >
                {a.linkLabel} <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <a
                href={a.linkUrl}
                target="_blank"
                rel="noreferrer"
                onClick={() => finish('click')}
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#fb6107] px-5 py-2.5 text-sm font-extrabold text-snow hover:bg-[#e15403]"
              >
                {a.linkLabel} <ArrowRight className="h-4 w-4" />
              </a>
            ))}
        </div>
      )}
    </dialog>
  );
};
