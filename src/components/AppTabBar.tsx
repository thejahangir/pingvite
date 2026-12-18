import React, { useRef } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronRight,
  Compass,
  Heart,
  Home,
  PartyPopper,
  Plus,
  Ticket,
  UserRound,
  X,
} from 'lucide-react';
import { usePingvite } from '../context/PingviteContext';
import { savedEvents } from '../lib/localList';
import { UserAvatar } from './UserAvatar';

/**
 * Phones and tablets get an app-style tab bar. Like an app, it steps aside on
 * screens that are a task of their own (an event, a form, an invitation),
 * which have their own bottom bars or a way back.
 */
const HIDDEN_ON = [
  /^\/events\//,
  /^\/host/,
  /^\/invite\//,
  /^\/celebrate\//,
  /^\/ping\//,
  /^\/profile/,
  /^\/invitations/,
];
export const showsTabBar = (pathname: string) => !HIDDEN_ON.some((re) => re.test(pathname));

/** Keeps the end of a page clear of the tab bar. */
export const TabBarSpacer: React.FC = () => (
  <div className="h-[calc(4.5rem+env(safe-area-inset-bottom))] lg:hidden" aria-hidden="true" />
);

const ME_PATHS = ['/me', '/dashboard', '/my-tickets'];

const CREATE_OPTIONS = [
  {
    to: '/host?type=personal',
    Icon: PartyPopper,
    tone: '#fb6107',
    title: 'Send an invite',
    text: 'Birthdays, anniversaries, get-togethers',
  },
  {
    to: '/host',
    Icon: Ticket,
    tone: '#5c8001',
    title: 'Host an event',
    text: 'Gigs, workshops, meetups, with tickets',
  },
];

export const AppTabBar: React.FC = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user } = usePingvite();
  const savedCount = savedEvents.use().length;
  const sheetRef = useRef<HTMLDialogElement>(null);
  const closeSheet = () => sheetRef.current?.close();

  if (!showsTabBar(pathname)) return null;

  const tab = (active: boolean) =>
    `flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-bold transition-colors ${
      active ? 'text-[#e15403] dark:text-[#ff8a4c]' : 'text-black/55'
    }`;
  // A soft pill behind the active tab's icon.
  const pill = (active: boolean) =>
    `relative flex h-7 w-14 items-center justify-center rounded-full transition-colors ${
      active ? 'bg-[#fb6107]/[0.12]' : ''
    }`;

  return (
    <>
      <nav
        aria-label="Main"
        className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-black/10 bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
      >
        <div className="mx-auto grid h-16 max-w-xl grid-cols-5 select-none">
          <NavLink to="/" end className={({ isActive }) => tab(isActive)}>
            {({ isActive }) => (
              <>
                <span className={pill(isActive)}>
                  <Home className="h-[22px] w-[22px]" aria-hidden="true" />
                </span>
                Home
              </>
            )}
          </NavLink>
          <NavLink to="/explore" className={({ isActive }) => tab(isActive)}>
            {({ isActive }) => (
              <>
                <span className={pill(isActive)}>
                  <Compass className="h-[22px] w-[22px]" aria-hidden="true" />
                </span>
                Explore
              </>
            )}
          </NavLink>

          {/* Create: raised above the bar */}
          <div className="flex flex-col items-center justify-end pb-1.5">
            <button
              type="button"
              onClick={() => sheetRef.current?.showModal()}
              aria-haspopup="dialog"
              aria-label="Create an invite or an event"
              className="-mt-6 mb-0.5 flex h-[52px] w-[52px] items-center justify-center rounded-full bg-[#fb6107] text-snow shadow-lg shadow-[#fb6107]/35 ring-4 ring-white transition active:scale-95 motion-reduce:transition-none"
            >
              <Plus className="h-6 w-6" strokeWidth={2.75} aria-hidden="true" />
            </button>
            <span className="text-[10.5px] font-bold text-black/55" aria-hidden="true">
              Create
            </span>
          </div>

          <NavLink to="/saved" className={({ isActive }) => tab(isActive)}>
            {({ isActive }) => (
              <>
                <span className={pill(isActive)}>
                  <Heart className="h-[22px] w-[22px]" aria-hidden="true" />
                  {savedCount > 0 && (
                    <span className="absolute right-2.5 top-[-3px] min-w-[18px] rounded-full bg-[#fb6107] px-1 text-center text-[10px] font-extrabold leading-[18px] text-snow ring-2 ring-white">
                      {savedCount > 99 ? '99+' : savedCount}
                    </span>
                  )}
                </span>
                Saved
              </>
            )}
          </NavLink>
          <NavLink
            to="/me"
            className={() => tab(ME_PATHS.some((p) => pathname.startsWith(p)))}
            aria-label={user ? `Me: ${user.name}` : 'Me: sign in and settings'}
          >
            <span className={pill(ME_PATHS.some((p) => pathname.startsWith(p)))}>
              {user ? (
                <UserAvatar
                  name={user.name}
                  photo={user.avatarUrl}
                  className="h-6 w-6 text-[11px]"
                />
              ) : (
                <UserRound className="h-[22px] w-[22px]" aria-hidden="true" />
              )}
            </span>
            Me
          </NavLink>
        </div>
      </nav>

      {/* What would you like to create? */}
      <dialog
        ref={sheetRef}
        aria-labelledby="create-sheet-title"
        onClick={(e) => e.target === e.currentTarget && closeSheet()}
        className="fixed inset-x-0 bottom-0 top-auto m-0 w-full max-w-none rounded-t-[28px] bg-white p-0 text-black backdrop:bg-ink/40 motion-dialog motion-dialog-sheet lg:hidden"
      >
        <div className="px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-3">
          <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-black/15" aria-hidden="true" />
          <div className="flex items-center justify-between">
            <h2 id="create-sheet-title" className="text-xl font-extrabold tracking-tight">
              What are you planning?
            </h2>
            <button
              type="button"
              onClick={closeSheet}
              aria-label="Close"
              className="rounded-full p-2 text-black/60 hover:bg-black/5 hover:text-black"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="mt-4 space-y-3">
            {CREATE_OPTIONS.map(({ to, Icon, tone, title, text }) => (
              <button
                key={to}
                type="button"
                onClick={() => {
                  closeSheet();
                  navigate(to);
                }}
                className="flex w-full items-center gap-4 rounded-[20px] border border-black/10 p-4 text-left transition active:scale-[0.99] motion-reduce:transition-none"
              >
                <span
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl dark:brightness-[1.6]"
                  style={{ backgroundColor: `${tone}1f`, color: tone }}
                >
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-extrabold">{title}</span>
                  <span className="block text-sm text-black/60">{text}</span>
                </span>
                <ChevronRight className="h-5 w-5 shrink-0 text-black/35" aria-hidden="true" />
              </button>
            ))}
          </div>
          <p className="mt-4 text-center text-xs text-black/50">
            Free to start. Takes a couple of minutes.
          </p>
        </div>
      </dialog>
    </>
  );
};
