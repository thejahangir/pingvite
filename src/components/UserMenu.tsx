import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, LayoutDashboard, LogOut, Ticket, UserRound } from 'lucide-react';
import { ThemeSwitch } from './ThemeToggle';
import { UserAvatar } from './UserAvatar';
import { savedEvents } from '../lib/localList';
import { usePingvite, useUser } from '../context/PingviteContext';
import { usePresence } from '../lib/motion';

const itemClass =
  'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-black transition hover:bg-cream focus-visible:bg-cream focus-visible:outline-none';

const Count: React.FC<{ n: number; tone?: 'yellow' | 'plain' }> = ({ n, tone = 'plain' }) =>
  n > 0 ? (
    <span
      className={`ml-auto min-w-[22px] rounded-full px-1.5 py-0.5 text-center text-[11px] font-extrabold ${
        tone === 'yellow' ? 'bg-[#f3de2c] text-ink' : 'bg-black/[0.07] text-black/70'
      }`}
    >
      {n}
    </span>
  ) : null;

/** The avatar button in the header, with the person's pages, saved events and theme. */
export const UserMenu: React.FC = () => {
  const { bookings, signOut } = usePingvite();
  const user = useUser();
  const navigate = useNavigate();
  const savedCount = savedEvents.use().length;
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const close = () => setOpen(false);
  const panel = usePresence(open);

  // Close on picking an item, a click outside, or Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="user-menu"
        aria-label={`Account menu for ${user.name}`}
        className={`flex h-10 w-10 items-center justify-center rounded-full ring-offset-2 ring-offset-white transition hover:ring-2 hover:ring-[#fb6107]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fb6107] ${
          open ? 'ring-2 ring-[#fb6107]' : ''
        }`}
      >
        <UserAvatar name={user.name} photo={user.avatarUrl} className="h-10 w-10 text-base" />
      </button>

      {panel.mounted && (
        <div
          id="user-menu"
          data-state={panel.state}
          className="motion-pop absolute right-0 origin-top-right top-full z-50 mt-2 w-[min(18rem,calc(100vw-2rem))] rounded-[20px] border border-black/10 bg-white p-2 shadow-editorial-hover"
        >
          <div className="flex items-center gap-3 px-3 pb-3 pt-2">
            <UserAvatar name={user.name} photo={user.avatarUrl} className="h-11 w-11 text-base" />
            <div className="min-w-0">
              <div className="truncate text-sm font-extrabold text-black">{user.name}</div>
              <div className="truncate text-xs text-black/55">{user.email}</div>
            </div>
          </div>

          <nav aria-label="Your account" className="border-t border-black/10 pt-1.5">
            <Link to="/dashboard" onClick={close} className={itemClass}>
              <LayoutDashboard className="h-4 w-4 text-black/55" aria-hidden="true" />
              My Dashboard
            </Link>
            <Link to="/profile" onClick={close} className={itemClass}>
              <UserRound className="h-4 w-4 text-black/55" aria-hidden="true" />
              My Profile
            </Link>
            <Link to="/my-tickets" onClick={close} className={itemClass}>
              <Ticket className="h-4 w-4 text-black/55" aria-hidden="true" />
              My Tickets
              <Count n={bookings.length} tone="yellow" />
            </Link>
            <Link to="/saved" onClick={close} className={itemClass}>
              <Heart
                className={`h-4 w-4 ${savedCount ? 'fill-[#fb6107] text-[#fb6107]' : 'text-black/55'}`}
                aria-hidden="true"
              />
              Saved Events
              <Count n={savedCount} />
            </Link>
          </nav>

          <div className="mt-1.5 border-t border-black/10 px-1 pb-1 pt-3">
            <div className="mb-2 px-2 text-xs font-bold text-black/55">Theme</div>
            <ThemeSwitch />
          </div>

          <div className="mt-1.5 border-t border-black/10 pt-1.5">
            <button
              type="button"
              onClick={async () => {
                close();
                await signOut();
                navigate('/');
              }}
              className={itemClass}
            >
              <LogOut className="h-4 w-4 text-black/55" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
