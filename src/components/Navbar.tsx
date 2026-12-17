import React, { useCallback, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  MapPin,
  Menu,
  Search,
  Sparkles,
  Ticket,
  User,
  X,
} from 'lucide-react';
import { CityMenu } from './CityMenu';
import { PingviteLogo } from './PingviteLogo';
import { usePingvite } from '../context/PingviteContext';

export const Navbar: React.FC = () => {
  const { events, selectedCity, setSelectedCity, searchQuery, setSearchQuery, user, setUser, bookings } =
    usePingvite();
  const [cityOpen, setCityOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [draftName, setDraftName] = useState(user.name);
  const [draftEmail, setDraftEmail] = useState(user.email);

  const location = useLocation();
  const navigate = useNavigate();

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (location.pathname !== '/' && location.pathname !== '/explore') {
      navigate('/explore');
    } else {
      document.getElementById('upcoming-events')?.scrollIntoView();
    }
  };

  const handleCitySelect = (cityName: string) => {
    setSelectedCity(cityName);
    setCityOpen(false);
    // An event page has no city filter, so show the chosen city's events.
    if (location.pathname.startsWith('/events/')) navigate('/explore');
  };

  const closeCityMenu = useCallback(() => setCityOpen(false), []);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setUser({
      ...user,
      name: draftName.trim() || 'Aarav Mehta',
      email: draftEmail.trim() || 'aarav@pingvite.in',
    });
    setProfileOpen(false);
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `px-3 py-2 rounded-full text-sm font-semibold transition-colors ${
      isActive
        ? 'bg-[#fb6107]/10 text-[#fb6107]'
        : 'text-black/80 hover:text-black hover:bg-black/5'
    }`;

  return (
    <>
      <header className="no-print sticky top-0 z-40 border-b border-black/10 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          {/* Left: Logo + City Selector */}
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-5">
            <Link to="/" className="shrink-0 focus:outline-none">
              <PingviteLogo size="md" />
            </Link>

            {/* City selector: opens CityMenu */}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                setCityOpen((prev) => !prev);
              }}
              aria-label={`Change city, currently ${selectedCity}`}
              aria-haspopup="dialog"
              aria-expanded={cityOpen}
              className={`flex min-w-0 items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-semibold text-black transition hover:border-[#fb6107]/50 hover:bg-white sm:px-3.5 ${
                cityOpen ? 'border-[#fb6107] bg-white' : 'border-black/10 bg-[#F9F8F6]'
              }`}
            >
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#fb6107]" aria-hidden="true" />
              <span className="max-w-[60px] truncate sm:max-w-[130px]">{selectedCity}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 text-black/60 transition-transform ${cityOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>

          {/* Center: Quick Search */}
          <form
            onSubmit={handleSearchSubmit}
            className="hidden flex-1 max-w-md lg:flex items-center rounded-full border border-black/10 bg-[#F9F8F6] px-3.5 py-2 transition focus-within:border-[#fb6107] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#fb6107]/15"
          >
            <Search className="mr-2.5 h-4 w-4 shrink-0 text-black/50" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search events, artists, venues..."
              aria-label="Search events, artists, venues"
              className="w-full bg-transparent text-sm text-black placeholder:text-black/45 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="ml-1 rounded-full p-0.5 text-black/50 hover:bg-black/5 hover:text-black"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </form>

          {/* Right: Nav Links & Auth/Profile */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <nav className="hidden items-center gap-1 whitespace-nowrap min-[1180px]:flex">
              <NavLink to="/explore" className={navLinkClass}>
                Explore
              </NavLink>
              <NavLink to="/host" className={navLinkClass}>
                Host an Event
              </NavLink>
              <NavLink to="/invitations" className={navLinkClass}>
                Invitations
              </NavLink>
              <NavLink to="/my-tickets" className={navLinkClass}>
                <span className="inline-flex items-center gap-1.5">
                  <Ticket className="h-3.5 w-3.5" />
                  My Ticket
                  {bookings.length > 0 && (
                    <span className="rounded-full bg-[#f3de2c] px-1.5 py-0.5 text-[10px] font-extrabold text-black">
                      {bookings.length}
                    </span>
                  )}
                </span>
              </NavLink>
            </nav>

            <button
              type="button"
              onClick={() => {
                setDraftName(user.name);
                setDraftEmail(user.email);
                setProfileOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white px-3 py-1.5 text-sm font-semibold text-black shadow-sm transition hover:border-[#fb6107] hover:bg-[#F9F8F6]"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#fb6107] text-xs font-bold text-white">
                {user.name.charAt(0).toUpperCase()}
              </span>
              <span className="hidden sm:inline max-w-[100px] truncate">
                {user.name.split(' ')[0]}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-black/10 bg-white text-black min-[1180px]:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="border-t border-black/10 bg-white px-4 py-4 sm:px-6 lg:px-8 min-[1180px]:hidden">
            <form
              onSubmit={(e) => {
                handleSearchSubmit(e);
                setMobileOpen(false);
              }}
              className="mb-3 flex items-center rounded-full border border-black/10 bg-[#F9F8F6] px-3.5 py-2.5 lg:hidden"
            >
              <Search className="mr-2 h-4 w-4 text-black/50" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search events, artists, venues..."
                className="w-full bg-transparent text-sm text-black placeholder:text-black/45 focus:outline-none"
              />
            </form>

            <div className="flex flex-col gap-1">
              <Link
                to="/explore"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3 py-2.5 text-sm font-semibold text-black hover:bg-[#F9F8F6]"
              >
                Explore Events
              </Link>
              <Link
                to="/host"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3 py-2.5 text-sm font-semibold text-black hover:bg-[#F9F8F6]"
              >
                Host an Event
              </Link>
              <Link
                to="/invitations"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3 py-2.5 text-sm font-semibold text-black hover:bg-[#F9F8F6]"
              >
                Invitation Builder
              </Link>
              <Link
                to="/my-tickets"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3 py-2.5 text-sm font-semibold text-black hover:bg-[#F9F8F6]"
              >
                My Ticket ({bookings.length})
              </Link>
            </div>
          </div>
        )}
      </header>

      {cityOpen && (
        <CityMenu
          events={events}
          selected={selectedCity}
          onSelect={handleCitySelect}
          onClose={closeCityMenu}
        />
      )}

      {/* Profile / Quick Account Modal */}
      {profileOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-[24px] border border-black/10 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#fb6107]/10 text-[#fb6107]">
                  <User className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-black">Your Pingvite Pass</h3>
                  <p className="text-xs text-black/60">Used for instant tickets & host tools</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setProfileOpen(false)}
                className="rounded-full p-1.5 text-black/60 hover:bg-black/5 hover:text-black"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-black/70">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  className="w-full rounded-xl border border-black/15 px-3.5 py-2.5 text-sm text-black focus:border-[#fb6107] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-black/70">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={draftEmail}
                  onChange={(e) => setDraftEmail(e.target.value)}
                  className="w-full rounded-xl border border-black/15 px-3.5 py-2.5 text-sm text-black focus:border-[#fb6107] focus:outline-none"
                />
              </div>
              <div className="rounded-2xl bg-[#F9F8F6] p-3 text-xs text-black/75 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#7cb518] shrink-0" />
                <span>Verified Instant Booking & Organizer Studio enabled for this profile.</span>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setProfileOpen(false)}
                  className="rounded-full px-4 py-2 text-sm font-semibold text-black/70 hover:bg-black/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-[#fb6107] px-5 py-2 text-sm font-bold text-white transition hover:bg-[#e15403]"
                >
                  Save Profile
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
