import React, { useCallback, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Camera, ChevronDown, MapPin, Menu, Sparkles, Trash2, X } from 'lucide-react';
import { CityMenu } from './CityMenu';
import { SearchBox } from './SearchBox';
import { UserMenu } from './UserMenu';
import { UserAvatar, photoToDataUrl } from './UserAvatar';
import { PingviteLogo } from './PingviteLogo';
import { usePingvite } from '../context/PingviteContext';
import { usePresence } from '../lib/motion';

export const Navbar: React.FC = () => {
  const { events, selectedCity, setSelectedCity, user, setUser } = usePingvite();
  const [cityOpen, setCityOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [draftName, setDraftName] = useState(user.name);
  const [draftEmail, setDraftEmail] = useState(user.email);
  const [draftPhoto, setDraftPhoto] = useState(user.avatarUrl ?? null);
  const [photoError, setPhotoError] = useState('');
  const photoInput = useRef<HTMLInputElement>(null);

  const city = usePresence(cityOpen);
  const drawer = usePresence(mobileOpen);
  const profile = usePresence(profileOpen);

  const location = useLocation();
  const navigate = useNavigate();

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
      name: draftName.trim() || user.name,
      email: draftEmail.trim() || user.email,
      avatarUrl: draftPhoto,
    });
    setProfileOpen(false);
  };

  const openProfile = () => {
    setDraftName(user.name);
    setDraftEmail(user.email);
    setDraftPhoto(user.avatarUrl ?? null);
    setPhotoError('');
    setMobileOpen(false);
    setProfileOpen(true);
  };

  const pickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setPhotoError('Please choose a photo (JPG, PNG or WebP).');
      return;
    }
    try {
      setDraftPhoto(await photoToDataUrl(file));
      setPhotoError('');
    } catch {
      setPhotoError('That photo could not be opened. Try another one.');
    }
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

            <UserMenu onEditProfile={openProfile} />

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

      {/* Profile / Quick Account Modal */}
      {profile.mounted && (
        <div
          data-state={profile.state}
          className="motion-fade fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-sm"
          onKeyDown={(e) => e.key === 'Escape' && setProfileOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-title"
            data-state={profile.state}
            className="motion-modal w-full max-w-md rounded-[24px] border border-black/10 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 id="profile-title" className="text-lg font-bold text-black">
                  My Profile
                </h3>
                <p className="text-xs text-black/60">Used for instant tickets & host tools</p>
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
              <div className="flex items-center gap-4">
                <UserAvatar
                  name={draftName || user.name}
                  photo={draftPhoto}
                  className="h-20 w-20 text-3xl ring-4 ring-[#fb6107]/15"
                />
                <div className="flex flex-col items-start gap-1.5">
                  <input
                    ref={photoInput}
                    type="file"
                    accept="image/*"
                    onChange={pickPhoto}
                    className="sr-only"
                    tabIndex={-1}
                    aria-hidden="true"
                  />
                  <button
                    type="button"
                    autoFocus
                    onClick={() => photoInput.current?.click()}
                    className="inline-flex items-center gap-2 rounded-full border border-black/15 bg-white px-4 py-2 text-sm font-bold text-black transition hover:border-[#fb6107]"
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    {draftPhoto ? 'Change photo' : 'Upload photo'}
                  </button>
                  {draftPhoto ? (
                    <button
                      type="button"
                      onClick={() => setDraftPhoto(null)}
                      className="inline-flex items-center gap-1.5 px-1 text-xs font-semibold text-black/60 hover:text-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Remove photo
                    </button>
                  ) : (
                    <span className="px-1 text-xs text-black/55">
                      Without a photo, we show your first initial.
                    </span>
                  )}
                </div>
              </div>
              {photoError && (
                <p role="alert" className="text-xs font-semibold text-danger">
                  {photoError}
                </p>
              )}
              <div>
                <label
                  htmlFor="profile-name"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-black/70"
                >
                  Full Name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  required
                  autoComplete="name"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  className="w-full rounded-xl border border-black/15 bg-white px-3.5 py-2.5 text-sm text-black focus:border-[#fb6107] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="profile-email"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-black/70"
                >
                  Email Address
                </label>
                <input
                  id="profile-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={draftEmail}
                  onChange={(e) => setDraftEmail(e.target.value)}
                  className="w-full rounded-xl border border-black/15 bg-white px-3.5 py-2.5 text-sm text-black focus:border-[#fb6107] focus:outline-none"
                />
              </div>
              <div className="rounded-2xl bg-cream p-3 text-xs text-black/75 flex items-center gap-2">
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
                  className="rounded-full bg-[#fb6107] px-5 py-2 text-sm font-bold text-snow transition hover:bg-[#e15403]"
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
