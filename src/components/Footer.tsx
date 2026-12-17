import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { PingviteLogo } from './PingviteLogo';
import { usePingvite } from '../context/PingviteContext';

const FOOTER_CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Dubai', 'Abu Dhabi', 'Riyadh', 'Doha'];

export const Footer: React.FC = () => {
  const { setSelectedCity } = usePingvite();
  const navigate = useNavigate();

  const handleCityClick = (city: string) => {
    setSelectedCity(city);
    navigate('/');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="no-print border-t-4 border-[#7cb518] bg-[#F9F8F6] text-black">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand Column */}
          <div className="space-y-4">
            <Link to="/" className="inline-block">
              <PingviteLogo size="md" showTagline />
            </Link>
            <p className="text-sm leading-relaxed text-black/70">
              Sunlit event discovery, instant ticketing, and designer invitations built for
              vibrant communities across India and the Middle East.
            </p>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#7cb518]/30 bg-[#7cb518]/10 px-3 py-1 text-xs font-bold text-[#5c8001]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#7cb518]" />
              Trusted Organizers & Instant Tickets
            </div>
          </div>

          {/* Cities */}
          <div>
            <h4 className="mb-4 text-xs font-extrabold uppercase tracking-[0.12em] text-black/55">
              Top Cities
            </h4>
            <ul className="grid grid-cols-2 gap-2.5 text-sm">
              {FOOTER_CITIES.map((city) => (
                <li key={city}>
                  <button
                    type="button"
                    onClick={() => handleCityClick(city)}
                    className="font-medium text-black/80 transition hover:text-[#5c8001]"
                  >
                    {city}
                  </button>
                </li>
              ))}
              <li>
                <Link
                  to="/explore?category=online-events"
                  className="font-medium text-[#5c8001] hover:underline"
                >
                  Online Events
                </Link>
              </li>
            </ul>
          </div>

          {/* Company & Support */}
          <div>
            <h4 className="mb-4 text-xs font-extrabold uppercase tracking-[0.12em] text-black/55">
              Company & Support
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/about" className="font-medium text-black/80 hover:text-[#5c8001]">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/faqs" className="font-medium text-black/80 hover:text-[#5c8001]">
                  FAQs
                </Link>
              </li>
              <li>
                <Link to="/contact" className="font-medium text-black/80 hover:text-[#5c8001]">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link to="/help" className="font-medium text-black/80 hover:text-[#5c8001]">
                  Help
                </Link>
              </li>
              <li>
                <Link to="/host" className="font-semibold text-[#fb6107] hover:underline">
                  Host an Event
                </Link>
              </li>
              <li>
                <Link to="/invitations" className="font-medium text-black/80 hover:text-[#5c8001]">
                  Invitation Builder
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal & Policies */}
          <div>
            <h4 className="mb-4 text-xs font-extrabold uppercase tracking-[0.12em] text-black/55">
              Legal & Policies
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/privacy" className="font-medium text-black/80 hover:text-[#5c8001]">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/cancellation" className="font-medium text-black/80 hover:text-[#5c8001]">
                  Cancellation Policy
                </Link>
              </li>
              <li>
                <Link to="/refund" className="font-medium text-black/80 hover:text-[#5c8001]">
                  Refund Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="font-medium text-black/80 hover:text-[#5c8001]">
                  Terms & Conditions
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-black/10 pt-6 text-xs text-black/60 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} Pingvite (pingvite.in). All rights reserved.</p>
          <p className="font-medium">Crafted for India & the Middle East · INR & AED supported</p>
        </div>
      </div>
    </footer>
  );
};
