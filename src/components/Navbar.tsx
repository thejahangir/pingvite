import React, { useCallback, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, MapPin, Menu, X } from 'lucide-react';
import { CityMenu } from './CityMenu';
import { SearchBox } from './SearchBox';
import { UserMenu } from './UserMenu';
import { PingviteLogo } from './PingviteLogo';
import { usePingvite } from '../context/PingviteContext';
import { usePresence } from '../lib/motion';

export const Navbar: React.FC = () => {
  const { events, selectedCity, setSelectedCity } = usePingvite();
  const [cityOpen, setCityOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const city = usePresence(cityOpen);
  const drawer = usePresence(mobileOpen);

  const location = useLocation();
  const navigate = useNavigate();

  const handleCitySelect = (cityName: string) => {
    setSelectedCity(cityName);
    setCityOpen(false);
    // An event page has no city filter, so show the chosen city's events.
    if (location.pathname.startsWith('/events/')) navigate('/explore');
  };

  const closeCityMenu = useCallback(() => setCityOpen(false), []);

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
                cityOpen ? 'border-[#fb6107] bg-white' : 'border-black/10 bg-cream'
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
          <div className="hidden max-w-md flex-1 lg:block">
            <SearchBox
              className="rounded-full border border-black/10 bg-cream px-3.5 py-2 transition focus-within:border-[#fb6107] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#fb6107]/15"
              inputClassName="text-sm placeholder:text-black/45"
            />
          </div>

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
            </nav>

            <UserMenu />

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileOpen}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-black/10 bg-white text-black min-[1180px]:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {drawer.mounted && (
          <div data-state={drawer.state} className="motion-collapse">
            <div className="border-t border-black/10 bg-white px-4 py-4 sm:px-6 lg:px-8 min-[1180px]:hidden">
              <div className="mb-3 lg:hidden">
                <SearchBox
                  className="rounded-full border border-black/10 bg-cream px-3.5 py-2.5"
                  inputClassName="text-base placeholder:text-black/45"
                  onDone={() => setMobileOpen(false)}
                />
              </div>

              <div className="flex flex-col gap-1">
                <Link
                  to="/explore"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3 py-2.5 text-sm font-semibold text-black hover:bg-cream"
                >
                  Explore Events
                </Link>
                <Link
                  to="/host"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3 py-2.5 text-sm font-semibold text-black hover:bg-cream"
                >
                  Host an Event
                </Link>
                <Link
                  to="/invitations"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3 py-2.5 text-sm font-semibold text-black hover:bg-cream"
                >
                  Invitation Builder
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      {city.mounted && (
        <CityMenu
          state={city.state}
          events={events}
          selected={selectedCity}
          onSelect={handleCitySelect}
          onClose={closeCityMenu}
        />
      )}
    </>
  );
};
