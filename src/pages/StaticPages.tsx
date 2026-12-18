import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronDown,
  HelpCircle,
  Mail,
  MapPin,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

interface StaticSection {
  heading: string;
  body: string;
}

const PolicyLayout: React.FC<{
  badge: string;
  title: string;
  subtitle: string;
  updatedAt?: string;
  sections: StaticSection[];
}> = ({ badge, title, subtitle, updatedAt, sections }) => (
  <div className="min-h-screen bg-cream py-12 text-black">
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
      <div className="rounded-[24px] border border-black/10 bg-white p-8 sm:p-12 shadow-editorial">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f3de2c] px-3 py-1 text-xs font-extrabold text-ink">
          <ShieldCheck className="h-3.5 w-3.5" />
          {badge}
        </span>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-black sm:text-4xl">
          {title}
        </h1>
        <p className="mt-2 text-base text-black/70">{subtitle}</p>
        {updatedAt && (
          <p className="mt-2 text-xs font-bold uppercase tracking-wider text-black/45">
            Last updated: {updatedAt}
          </p>
        )}

        <div className="mt-8 space-y-6 border-t border-black/10 pt-8">
          {sections.map((sec) => (
            <section key={sec.heading}>
              <h2 className="text-lg font-extrabold text-black">{sec.heading}</h2>
              <p className="mt-2 text-sm leading-relaxed text-black/80">{sec.body}</p>
            </section>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-black/10 pt-6">
          <Link to="/" className="text-sm font-bold text-[#fb6107] hover:underline">
            ← Back to Pingvite Events
          </Link>
          <Link
            to="/contact"
            className="rounded-full bg-[#fb6107] px-5 py-2 text-xs font-extrabold text-snow hover:bg-[#e15403]"
          >
            Questions? Contact Support
          </Link>
        </div>
      </div>
    </div>
  </div>
);

export const AboutPage: React.FC = () => (
  <PolicyLayout
    badge="About Pingvite"
    title="Bringing sunlit local gatherings back to discovery."
    subtitle="Pingvite (pingvite.in) connects curious communities across India and the Middle East with unforgettable concerts, supper clubs, summits, and workshops."
    sections={[
      {
        heading: 'Why we built Pingvite',
        body: 'Event discovery across Bengaluru, Mumbai, Delhi, Dubai, Abu Dhabi, Riyadh, and Doha often feels buried under banner ads, hidden fees, and cold dark interfaces. Pingvite restores warmth, clarity, and editorial curation to finding what is happening in your city tonight.',
      },
      {
        heading: 'Built for both attendees and organizers',
        body: 'Attendees get verified hosts, transparent INR & AED pricing, and instant scannable QR passes. Organizers get an all-in-one toolkit combining multi-tier ticketing, live attendance dashboards, and a built-in invitation studio.',
      },
      {
        heading: 'Trusted local footprint',
        body: 'Every featured organizer on Pingvite undergoes host verification to ensure accurate venues, clear refund terms, and seamless entry check-in.',
      },
    ]}
  />
);

const FAQ_ITEMS = [
  {
    q: 'How do I receive my ticket after booking?',
    a: 'Immediately after booking, your digital pass with a unique scannable QR code appears in My Ticket (/my-tickets) and can also be added to Google Calendar or downloaded as an .ICS or printable PDF.',
  },
  {
    q: 'Which currencies and cities does Pingvite support?',
    a: 'Pingvite supports INR (₹) across India (Bengaluru, Mumbai, Delhi, and Online Events) and AED across the Middle East (Dubai, Abu Dhabi, Riyadh, and Doha).',
  },
  {
    q: 'How much does it cost to host an event?',
    a: 'Creating an event and publishing free passes or custom invitations on Pingvite is free to get started. Paid ticket tiers settle directly to verified organizer accounts.',
  },
  {
    q: 'Can I design invitations separately from ticket pages?',
    a: 'Yes! Visit the Invitation Builder (/invitations) to customize ready-made templates, switch Pingvite accent colors, toggle RSVP tracking, and share an instant RSVP link.',
  },
];

export const FaqsPage: React.FC = () => {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  return (
    <div className="min-h-screen bg-cream py-12 text-black">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f3de2c] px-3.5 py-1 text-xs font-extrabold text-ink">
            <HelpCircle className="h-3.5 w-3.5" />
            FAQs
          </span>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-black sm:text-4xl">
            Frequently Asked Questions
          </h1>
          <p className="mt-2 text-sm text-black/70">
            Quick answers for attendees, ticket buyers, and event organizers.
          </p>
        </div>

        <div className="mt-8 space-y-3">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={item.q}
                className="overflow-hidden rounded-[20px] border border-black/10 bg-white shadow-sm"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`faq-answer-${idx}`}
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 p-5 text-left"
                >
                  <span className="text-base font-extrabold text-black">{item.q}</span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-[#fb6107] transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                <div
                  id={`faq-answer-${idx}`}
                  data-state={isOpen ? 'open' : 'closed'}
                  inert={!isOpen}
                  className="motion-collapse"
                >
                  <div>
                    <div className="border-t border-black/8 px-5 pb-5 pt-3 text-sm leading-relaxed text-black/75">
                      {item.a}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const ContactPage: React.FC = () => {
  const [sent, setSent] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSent(true);
  };

  return (
    <div className="min-h-screen bg-cream py-12 text-black">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#7cb518]/15 px-3 py-1 text-xs font-extrabold text-olive">
              <Sparkles className="h-3.5 w-3.5" />
              Get in Touch
            </span>
            <h1 className="text-3xl font-extrabold tracking-tight text-black">Contact Us</h1>
            <p className="text-sm leading-relaxed text-black/75">
              Need help with a booking, organizer onboarding, or enterprise partnerships across
              India and the Middle East? Our team responds within 4 business hours.
            </p>
            <div className="space-y-3 rounded-[22px] border border-black/10 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-3 text-sm">
                <Mail className="h-4 w-4 text-[#fb6107]" />
                <span className="font-bold">support@pingvite.in</span>
              </div>
              <div className="flex items-start gap-3 text-sm">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-olive" />
                <span>Indiranagar, Bengaluru · Al Quoz, Dubai</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-[24px] border border-black/10 bg-white p-6 sm:p-8 shadow-editorial">
              {sent ? (
                <div className="py-10 text-center">
                  <CheckCircle2 className="mx-auto h-12 w-12 text-[#7cb518]" />
                  <h2 className="mt-3 text-xl font-extrabold text-black">Message received!</h2>
                  <p className="mt-1 text-sm text-black/65">
                    Thanks {name || 'there'} — our support team will reply to {email || 'your email'}{' '}
                    shortly.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSent(false);
                      setMessage('');
                    }}
                    className="mt-6 rounded-full bg-[#fb6107] px-5 py-2.5 text-xs font-extrabold text-snow"
                  >
                    Send Another Note
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <h2 className="text-lg font-extrabold text-black">Send us a message</h2>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-black/70">Your Name</label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full rounded-xl border border-black/15 px-3.5 py-2.5 text-sm focus:border-[#fb6107] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-black/70">Email</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-xl border border-black/15 px-3.5 py-2.5 text-sm focus:border-[#fb6107] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-black/70">Message</label>
                    <textarea
                      rows={4}
                      required
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      className="w-full rounded-xl border border-black/15 px-3.5 py-2.5 text-sm focus:border-[#fb6107] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="rounded-full bg-[#fb6107] px-6 py-3 text-sm font-extrabold text-snow hover:bg-[#e15403]"
                  >
                    Send Message
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const HelpPage: React.FC = () => (
  <PolicyLayout
    badge="Help Center"
    title="How can we help you today?"
    subtitle="Guides for ticket holders, venue check-in, and Pingvite event organizers."
    sections={[
      {
        heading: 'Finding & accessing your QR tickets',
        body: 'Open My Ticket from the top navigation bar to view all upcoming and past bookings. Each ticket includes a scannable QR code, booking code, and one-click Google Calendar or .ICS export.',
      },
      {
        heading: 'Hosting an event & adding ticket tiers',
        body: 'Click Host an Event to launch our 4-step wizard. You can configure Free or Paid ticket tiers in INR or AED, set venue or online streaming details, and publish immediately.',
      },
      {
        heading: 'Need urgent assistance on event day?',
        body: 'Reach out to support@pingvite.in with your PV-XXXX booking code and our on-call operations desk will assist you right away.',
      },
    ]}
  />
);

export const PrivacyPolicyPage: React.FC = () => (
  <PolicyLayout
    badge="Privacy Policy"
    title="Privacy Policy"
    subtitle="How Pingvite collects, uses, and safeguards your personal information."
    updatedAt="December 2026"
    sections={[
      {
        heading: '1. Information We Collect',
        body: 'We collect account details (name, email), booking records, and event preferences needed to issue QR tickets, enable organizer communication, and personalize city discovery.',
      },
      {
        heading: '2. How We Use Data',
        body: 'Your information is used solely to deliver tickets, process payouts for organizers, prevent fraud, and improve event recommendations. We never sell personal attendee lists to third-party ad brokers.',
      },
      {
        heading: '3. Data Retention & Rights',
        body: 'You may request access, correction, or deletion of your Pingvite account data at any time by writing to support@pingvite.in.',
      },
    ]}
  />
);

export const CancellationPolicyPage: React.FC = () => (
  <PolicyLayout
    badge="Cancellation Policy"
    title="Cancellation Policy"
    subtitle="Clear guidelines when attendees cancel or organizers reschedule events."
    updatedAt="December 2026"
    sections={[
      {
        heading: '1. Attendee-Initiated Cancellations',
        body: 'Unless an event specifies a non-refundable boutique seating tier (such as intimate supper clubs), attendees may request cancellation up to 48 hours before event start time.',
      },
      {
        heading: '2. Organizer Rescheduling or Cancellation',
        body: 'If an organizer cancels an event, all ticket holders receive automatic notice and a 100% refund of the ticket face value. If rescheduled, you may keep your existing QR pass or request a full refund.',
      },
    ]}
  />
);

export const RefundPolicyPage: React.FC = () => (
  <PolicyLayout
    badge="Refund Policy"
    title="Refund Policy"
    subtitle="Transparent timelines for INR and AED ticket refunds."
    updatedAt="December 2026"
    sections={[
      {
        heading: '1. Eligibility & Processing Time',
        body: 'Approved refunds are initiated within 24 hours and credited back to the original UPI, debit/credit card, or Apple Pay instrument within 5–7 business days depending on your bank.',
      },
      {
        heading: '2. Full Refund Guarantees',
        body: 'Cancelled or significantly altered events qualify for a 100% refund. Contact support@pingvite.in with your booking code for expedited assistance.',
      },
    ]}
  />
);

export const TermsPage: React.FC = () => (
  <PolicyLayout
    badge="Terms & Conditions"
    title="Terms & Conditions"
    subtitle="Platform rules governing event discovery, ticket purchases, and hosting on pingvite.in."
    updatedAt="December 2026"
    sections={[
      {
        heading: '1. Platform Role',
        body: 'Pingvite provides discovery, ticketing, QR pass issuance, and invitation design software connecting attendees with verified independent organizers across India and the Middle East.',
      },
      {
        heading: '2. Ticket Validity & Entry',
        body: 'Each QR pass is valid for single-entry verification per ticket holder. Duplicating or reselling tickets above face value without organizer permission is prohibited.',
      },
      {
        heading: '3. Organizer Responsibilities',
        body: 'Organizers warrant that event listings, venue capacities, pricing in INR/AED, and safety permissions are accurate and compliant with local laws.',
      },
    ]}
  />
);
