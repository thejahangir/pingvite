import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  Calendar,
  CheckCircle2,
  Lock,
  SlidersHorizontal,
  Star,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { usePingvite } from '../context/PingviteContext';
import { CategoryIcon } from '../components/CategoryIcon';
import { chipClass, DateFilterChips } from '../components/DateFilterChips';
import { EventCard } from '../components/EventCard';
import { Underlined } from '../components/BrushStroke';
import { FeaturedEvents } from '../components/FeaturedEvents';
import { HeroBanner } from '../components/HeroBanner';
import { MobileSearch } from '../components/MobileSearch';
import { matchesDateFilter, type DateFilter } from '../lib/dateFilter';
import { getAvailability, getLowestPrice, getSoldShare } from '../lib/format';
import type { EventDTO } from '../types/pingvite';

type SortOption = 'date-asc' | 'price-asc' | 'price-desc';
const byStartTime = (a: EventDTO, b: EventDTO) =>
  new Date(a.startTime).getTime() - new Date(b.startTime).getTime();

const PAGE_SIZE = 12;
/** Featured events on the home page, and on the "View all" page. */
const FEATURED_ON_HOME = 4;
const FEATURED_MAX = 10;

export const HomePage: React.FC<{ exploreMode?: boolean }> = ({ exploreMode = false }) => {
  const {
    events,
    categories,
    selectedCity,
    setSelectedCity,
    searchQuery,
    setSearchQuery,
    isLoadingEvents,
  } = usePingvite();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialCat = searchParams.get('category') || 'all';
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCat);
  const [sortBy, setSortBy] = useState<SortOption>('date-asc');
  const [dateFilter, setDateFilter] = useState<DateFilter>('any');
  const [freeOnly, setFreeOnly] = useState(false);
  const [onlineOnly, setOnlineOnly] = useState(false);

  // Kept in the URL so "View all featured" can link to it.
  const featuredOnly = searchParams.get('featured') === '1';
  const toggleFeatured = () => {
    setSearchParams(
      (prev) => {
        if (featuredOnly) prev.delete('featured');
        else prev.set('featured', '1');
        return prev;
      },
      { replace: true }
    );
  };

  const handleCategoryChange = (slug: string) => {
    setSelectedCategory(slug);
    if (slug === 'all') {
      searchParams.delete('category');
    } else {
      searchParams.set('category', slug);
    }
    setSearchParams(searchParams, { replace: true });
  };

  const cityFiltered = useMemo(() => {
    const now = Date.now();
    return events.filter((ev) => {
      if (new Date(ev.endTime).getTime() < now) return false;
      if (selectedCity !== 'All Cities' && !ev.isOnline && ev.city !== selectedCity) {
        return false;
      }
      return true;
    });
  }, [events, selectedCity]);

  // The hero, Featured and Trending each show different events.
  const heroEvents = useMemo(() => {
    const now = Date.now();
    return events
      .filter((e) => new Date(e.endTime).getTime() >= now && getAvailability(e) !== 'sold-out')
      .sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured) || byStartTime(a, b))
      .slice(0, 3);
  }, [events]);

  const liveCityCount = new Set(cityFiltered.filter((e) => !e.isOnline).map((e) => e.city)).size;
  // The chosen city has nothing in person yet, so only online events are left.
  const onlineOnlyCity = selectedCity !== 'All Cities' && liveCityCount === 0;

  const allFeatured = useMemo(
    () =>
      cityFiltered
        .filter((e) => e.isFeatured && getAvailability(e) !== 'sold-out')
        .sort(byStartTime)
        .slice(0, FEATURED_MAX),
    [cityFiltered]
  );

  const featuredEvents = useMemo(() => {
    const notInHero = allFeatured.filter((e) => !heroEvents.includes(e));
    return (notInHero.length > 0 ? notInHero : allFeatured).slice(0, FEATURED_ON_HOME);
  }, [allFeatured, heroEvents]);

  // Trending means demand: the largest share of tickets already sold.
  const trendingEvents = useMemo(
    () =>
      cityFiltered
        .filter((e) => getAvailability(e) !== 'sold-out')
        .filter((e) => !heroEvents.includes(e) && !featuredEvents.includes(e))
        .sort((a, b) => getSoldShare(b) - getSoldShare(a))
        .slice(0, 8),
    [cityFiltered, heroEvents, featuredEvents]
  );

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = cityFiltered.filter((ev) => {
      if (selectedCategory !== 'all' && ev.category.slug !== selectedCategory) return false;

      if (featuredOnly && !allFeatured.includes(ev)) return false;
      if (freeOnly && getLowestPrice(ev).price !== 0) return false;
      if (onlineOnly && !ev.isOnline) return false;
      if (!matchesDateFilter(ev, dateFilter)) return false;

      if (q) {
        const haystack =
          `${ev.title} ${ev.venue} ${ev.city} ${ev.category.name} ${ev.organizer.name} ${ev.description}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'date-asc') {
        return new Date(a.startTime).getTime() - new Date(b.startTime).getTime();
      }
      const priceA = getLowestPrice(a).price;
      const priceB = getLowestPrice(b).price;
      return sortBy === 'price-asc' ? priceA - priceB : priceB - priceA;
    });
  }, [
    cityFiltered,
    allFeatured,
    selectedCategory,
    dateFilter,
    featuredOnly,
    freeOnly,
    onlineOnly,
    searchQuery,
    sortBy,
  ]);

  // Changing any filter starts again from the first page.
  const filterKey = JSON.stringify([
    selectedCity,
    selectedCategory,
    dateFilter,
    featuredOnly,
    freeOnly,
    onlineOnly,
    searchQuery,
    sortBy,
  ]);
  const hasFilters =
    selectedCategory !== 'all' ||
    dateFilter !== 'any' ||
    featuredOnly ||
    freeOnly ||
    onlineOnly ||
    searchQuery !== '' ||
    selectedCity !== 'All Cities';
  const [paging, setPaging] = useState({ key: filterKey, count: PAGE_SIZE });
  const visibleCount = paging.key === filterKey ? paging.count : PAGE_SIZE;
  const visibleEvents = filteredEvents.slice(0, visibleCount);

  const clearQuickFilters = () => {
    setDateFilter('any');
    setFreeOnly(false);
    setOnlineOnly(false);
  };

  const resetFilters = () => {
    setSelectedCategory('all');
    clearQuickFilters();
    setSearchQuery('');
    setSelectedCity('All Cities');
    setSearchParams({}, { replace: true });
  };

  return (
    <div className="min-h-screen bg-white text-black">
      {/* 1. Editorial Hero Section (Hidden when in compact /explore mode or slimmed down) */}
      {!exploreMode ? (
        <>
          <HeroBanner
            events={heroEvents}
            eventCount={cityFiltered.length}
            cityCount={liveCityCount}
          />

          {/* 2. Compact Trust Strip */}
          <div className="border-b border-black/8 bg-[#F4F9EA]">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
              <div className="flex flex-wrap items-center gap-6 text-xs font-bold text-black sm:text-sm">
                <span className="inline-flex items-center gap-2">
                  <BadgeCheck className="h-4 w-4 text-[#7cb518]" />
                  <span>
                    <span className="text-[#5c8001]">Trusted Organizers</span> · Verified hosts
                  </span>
                </span>
                <span className="inline-flex items-center gap-2">
                  <Lock className="h-4 w-4 text-[#fb6107]" />
                  <span>Secure Payments (UPI, Cards & Apple Pay)</span>
                </span>
                <span className="inline-flex items-center gap-2">
                  <Zap className="h-4 w-4 text-[#fbb02d]" />
                  <span>Instant Booking & QR Passes</span>
                </span>
              </div>
            </div>
          </div>
        </>
      ) : (
        <section className="border-b border-black/8 bg-[#F9F8F6] py-8">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <h1 className="text-3xl font-extrabold tracking-tight text-black">
              Explore <Underlined>Events</Underlined>{' '}
              {selectedCity !== 'All Cities' ? `in ${selectedCity}` : ''}
            </h1>
            <p className="mt-2.5 text-sm text-black/70">
              Filter by category, city, or search artists, venues, and experiences.
            </p>
            <div className="mt-5 lg:hidden">
              <MobileSearch />
            </div>
          </div>
        </section>
      )}

      {/* 3. Interactive Category Filter Bar */}
      <section className="sticky top-[61px] z-30 border-b border-black/8 bg-white/95 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="no-scrollbar -mr-4 flex items-center gap-2 overflow-x-auto pr-4 sm:-mr-6 sm:pr-6 lg:mr-0 lg:flex-wrap lg:pr-0">
            <button
              type="button"
              onClick={() => handleCategoryChange('all')}
              className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition ${
                selectedCategory === 'all'
                  ? 'bg-[#fb6107] text-white shadow-sm'
                  : 'border border-black/10 bg-[#F9F8F6] text-black hover:border-[#fb6107]/40'
              }`}
            >
              All Events
            </button>
            {categories.map((cat) => {
              const active = selectedCategory === cat.slug;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategoryChange(cat.slug)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition ${
                    active
                      ? 'bg-[#5c8001] text-white shadow-sm'
                      : 'border border-black/10 bg-[#F9F8F6] text-black hover:border-[#7cb518] hover:bg-white'
                  }`}
                >
                  <CategoryIcon name={cat.icon} className="h-3.5 w-3.5" />
                  {cat.name}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. Featured Events */}
      {!exploreMode && !onlineOnlyCity && selectedCategory === 'all' && !searchQuery && (
        <FeaturedEvents
          events={featuredEvents}
          totalCount={allFeatured.length}
          onViewAll={clearQuickFilters}
        />
      )}

      {/* 4A. Trending Near You (Horizontal Scroll Cards) */}
      {!exploreMode &&
        !onlineOnlyCity &&
        selectedCategory === 'all' &&
        !searchQuery &&
        trendingEvents.length > 0 && (
          <section className="bg-white py-12">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <div className="mb-6 flex items-end justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fbb02d]/20 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-black">
                    <TrendingUp className="h-3 w-3 text-[#fb6107]" aria-hidden="true" />
                    Selling quickly
                  </span>
                  <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-black sm:text-3xl">
                    <Underlined>Trending</Underlined> Near{' '}
                    {selectedCity === 'All Cities' ? 'You' : selectedCity}
                  </h2>
                </div>
                <Link
                  to="/explore"
                  className="hidden sm:inline-flex items-center gap-1 text-sm font-bold text-[#fb6107] hover:underline"
                >
                  View all
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="no-scrollbar flex gap-5 overflow-x-auto pb-4">
                {trendingEvents.map((ev) => (
                  <EventCard key={ev.id} event={ev} variant="horizontal" />
                ))}
              </div>
            </div>
          </section>
        )}

      {/* 4B. All Upcoming Events Grid */}
      <section id="upcoming-events" className="scroll-mt-24 bg-[#F9F8F6] py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight text-black sm:text-3xl">
                {selectedCategory === 'all' ? (
                  featuredOnly ? (
                    <>
                      All Featured <Underlined>Events</Underlined>
                    </>
                  ) : (
                    <>
                      All Upcoming <Underlined>Events</Underlined>
                    </>
                  )
                ) : (
                  categories.find((c) => c.slug === selectedCategory)?.name || 'Events'
                )}
              </h2>
              <p className="mt-2.5 text-sm text-black/65">
                {filteredEvents.length} {filteredEvents.length === 1 ? 'experience' : 'experiences'}{' '}
                found
                {selectedCity !== 'All Cities' ? ` in ${selectedCity}` : ''}
                {searchQuery ? ` matching "${searchQuery}"` : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {hasFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-full border border-black/15 bg-white px-4 py-2 text-xs font-bold text-black transition hover:border-[#fb6107] hover:text-[#fb6107]"
                >
                  Reset all filters
                </button>
              )}
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-black/50" aria-hidden="true" />
                <select
                  aria-label="Sort events"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="rounded-full border border-black/15 bg-white px-3.5 py-2 text-xs font-bold text-black focus:border-[#fb6107] focus:outline-none"
                >
                  <option value="date-asc">Sort: Soonest First</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                </select>
              </div>
            </div>
          </div>

          <div
            role="group"
            aria-label="Filter events"
            className="no-scrollbar -mx-4 mb-7 mt-4 flex items-center gap-2 overflow-x-auto px-4 py-1.5 sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-wrap lg:px-0"
          >
            <DateFilterChips value={dateFilter} onChange={setDateFilter} />
            <span className="mx-1 h-5 w-px shrink-0 bg-black/15" aria-hidden="true" />
            <button
              type="button"
              aria-pressed={featuredOnly}
              onClick={toggleFeatured}
              className={chipClass(featuredOnly)}
            >
              <Star className="h-3.5 w-3.5" aria-hidden="true" />
              Featured
            </button>
            <button
              type="button"
              aria-pressed={freeOnly}
              onClick={() => setFreeOnly((on) => !on)}
              className={chipClass(freeOnly)}
            >
              Free
            </button>
            <button
              type="button"
              aria-pressed={onlineOnly}
              onClick={() => setOnlineOnly((on) => !on)}
              className={chipClass(onlineOnly)}
            >
              Online
            </button>
          </div>

          {onlineOnlyCity && (
            <div className="mb-7 flex flex-col gap-4 rounded-[20px] border border-[#fbb02d]/50 bg-[#FFF8EC] p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-base font-extrabold text-black">
                  No in-person events in {selectedCity} yet
                </h3>
                <p className="mt-1 text-sm text-black/75">
                  You can join these online events from anywhere, or be the first to host here.
                </p>
              </div>
              <Link
                to="/host"
                className="shrink-0 rounded-full bg-[#fb6107] px-5 py-2.5 text-center text-sm font-bold text-white hover:bg-[#e15403]"
              >
                Host in {selectedCity}
              </Link>
            </div>
          )}

          {isLoadingEvents && filteredEvents.length === 0 ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-80 animate-pulse rounded-[22px] border border-black/5 bg-white"
                />
              ))}
            </div>
          ) : filteredEvents.length === 0 ? (
            <div className="rounded-[24px] border border-black/10 bg-white p-12 text-center shadow-editorial">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f3de2c]/30 text-[#fb6107]">
                <Calendar className="h-7 w-7" />
              </div>
              <h3 className="mt-4 text-xl font-extrabold text-black">
                No matching events right now
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm text-black/65">
                Try a wider date range, another city or a different search, or host your own event.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-full bg-[#fb6107] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#e15403]"
                >
                  Show All Events
                </button>
                <Link
                  to="/host"
                  className="rounded-full border border-black/15 bg-white px-5 py-2.5 text-sm font-bold text-black hover:border-[#5c8001]"
                >
                  Host an Event
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {visibleEvents.map((ev) => (
                  <EventCard key={ev.id} event={ev} variant="grid" />
                ))}
              </div>
              {filteredEvents.length > PAGE_SIZE && (
                <div className="mt-10 flex flex-col items-center gap-3">
                  <p className="text-xs font-semibold text-black/60" aria-live="polite">
                    Showing {visibleEvents.length} of {filteredEvents.length} events
                  </p>
                  {visibleEvents.length < filteredEvents.length && (
                    <button
                      type="button"
                      onClick={() => setPaging({ key: filterKey, count: visibleCount + PAGE_SIZE })}
                      className="rounded-full border border-black/15 bg-white px-6 py-3 text-sm font-bold text-black transition hover:border-[#fb6107] hover:text-[#fb6107]"
                    >
                      Load more events
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* 5. Organizer Promo Banner */}
      <section className="bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-[28px] border border-black/10 bg-gradient-to-br from-[#FFF9F2] via-[#FFFDF8] to-[#F4F9EA] p-8 shadow-editorial sm:p-12">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#7cb518]/15 px-3 py-1 text-xs font-extrabold text-[#5c8001]">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#7cb518]" />
                  Pingvite For Organizers
                </span>
                <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-black sm:text-4xl">
                  Launch tickets & custom invitations in under 5 minutes.
                </h2>
                <p className="mt-3 max-w-xl text-base leading-relaxed text-black/75">
                  Whether it&apos;s an intimate 25-seat supper club in Mumbai or a 500-person summit
                  in Dubai, Pingvite gives you multi-tier ticketing, live QR check-in, and a
                  built-in invitation studio—all in one sunlit workspace.
                </p>

                <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {[
                    { title: 'Zero Setup Hassle', desc: 'Publish in minutes in INR or AED' },
                    { title: 'Invitation Studio', desc: 'Ready templates & live RSVP links' },
                    { title: 'Instant QR Passes', desc: 'Real-time sales & attendee check-in' },
                  ].map((item) => (
                    <div
                      key={item.title}
                      className="rounded-2xl border border-black/8 bg-white/90 p-3.5"
                    >
                      <div className="text-sm font-extrabold text-black">{item.title}</div>
                      <div className="mt-0.5 text-xs text-black/65">{item.desc}</div>
                    </div>
                  ))}
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <Link
                    to="/host"
                    className="inline-flex items-center gap-2 rounded-full bg-[#fb6107] px-7 py-3.5 text-sm font-extrabold text-white shadow-md transition hover:bg-[#e15403]"
                  >
                    Get Started For Free
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/invitations"
                    className="inline-flex items-center gap-2 rounded-full border border-black/15 bg-white px-6 py-3.5 text-sm font-bold text-black transition hover:border-[#fb6107]"
                  >
                    Explore Invitation Templates
                  </Link>
                </div>
              </div>

              {/* Right Visual Card */}
              <div className="lg:col-span-5">
                <div className="rounded-[24px] border border-black/10 bg-white p-6 shadow-editorial">
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-[#f3de2c] px-3 py-1 text-[11px] font-extrabold text-black">
                      All-In-One Toolkit
                    </span>
                    <span className="text-xs font-bold text-[#5c8001]">Live Preview</span>
                  </div>
                  <div className="mt-5 space-y-3">
                    <div className="flex items-center justify-between rounded-2xl bg-[#F9F8F6] p-3.5">
                      <div>
                        <div className="text-xs font-bold text-black/55">Ticket Sales</div>
                        <div className="text-lg font-extrabold text-black">
                          ₹1,48,200 · 184 sold
                        </div>
                      </div>
                      <span className="rounded-full bg-[#7cb518]/15 px-2.5 py-1 text-xs font-extrabold text-[#5c8001]">
                        +24% today
                      </span>
                    </div>
                    <div className="rounded-2xl border-2 border-dashed border-[#fb6107]/40 bg-[#FFF9F4] p-4">
                      <div className="text-xs font-extrabold uppercase tracking-wider text-[#fb6107]">
                        Built-In Invitation Card
                      </div>
                      <div className="mt-1 text-base font-extrabold text-black">
                        Golden Hour Courtyard Jazz
                      </div>
                      <div className="mt-1 text-xs text-black/65">
                        48 confirmed RSVPs · Shareable link ready
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
