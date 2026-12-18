import React, { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ChevronRight,
  CircleHelp,
  FileText,
  Heart,
  Info,
  LayoutDashboard,
  LogIn,
  LogOut,
  Mail,
  MessageCircleQuestion,
  PartyPopper,
  Receipt,
  ShieldCheck,
  Ticket,
  UserRoundPen,
  Undo2,
} from 'lucide-react';
import { usePingvite } from '../context/PingviteContext';
import { savedEvents } from '../lib/localList';
import { PingviteLogo } from '../components/PingviteLogo';
import { ThemeSwitch } from '../components/ThemeToggle';
import { UserAvatar } from '../components/UserAvatar';
import { Sk } from '../components/Skeleton';

type Item = {
  to: string;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
  tone?: string;
  note?: string;
};

/** A group of rows, like an app's settings list. */
const Group: React.FC<{ title?: string; items: Item[] }> = ({ title, items }) => (
  <section>
    {title && (
      <h2 className="mb-2 px-1 text-xs font-extrabold uppercase tracking-wider text-black/45">
        {title}
      </h2>
    )}
    <ul className="divide-y divide-black/[0.06] overflow-hidden rounded-[20px] border border-black/[0.08] bg-white">
      {items.map(({ to, label, Icon, tone = '#55838f', note }) => (
        <li key={to}>
          <Link
            to={to}
            className="flex items-center gap-3 px-4 py-3.5 transition active:bg-black/[0.03]"
          >
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl dark:brightness-[1.6]"
              style={{ backgroundColor: `${tone}1a`, color: tone }}
            >
              <Icon className="h-[18px] w-[18px]" />
            </span>
            <span className="flex-1 text-[15px] font-bold text-black">{label}</span>
            {note && <span className="text-xs font-bold text-black/45">{note}</span>}
            <ChevronRight className="h-4 w-4 shrink-0 text-black/30" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  </section>
);

/** The "Me" tab: your account, your stuff, settings and help, in one list. */
export const MePage: React.FC = () => {
  const { user, authStatus, signOut } = usePingvite();
  const navigate = useNavigate();
  const saved = savedEvents.use().length;

  useEffect(() => {
    document.title = 'Me · Pingvite';
  }, []);

  return (
    <div className="min-h-screen bg-cream">
      <div className="mx-auto max-w-xl space-y-6 px-4 pb-8 pt-5 sm:px-6">
        {/* Who you are */}
        {authStatus === 'loading' ? (
          <div className="flex items-center gap-4 rounded-[24px] bg-white p-5">
            <Sk className="h-16 w-16 rounded-full" />
            <div className="flex-1 space-y-2">
              <Sk className="h-5 w-40 rounded-full" />
              <Sk className="h-3.5 w-52 rounded-full" />
            </div>
          </div>
        ) : user ? (
          <Link
            to="/profile"
            className="relative flex items-center gap-4 overflow-hidden rounded-[24px] bg-white p-5 shadow-sm ring-1 ring-black/[0.06]"
          >
            <span
              className="absolute inset-0 bg-[radial-gradient(70%_120%_at_100%_0%,rgba(251,97,7,0.14),transparent_70%)]"
              aria-hidden="true"
            />
            <UserAvatar
              name={user.name}
              photo={user.avatarUrl}
              className="relative h-16 w-16 text-2xl"
            />
            <span className="relative min-w-0 flex-1">
              <span className="block truncate text-xl font-extrabold tracking-tight text-black">
                {user.name}
              </span>
              <span className="block truncate text-sm text-black/55">{user.email}</span>
              <span className="mt-1.5 inline-flex items-center gap-1 text-xs font-extrabold text-[#e15403]">
                <UserRoundPen className="h-3.5 w-3.5" /> Edit profile
              </span>
            </span>
            <ChevronRight className="relative h-5 w-5 text-black/30" aria-hidden="true" />
          </Link>
        ) : (
          <div className="relative overflow-hidden rounded-[24px] bg-[#1c1410] p-6 text-snow">
            <span
              className="absolute inset-0 bg-[radial-gradient(60%_100%_at_100%_0%,rgba(251,97,7,0.45),transparent_70%)]"
              aria-hidden="true"
            />
            <div className="relative">
              <PingviteLogo onDark />
              <h1 className="mt-4 text-2xl font-extrabold leading-tight tracking-tight">
                Your plans, all in one place
              </h1>
              <p className="mt-1.5 text-sm text-snow/70">
                Sign in to book tickets, keep them on every device and send invites.
              </p>
              <div className="mt-5 flex gap-2.5">
                <Link
                  to="/login?next=%2Fme"
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#fb6107] px-5 py-3 text-sm font-extrabold text-snow"
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" /> Sign in
                </Link>
                <Link
                  to="/login?mode=register&next=%2Fme"
                  className="inline-flex flex-1 items-center justify-center rounded-full border-2 border-snow/40 px-5 py-2.5 text-sm font-extrabold text-snow"
                >
                  Create account
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* Quick tiles */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { to: '/my-tickets', label: 'Tickets', Icon: Ticket, tone: '#fb6107' },
            {
              to: '/saved',
              label: saved ? `Saved · ${saved}` : 'Saved',
              Icon: Heart,
              tone: '#e0475b',
            },
            { to: '/dashboard', label: 'Dashboard', Icon: LayoutDashboard, tone: '#5c8001' },
          ].map(({ to, label, Icon, tone }) => (
            <Link
              key={to}
              to={to}
              className="flex flex-col items-start gap-3 rounded-[20px] bg-white p-3.5 shadow-sm ring-1 ring-black/[0.06] transition active:scale-[0.98] motion-reduce:transition-none"
            >
              <span
                className="flex h-10 w-10 items-center justify-center rounded-2xl dark:brightness-[1.6]"
                style={{ backgroundColor: `${tone}1f`, color: tone }}
              >
                <Icon className="h-5 w-5" />
              </span>
              <span className="text-sm font-extrabold text-black">{label}</span>
            </Link>
          ))}
        </div>

        <Group
          title="Create"
          items={[
            {
              to: '/host?type=personal',
              label: 'Send an invite',
              Icon: PartyPopper,
              tone: '#fb6107',
            },
            { to: '/host', label: 'Host an event', Icon: Ticket, tone: '#5c8001' },
          ]}
        />

        <section>
          <h2 className="mb-2 px-1 text-xs font-extrabold uppercase tracking-wider text-black/45">
            Appearance
          </h2>
          <div className="rounded-[20px] border border-black/[0.08] bg-white p-2">
            <ThemeSwitch />
          </div>
        </section>

        <Group
          title="Help"
          items={[
            { to: '/help', label: 'Help centre', Icon: CircleHelp, tone: '#2f7d8c' },
            { to: '/faqs', label: 'FAQs', Icon: MessageCircleQuestion, tone: '#7c5cc4' },
            { to: '/contact', label: 'Contact us', Icon: Mail, tone: '#3f6e8c' },
            { to: '/about', label: 'About Pingvite', Icon: Info, tone: '#d98a00' },
          ]}
        />

        <Group
          title="Policies"
          items={[
            { to: '/privacy', label: 'Privacy', Icon: ShieldCheck },
            { to: '/terms', label: 'Terms', Icon: FileText },
            { to: '/cancellation', label: 'Cancellations', Icon: Undo2 },
            { to: '/refund', label: 'Refunds', Icon: Receipt },
          ]}
        />

        {user && (
          <button
            type="button"
            onClick={async () => {
              await signOut();
              navigate('/');
            }}
            className="flex w-full items-center justify-center gap-2 rounded-[20px] border border-danger/25 bg-white py-3.5 text-[15px] font-extrabold text-danger transition active:bg-danger/5"
          >
            <LogOut className="h-[18px] w-[18px]" aria-hidden="true" /> Sign out
          </button>
        )}

        <p className="pt-2 text-center text-xs text-black/40">
          Pingvite · Events and invitations for India and the Middle East
        </p>
      </div>
    </div>
  );
};
