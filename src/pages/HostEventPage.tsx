import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  CreditCard,
  Globe,
  MapPin,
  Palette,
  Plus,
  Sparkles,
  Ticket,
  Trash2,
  Users,
  Zap,
} from 'lucide-react';
import { usePingvite } from '../context/PingviteContext';
import { Underlined } from '../components/BrushStroke';
import type { CurrencyCode } from '../types/pingvite';
import { formatEventDate, formatMoney } from '../lib/format';
import { CITY_GROUPS } from '../data/cities';
import { localTimeToIso, REGION_TIMES } from '../lib/timezones';

const COVER_PRESETS = [
  {
    label: 'Live Music & Courtyard',
    url: 'https://images.unsplash.com/photo-1511192336575-5a79af67a629?auto=format&fit=crop&w=1200&q=80',
  },
  {
    label: 'Summit & Stage',
    url: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80',
  },
  {
    label: 'Supper Club & Dining',
    url: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1200&q=80',
  },
  {
    label: 'Desert & Outdoor',
    url: 'https://images.unsplash.com/photo-1509316785289-025f5b846b35?auto=format&fit=crop&w=1200&q=80',
  },
];

interface DraftTier {
  name: string;
  price: number;
  currency: CurrencyCode;
  totalQuantity: number;
}

export const HostEventPage: React.FC = () => {
  const { categories, cities, events, createEvent, user, selectedCity } = usePingvite();
  const startCity =
    cities.find((c) => c.name === selectedCity && c.name !== 'All Cities') ??
    cities.find((c) => c.name === 'Bengaluru')!;
  const startPrices = startCity.defaultCurrency === 'INR' ? [799, 1199] : [80, 120];
  const navigate = useNavigate();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [publishing, setPublishing] = useState(false);
  const [publishedSlug, setPublishedSlug] = useState<string | null>(null);

  // Step 1: Basic Info
  const [title, setTitle] = useState('');
  const [categorySlug, setCategorySlug] = useState(categories[0].slug);
  const [description, setDescription] = useState('');
  const [highlightText, setHighlightText] = useState(
    'Curated local experience\nInstant QR pass entry\nRefreshments included'
  );
  const [coverImage, setCoverImage] = useState(COVER_PRESETS[0].url);

  // Step 2: Date, Time & Location
  const [isOnline, setIsOnline] = useState(false);
  const [city, setCity] = useState(startCity.name);
  const [venue, setVenue] = useState('');
  const [onlineUrl, setOnlineUrl] = useState('https://live.pingvite.in/session');
  const [startDateTime, setStartDateTime] = useState('2027-02-14T18:00');
  const [endDateTime, setEndDateTime] = useState('2027-02-14T21:00');

  // Step 3: Ticketing
  const [currency, setCurrency] = useState<CurrencyCode>(startCity.defaultCurrency);
  const [tiers, setTiers] = useState<DraftTier[]>([
    {
      name: 'Early Bird Pass',
      price: startPrices[0],
      currency: startCity.defaultCurrency,
      totalQuantity: 50,
    },
    {
      name: 'General Admission',
      price: startPrices[1],
      currency: startCity.defaultCurrency,
      totalQuantity: 100,
    },
  ]);

  const country = cities.find((c) => c.name === city)?.country ?? 'India';
  const zoneLabel = REGION_TIMES[country]?.label;

  const hostedEvents = useMemo(() => {
    const mine = events.filter((e) => e.organizerId === user.id || e.organizer.email === user.email);
    return mine.length > 0 ? mine : events.slice(0, 3);
  }, [events, user]);

  const dashboardMetrics = useMemo(() => {
    let registrations = 0;
    let inrRevenue = 0;
    let aedRevenue = 0;
    for (const ev of hostedEvents) {
      for (const tier of ev.ticketTiers) {
        registrations += tier.soldQuantity;
        if (tier.currency === 'INR') inrRevenue += tier.soldQuantity * tier.price;
        else aedRevenue += tier.soldQuantity * tier.price;
      }
    }
    return { registrations, inrRevenue, aedRevenue };
  }, [hostedEvents]);

  const handleCitySelect = (nextCity: string) => {
    setCity(nextCity);
    const meta = cities.find((c) => c.name === nextCity);
    if (meta) {
      setCurrency(meta.defaultCurrency);
      setTiers((prev) => prev.map((t) => ({ ...t, currency: meta.defaultCurrency })));
    }
  };

  const handleCurrencyChange = (nextCurr: CurrencyCode) => {
    setCurrency(nextCurr);
    setTiers((prev) => prev.map((t) => ({ ...t, currency: nextCurr })));
  };

  const addTier = () => {
    setTiers((prev) => [
      ...prev,
      { name: 'VIP Experience', price: currency === 'INR' ? 1999 : 299, currency, totalQuantity: 30 },
    ]);
  };

  const removeTier = (idx: number) => {
    if (tiers.length <= 1) return;
    setTiers((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateTier = (idx: number, patch: Partial<DraftTier>) => {
    setTiers((prev) => prev.map((t, i) => (i === idx ? { ...t, ...patch } : t)));
  };

  const handlePublish = async () => {
    setPublishing(true);
    try {
      const created = await createEvent({
        title: title.trim() || 'Sunlit Community Gathering',
        categorySlug,
        description:
          description.trim() ||
          'Join us for an unforgettable curated gathering hosted via Pingvite.',
        highlights: highlightText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        city,
        country,
        venue: isOnline ? 'Pingvite Live Stage' : venue.trim() || 'Central Courtyard',
        isOnline,
        onlineUrl: isOnline ? onlineUrl : undefined,
        startTime: localTimeToIso(startDateTime, country),
        endTime: localTimeToIso(endDateTime, country),
        coverImage,
        ticketTiers: tiers.map((t) => ({
          name: t.name.trim() || 'General Admission',
          price: Math.max(0, Number(t.price) || 0),
          currency,
          totalQuantity: Math.max(1, Number(t.totalQuantity) || 50),
        })),
      });
      setPublishedSlug(created.slug);
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F9F8F6] pb-20 text-black">
      {/* Organizer Overview Hero */}
      <section className="border-b border-black/10 bg-gradient-to-br from-[#FFFDF8] via-white to-[#F4F9EA] py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f3de2c] px-3.5 py-1 text-xs font-extrabold text-black">
                <Sparkles className="h-3.5 w-3.5" />
                Organizer Studio · pingvite.in
              </span>
              <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-black sm:text-5xl">
                Host effortlessly. Sell tickets & send custom <Underlined>invitations.</Underlined>
              </h1>
              <p className="mt-5 max-w-2xl text-base text-black/75">
                Built for creators, supper clubs, summits, and community hosts across India and the
                Middle East. Publish in minutes with zero clutter.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 lg:col-span-5">
              {[
                { icon: Zap, title: 'Zero Setup Hassle', desc: 'Go live in under 5 mins', color: 'text-[#fb6107]' },
                { icon: BarChart3, title: 'Real-Time Sales', desc: 'Live tier & RSVP tracking', color: 'text-[#5c8001]' },
                { icon: CreditCard, title: 'Instant Payouts', desc: 'INR & AED settlements', color: 'text-[#fbb02d]' },
                { icon: Palette, title: 'Invitation Studio', desc: 'Designer cards included', color: 'text-[#7cb518]' },
              ].map((b) => (
                <div
                  key={b.title}
                  className="rounded-[20px] border border-black/10 bg-white p-4 shadow-sm"
                >
                  <b.icon className={`h-5 w-5 ${b.color}`} />
                  <div className="mt-2 text-sm font-extrabold text-black">{b.title}</div>
                  <div className="text-xs text-black/60">{b.desc}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto mt-10 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left: Multi-step Event Creation Wizard */}
          <div className="lg:col-span-7">
            <div className="rounded-[24px] border border-black/10 bg-white p-6 sm:p-8 shadow-editorial">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/8 pb-5">
                <div>
                  <h2 className="text-xl font-extrabold text-black">Event Creation Wizard</h2>
                  <p className="text-xs text-black/60">
                    Step {step} of 4 · Publishes directly to Pingvite discovery
                  </p>
                </div>

                {/* Stepper Pills */}
                <div className="flex items-center gap-1.5">
                  {([1, 2, 3, 4] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => !publishedSlug && setStep(s)}
                      className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-extrabold transition ${
                        step === s
                          ? 'bg-[#fb6107] text-white'
                          : step > s
                          ? 'bg-[#7cb518]/25 text-[#3f5800]'
                          : 'bg-[#F9F8F6] text-black/50'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              {publishedSlug ? (
                <div className="py-10 text-center">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#7cb518]/15 text-[#5c8001]">
                    <CheckCircle2 className="h-9 w-9" />
                  </div>
                  <h3 className="mt-4 text-2xl font-extrabold text-black">
                    Your event is live on Pingvite!
                  </h3>
                  <p className="mx-auto mt-2 max-w-md text-sm text-black/65">
                    Attendees can now discover it, choose ticket tiers, and receive instant QR
                    passes.
                  </p>
                  <div className="mt-7 flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => navigate(`/events/${publishedSlug}`)}
                      className="rounded-full bg-[#fb6107] px-6 py-3 text-sm font-extrabold text-white hover:bg-[#e15403]"
                    >
                      View Live Event Page
                    </button>
                    <Link
                      to="/invitations"
                      className="rounded-full border border-black/15 bg-white px-6 py-3 text-sm font-bold text-black hover:border-[#5c8001]"
                    >
                      Design Invitation Card
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setPublishedSlug(null);
                        setTitle('');
                        setDescription('');
                        setStep(1);
                      }}
                      className="rounded-full px-4 py-3 text-sm font-bold text-black/65 hover:text-black"
                    >
                      Create Another
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-6 space-y-5">
                  {step === 1 && (
                    <>
                      <div>
                        <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-black/70">
                          Event Title *
                        </label>
                        <input
                          type="text"
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          placeholder="e.g., Sunset Acoustic Sessions at Koramangala Terrace"
                          className="w-full rounded-xl border border-black/15 px-4 py-3 text-sm text-black focus:border-[#fb6107] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-black/70">
                          Category
                        </label>
                        <select
                          value={categorySlug}
                          onChange={(e) => setCategorySlug(e.target.value)}
                          className="w-full rounded-xl border border-black/15 bg-white px-4 py-3 text-sm font-semibold text-black focus:border-[#fb6107] focus:outline-none"
                        >
                          {categories.map((c) => (
                            <option key={c.id} value={c.slug}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-black/70">
                          Description *
                        </label>
                        <textarea
                          rows={3}
                          value={description}
                          onChange={(e) => setDescription(e.target.value)}
                          placeholder="Share what makes your gathering memorable, who it's for, and what attendees should expect..."
                          className="w-full rounded-xl border border-black/15 px-4 py-3 text-sm text-black focus:border-[#fb6107] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-black/70">
                          Cover Image Preset or Custom URL
                        </label>
                        <div className="mb-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                          {COVER_PRESETS.map((preset) => (
                            <button
                              key={preset.label}
                              type="button"
                              onClick={() => setCoverImage(preset.url)}
                              className={`overflow-hidden rounded-xl border-2 text-left transition ${
                                coverImage === preset.url
                                  ? 'border-[#7cb518]'
                                  : 'border-transparent opacity-75 hover:opacity-100'
                              }`}
                            >
                              <img
                                src={preset.url}
                                alt={preset.label}
                                className="h-14 w-full object-cover"
                              />
                              <div className="truncate bg-[#F9F8F6] px-2 py-1 text-[10px] font-bold">
                                {preset.label}
                              </div>
                            </button>
                          ))}
                        </div>
                        <input
                          type="url"
                          value={coverImage}
                          onChange={(e) => setCoverImage(e.target.value)}
                          placeholder="https://..."
                          className="w-full rounded-xl border border-black/15 px-3.5 py-2 text-xs text-black focus:border-[#fb6107] focus:outline-none"
                        />
                      </div>
                    </>
                  )}

                  {step === 2 && (
                    <>
                      <div className="flex gap-3">
                        <button
                          type="button"
                          onClick={() => setIsOnline(false)}
                          className={`flex flex-1 items-center justify-center gap-2 rounded-2xl border p-4 text-sm font-extrabold transition ${
                            !isOnline
                              ? 'border-[#fb6107] bg-[#FFF8F3] text-[#fb6107]'
                              : 'border-black/12 bg-[#F9F8F6] text-black/70'
                          }`}
                        >
                          <MapPin className="h-4 w-4" />
                          In-Person Venue
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsOnline(true)}
                          className={`flex flex-1 items-center justify-center gap-2 rounded-2xl border p-4 text-sm font-extrabold transition ${
                            isOnline
                              ? 'border-[#5c8001] bg-[#F4F9EA] text-[#5c8001]'
                              : 'border-black/12 bg-[#F9F8F6] text-black/70'
                          }`}
                        >
                          <Globe className="h-4 w-4" />
                          Online Event
                        </button>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-black/70">
                            Host City
                          </label>
                          <select
                            value={city}
                            onChange={(e) => handleCitySelect(e.target.value)}
                            className="w-full rounded-xl border border-black/15 bg-white px-4 py-3 text-sm font-semibold text-black focus:border-[#fb6107] focus:outline-none"
                          >
                            {CITY_GROUPS.map((group) => (
                              <optgroup key={group.label} label={group.label}>
                                {group.cities.map(([name]) => (
                                  <option key={name} value={name}>
                                    {name}
                                  </option>
                                ))}
                              </optgroup>
                            ))}
                          </select>
                        </div>

                        {!isOnline ? (
                          <div>
                            <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-black/70">
                              Venue Name & Address
                            </label>
                            <input
                              type="text"
                              value={venue}
                              onChange={(e) => setVenue(e.target.value)}
                              placeholder="e.g., Courtyard Cafe, Indiranagar"
                              className="w-full rounded-xl border border-black/15 px-4 py-3 text-sm text-black focus:border-[#fb6107] focus:outline-none"
                            />
                          </div>
                        ) : (
                          <div>
                            <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-black/70">
                              Stream / Meeting Link
                            </label>
                            <input
                              type="url"
                              value={onlineUrl}
                              onChange={(e) => setOnlineUrl(e.target.value)}
                              className="w-full rounded-xl border border-black/15 px-4 py-3 text-sm text-black focus:border-[#fb6107] focus:outline-none"
                            />
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-black/70">
                            Starts At ({zoneLabel})
                          </label>
                          <input
                            type="datetime-local"
                            value={startDateTime}
                            onChange={(e) => setStartDateTime(e.target.value)}
                            className="w-full rounded-xl border border-black/15 px-4 py-3 text-sm text-black focus:border-[#fb6107] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-black/70">
                            Ends At ({zoneLabel})
                          </label>
                          <input
                            type="datetime-local"
                            value={endDateTime}
                            onChange={(e) => setEndDateTime(e.target.value)}
                            className="w-full rounded-xl border border-black/15 px-4 py-3 text-sm text-black focus:border-[#fb6107] focus:outline-none"
                          />
                        </div>
                      </div>
                    </>
                  )}

                  {step === 3 && (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <label className="block text-xs font-extrabold uppercase tracking-wider text-black/70">
                            Ticket Currency
                          </label>
                          <div className="mt-1.5 inline-flex rounded-full border border-black/12 bg-[#F9F8F6] p-1">
                            {(['INR', 'AED'] as const).map((curr) => (
                              <button
                                key={curr}
                                type="button"
                                onClick={() => handleCurrencyChange(curr)}
                                className={`rounded-full px-4 py-1.5 text-xs font-extrabold transition ${
                                  currency === curr
                                    ? 'bg-[#fb6107] text-white'
                                    : 'text-black/70 hover:text-black'
                                }`}
                              >
                                {curr === 'INR' ? 'INR (₹)' : 'AED (د.إ)'}
                              </button>
                            ))}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={addTier}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[#5c8001]/40 bg-[#7cb518]/15 px-4 py-2 text-xs font-extrabold text-[#5c8001] hover:bg-[#7cb518]/20"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add Ticket Tier
                        </button>
                      </div>

                      <div className="space-y-3">
                        {tiers.map((tier, idx) => (
                          <div
                            key={idx}
                            className="grid grid-cols-1 gap-3 rounded-2xl border border-black/10 bg-[#F9F8F6] p-4 sm:grid-cols-12 sm:items-end"
                          >
                            <div className="sm:col-span-5">
                              <label className="mb-1 block text-[11px] font-bold text-black/60">
                                Tier Name
                              </label>
                              <input
                                type="text"
                                value={tier.name}
                                onChange={(e) => updateTier(idx, { name: e.target.value })}
                                className="w-full rounded-xl border border-black/15 bg-white px-3 py-2 text-sm font-semibold text-black"
                              />
                            </div>
                            <div className="sm:col-span-3">
                              <label className="mb-1 block text-[11px] font-bold text-black/60">
                                Price ({currency}, 0 = Free)
                              </label>
                              <input
                                type="number"
                                min={0}
                                value={tier.price}
                                onChange={(e) => updateTier(idx, { price: Number(e.target.value) })}
                                className="w-full rounded-xl border border-black/15 bg-white px-3 py-2 text-sm font-semibold text-black"
                              />
                            </div>
                            <div className="sm:col-span-3">
                              <label className="mb-1 block text-[11px] font-bold text-black/60">
                                Capacity
                              </label>
                              <input
                                type="number"
                                min={1}
                                value={tier.totalQuantity}
                                onChange={(e) =>
                                  updateTier(idx, { totalQuantity: Number(e.target.value) })
                                }
                                className="w-full rounded-xl border border-black/15 bg-white px-3 py-2 text-sm font-semibold text-black"
                              />
                            </div>
                            <div className="sm:col-span-1 flex justify-end">
                              <button
                                type="button"
                                onClick={() => removeTier(idx)}
                                disabled={tiers.length <= 1}
                                aria-label="Remove tier"
                                className="rounded-xl p-2 text-black/45 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-black/70">
                          Event Highlights (one per line)
                        </label>
                        <textarea
                          rows={3}
                          value={highlightText}
                          onChange={(e) => setHighlightText(e.target.value)}
                          className="w-full rounded-xl border border-black/15 px-4 py-2.5 text-sm text-black focus:border-[#fb6107] focus:outline-none"
                        />
                      </div>
                    </>
                  )}

                  {step === 4 && (
                    <div className="space-y-4">
                      <div className="overflow-hidden rounded-[20px] border border-black/10 bg-[#F9F8F6]">
                        <img
                          src={coverImage}
                          alt="Event preview"
                          className="h-44 w-full object-cover"
                        />
                        <div className="p-5">
                          <span className="rounded-full bg-[#f3de2c] px-2.5 py-1 text-[11px] font-extrabold text-black">
                            {categories.find((c) => c.slug === categorySlug)?.name}
                          </span>
                          <h3 className="mt-2.5 text-xl font-extrabold text-black">
                            {title.trim() || 'Sunlit Community Gathering'}
                          </h3>
                          <p className="mt-1.5 text-sm text-black/70">
                            {description.trim() ||
                              'Join us for an unforgettable curated gathering hosted via Pingvite.'}
                          </p>
                          <div className="mt-4 flex flex-wrap gap-4 text-xs font-bold text-black/75">
                            <span>
                              {isOnline ? 'Online Event' : `${venue || 'Central Courtyard'}, ${city}`}
                            </span>
                            <span>{formatEventDate(startDateTime).fullDate}</span>
                            <span>
                              {tiers.length} ticket tier{tiers.length > 1 ? 's' : ''} from{' '}
                              {formatMoney(Math.min(...tiers.map((t) => t.price)), currency)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Navigation Buttons */}
                  <div className="flex items-center justify-between border-t border-black/8 pt-5">
                    <button
                      type="button"
                      onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4) : s))}
                      disabled={step === 1}
                      className="inline-flex items-center gap-1.5 rounded-full border border-black/15 px-5 py-2.5 text-xs font-bold text-black disabled:opacity-35"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      Back
                    </button>

                    {step < 4 ? (
                      <button
                        type="button"
                        onClick={() => setStep((s) => ((s + 1) as 1 | 2 | 3 | 4))}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#fb6107] px-6 py-2.5 text-xs font-extrabold text-white hover:bg-[#e15403]"
                      >
                        Continue
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={publishing}
                        onClick={handlePublish}
                        className="inline-flex items-center gap-2 rounded-full bg-[#fb6107] px-7 py-3 text-sm font-extrabold text-white shadow-md hover:bg-[#e15403] disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        {publishing ? 'Publishing Event...' : 'Publish Event Live'}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right: Simple Organizer Dashboard */}
          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-[24px] border border-black/10 bg-white p-6 shadow-editorial">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-extrabold text-black">Organizer Dashboard</h2>
                <span className="rounded-full bg-[#7cb518]/15 px-2.5 py-1 text-[11px] font-extrabold text-[#5c8001]">
                  Live Stats
                </span>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-3">
                <div className="rounded-2xl bg-[#F9F8F6] p-3.5">
                  <div className="flex items-center gap-1 text-[11px] font-bold text-black/55">
                    <Ticket className="h-3.5 w-3.5 text-[#fb6107]" />
                    Events
                  </div>
                  <div className="mt-1 text-xl font-extrabold text-black">
                    {hostedEvents.length}
                  </div>
                </div>
                <div className="rounded-2xl bg-[#F9F8F6] p-3.5">
                  <div className="flex items-center gap-1 text-[11px] font-bold text-black/55">
                    <Users className="h-3.5 w-3.5 text-[#5c8001]" />
                    Passes Sold
                  </div>
                  <div className="mt-1 text-xl font-extrabold text-black">
                    {dashboardMetrics.registrations}
                  </div>
                </div>
                <div className="rounded-2xl bg-[#F9F8F6] p-3.5">
                  <div className="text-[11px] font-bold text-black/55">Sales</div>
                  <div className="mt-1 text-sm font-extrabold text-black">
                    ₹{dashboardMetrics.inrRevenue.toLocaleString('en-IN')}
                  </div>
                  {dashboardMetrics.aedRevenue > 0 && (
                    <div className="text-xs font-bold text-[#5c8001]">
                      + AED {dashboardMetrics.aedRevenue.toLocaleString('en-US')}
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-5 space-y-3">
                <div className="text-xs font-extrabold uppercase tracking-wider text-black/50">
                  Your Active Events
                </div>
                {hostedEvents.slice(0, 4).map((ev) => {
                  const totalSold = ev.ticketTiers.reduce((s, t) => s + t.soldQuantity, 0);
                  const totalCap = ev.ticketTiers.reduce((s, t) => s + t.totalQuantity, 0);
                  const rev = ev.ticketTiers.reduce((s, t) => s + t.soldQuantity * t.price, 0);
                  const curr = ev.ticketTiers[0]?.currency ?? 'INR';
                  const pct = totalCap > 0 ? Math.min(100, Math.round((totalSold / totalCap) * 100)) : 0;

                  return (
                    <Link
                      key={ev.id}
                      to={`/events/${ev.slug}`}
                      className="block rounded-2xl border border-black/8 bg-[#FAFAFA] p-3.5 transition hover:border-[#fb6107]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-extrabold text-black">{ev.title}</div>
                          <div className="text-xs text-black/60">
                            {ev.city} · {formatEventDate(ev.startTime, ev.country).fullDate}
                          </div>
                        </div>
                        <span className="shrink-0 text-xs font-extrabold text-[#5c8001]">
                          {formatMoney(rev, curr)}
                        </span>
                      </div>
                      <div className="mt-2.5">
                        <div className="flex justify-between text-[11px] font-semibold text-black/60">
                          <span>
                            {totalSold} / {totalCap} registered
                          </span>
                          <span>{pct}%</span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-black/10">
                          <div
                            className="h-full rounded-full bg-[#7cb518]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>

              <div className="mt-5 rounded-2xl bg-[#FFF7EC] p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-extrabold text-black">Need custom invites?</div>
                    <div className="text-xs text-black/65">
                      Pair your event with a designer RSVP card.
                    </div>
                  </div>
                  <Link
                    to="/invitations"
                    className="shrink-0 rounded-full bg-[#fb6107] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#e15403]"
                  >
                    Open Studio
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
