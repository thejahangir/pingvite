import React, { useEffect, useMemo, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  BadgeCheck,
  LayoutGrid,
  Map as MapIcon,
  Calendar,
  Lock,
  SlidersHorizontal,
  Star,
  Zap,
} from 'lucide-react';
import { usePingvite } from '../context/PingviteContext';
import { CategoryIcon } from '../components/CategoryIcon';
import { chipClass, DateFilterChips } from '../components/DateFilterChips';
import { EventCard } from '../components/EventCard';
import { Underlined } from '../components/BrushStroke';
import { FeaturedEvents } from '../components/FeaturedEvents';
import { CityMap, type MapWindow } from '../components/CityMap';
import { HeroBanner } from '../components/HeroBanner';
import { MobileHero } from '../components/MobileHero';
import { useIsDesktop } from '../lib/useMediaQuery';
import { CreatePlansBanner } from '../components/CreatePlansBanner';
import { CategoryRail } from '../components/CategoryTiles';
import { EventGridSkeleton } from '../components/Skeleton';
import { MobileSearch } from '../components/MobileSearch';
import { FilterSheet, SORTS } from '../components/FilterSheet';
import { RecentlyViewed } from '../components/RecentlyViewed';
import { isThisWeekend } from '../lib/when';
import { CITY_COORDS } from '../data/mapShapes';
// On hold, see ON HOLD below:
// import { PlanOuting } from '../components/PlanOuting';
// import { WeekendTimeline } from '../components/WeekendTimeline';
import { dateFilterToParam, matchesDateFilter, parseDateFilter } from '../lib/dateFilter';
import { getAvailability, getLowestPrice } from '../lib/format';
import type { EventDTO } from '../types/pingvite';
import { Select } from '../components/Select';
import { trackFeature } from '../lib/track';

type SortOption = 'date-asc' | 'price-asc' | 'price-desc';
const parseSort = (value: string | null): SortOption =>
  value === 'price-asc' || value === 'price-desc' ? value : 'date-asc';

/** Straight-line distance between two cities, in kilometres. */
function cityDistanceKm(a: string, b: string): number {
  const [lon1, lat1] = CITY_COORDS[a];
  const [lon2, lat2] = CITY_COORDS[b];
  const rad = Math.PI / 180;
  const h =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lon2 - lon1) * rad) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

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
    user,
  } = usePingvite();
  const isDesktop = useIsDesktop();
  const [searchParams, setSearchParams] = useSearchParams();

  // Filters live in the URL, so they survive Back, a reload and a shared link.
  const selectedCategory = searchParams.get('category') || 'all';
  const sortBy = parseSort(searchParams.get('sort'));
  const dateParam = searchParams.get('date');
  const dateFilter = useMemo(() => parseDateFilter(dateParam), [dateParam]);
  const featuredOnly = searchParams.get('featured') === '1';
  const freeOnly = searchParams.get('free') === '1';
  const onlineOnly = searchParams.get('online') === '1';
  const visibleCount = Math.max(PAGE_SIZE, Math.floor(Number(searchParams.get('show'))) || 0);

  /** Sets one filter, or clears it with null. A new filter starts from the first page. */
  const setFilter = (name: string, value: string | null) => {
    // Read the address bar, not searchParams, so quick clicks in a row all count.
    const params = new URLSearchParams(window.location.search);
    if (value === null) params.delete(name);
    else params.set(name, value);
    if (name !== 'show') params.delete('show');
    setSearchParams(params, { replace: true });
  };

  // Explore has a map view; a search always shows the list.
  const mapView = exploreMode && searchParams.get('view') === 'map' && !searchQuery;

  /** Switches between the list and the map. Back returns to the other one. */
  const setView = (map: boolean) => {
    if (map) trackFeature('map_view');
    const params = new URLSearchParams(window.location.search);
    if (map) params.set('view', 'map');
    else params.delete('view');
    params.delete('show');
    setSearchParams(params);
  };

  /** "See all" on the map: the list for that city and time. */
  const showCityFromMap = (city: string, when: MapWindow) => {
    const params = new URLSearchParams(window.location.search);
    params.delete('view');
    params.delete('show');
    if (when === 'soon') params.delete('date');
    else params.set('date', when === 'tonight' ? 'today' : 'weekend');
    setSelectedCity(city);
    setSearchParams(params);
  };

  // City and search are shared with the top bar; changing them also starts from the first page.
  const cityAndSearch = JSON.stringify([selectedCity, searchQuery]);
  const lastCityAndSearch = useRef(cityAndSearch);
  useEffect(() => {
    if (lastCityAndSearch.current === cityAndSearch) return;
    lastCityAndSearch.current = cityAndSearch;
    if (searchParams.has('show')) setFilter('show', null);
  });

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

  // The hero and Featured show different events.
  // The banner leads with what is on today, then this weekend from Thursday, then featured picks.
  const heroPlan = useMemo(() => {
    const now = new Date();
    const open = (list: EventDTO[]) =>
      list.filter((e) => new Date(e.endTime) > now && getAvailability(e) !== 'sold-out');
    const pool = open(cityFiltered).length > 0 ? open(cityFiltered) : open(events);
    const today = pool.filter((e) => matchesDateFilter(e, 'today', now)).sort(byStartTime);
    const weekendSoon = [4, 5, 6, 0].includes(now.getDay());
    const weekend = weekendSoon ? pool.filter((e) => isThisWeekend(e, now)).sort(byStartTime) : [];
    const featured = pool
      .slice()
      .sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured) || byStartTime(a, b));
    const ordered = [...new Set([...today, ...weekend, ...featured])];
    const picks = ordered.slice(0, 3);
    const place = selectedCity === 'All Cities' ? '' : ` in ${selectedCity}`;
    const moment =
      today.length > 0
        ? {
            label: `${now.getHours() >= 16 ? 'Tonight' : 'Today'}${place}`,
            count: today.length,
            date: 'today',
          }
        : weekend.length > 0
          ? { label: `This weekend${place}`, count: weekend.length, date: 'weekend' }
          : null;
    // Phones swipe through a few more.
    return { events: picks, more: ordered.slice(0, 8), moment };
  }, [events, cityFiltered, selectedCity]);
  const heroEvents = heroPlan.events;

  // Upcoming events in each category for the chosen city, for the category grid on phones.
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const e of cityFiltered) counts[e.category.slug] = (counts[e.category.slug] ?? 0) + 1;
    return counts;
  }, [cityFiltered]);

  // ON HOLD: used by "Plan my outing".
  // const citiesWithEvents = useMemo(() => {
  //   const now = Date.now();
  //   const upcoming = events.filter((e) => !e.isOnline && new Date(e.endTime).getTime() >= now);
  //   return [...new Set(upcoming.map((e) => e.city))].sort();
  // }, [events]);

  const liveCityCount = new Set(cityFiltered.filter((e) => !e.isOnline).map((e) => e.city)).size;
  // The chosen city has nothing in person yet, so only online events are left.
  const onlineOnlyCity = selectedCity !== 'All Cities' && liveCityCount === 0;

  // Always FEATURED_MAX picks: events marked featured first, then the soonest other upcoming
  // events in the city, so the section and "View all" stay full where few are marked.
  const allFeatured = useMemo(() => {
    const open = cityFiltered.filter((e) => getAvailability(e) !== 'sold-out').sort(byStartTime);
    const marked = open.filter((e) => e.isFeatured);
    const others = open.filter((e) => !e.isFeatured);
    return [...marked, ...others].slice(0, FEATURED_MAX);
  }, [cityFiltered]);

  const featuredEvents = useMemo(() => {
    // Prefer events the hero isn't showing, then top up with the hero's own, so the section
    // keeps its shape (one big card, the rest stacked beside it) instead of one lone card.
    const notInHero = allFeatured.filter((e) => !heroEvents.includes(e));
    const inHero = allFeatured.filter((e) => heroEvents.includes(e));
    return [...notInHero, ...inHero].slice(0, FEATURED_ON_HOME);
  }, [allFeatured, heroEvents]);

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

  const hasFilters =
    selectedCategory !== 'all' ||
    dateFilter !== 'any' ||
    featuredOnly ||
    freeOnly ||
    onlineOnly ||
    searchQuery !== '' ||
    selectedCity !== 'All Cities';
  const visibleEvents = filteredEvents.slice(0, visibleCount);

  /** Clears what the phone filter sheet sets, keeping the city, category and search. */
  const clearSheetFilters = () => {
    const params = new URLSearchParams(window.location.search);
    for (const name of ['category', 'date', 'featured', 'free', 'online', 'sort', 'show'])
      params.delete(name);
    setSearchParams(params, { replace: true });
  };

  // A city with little on gets pointed to the nearest cities that have more.
  const nearbyCities = useMemo(() => {
    if (!CITY_COORDS[selectedCity] || searchQuery) return [];
    const now = Date.now();
    const counts = new Map<string, number>();
    for (const e of events) {
      if (e.isOnline || new Date(e.endTime).getTime() < now || !CITY_COORDS[e.city]) continue;
      counts.set(e.city, (counts.get(e.city) ?? 0) + 1);
    }
    if ((counts.get(selectedCity) ?? 0) >= 4) return [];
    return [...counts]
      .filter(([city]) => city !== selectedCity)
      .map(([city, count]) => ({ city, count, km: cityDistanceKm(selectedCity, city) }))
      .filter((c) => c.km <= 1500)
      .sort((a, b) => a.km - b.km)
      .slice(0, 3);
  }, [events, selectedCity, searchQuery]);

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCity('All Cities');
    setSearchParams({}, { replace: true });
  };

  return (
    <div className="min-h-screen bg-white text-black">
      {/* 1. Editorial Hero Section (Hidden when in compact /explore mode or slimmed down) */}
      {!exploreMode ? (
        <>
          {(() => {
            const moment = heroPlan.moment
              ? {
                  label: heroPlan.moment.label,
                  count: heroPlan.moment.count,
                  onShow: () => {
                    setFilter('date', heroPlan.moment!.date);
                    requestAnimationFrame(() =>
                      document.getElementById('upcoming-events')?.scrollIntoView()
                    );
                  },
                }
              : undefined;
            // One or the other, so phones never download the desktop banner's big photos.
            return isDesktop ? (
              <HeroBanner
                events={heroEvents}
                moment={moment}
                eventCount={cityFiltered.length}
                cityCount={liveCityCount}
                loading={isLoadingEvents}
              />
            ) : (
              <MobileHero
                events={heroPlan.more}
                city={selectedCity}
                firstName={user?.name.split(' ')[0]}
                moment={moment}
                loading={isLoadingEvents}
              />
            );
          })()}

          <RecentlyViewed events={events} />

          {/* 2. Compact Trust Strip (desktop only) */}
          <div className="hidden border-b border-black/8 bg-limewash lg:block">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
              <div className="flex flex-wrap items-center justify-center gap-6 text-xs font-bold text-black sm:text-sm">
                <span className="inline-flex items-center gap-2">
                  <BadgeCheck className="h-4 w-4 text-[#7cb518]" />
                  <span>
                    <span className="text-olive">Trusted Organizers</span> · Verified hosts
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

          {/* ON HOLD: "Plan my outing", until we decide whether to keep it.
          <PlanOuting
            events={cityFiltered}
            cities={citiesWithEvents}
            city={selectedCity}
            onCityChange={setSelectedCity}
          />
          */}
        </>
      ) : (
        <section className="border-b border-black/8 bg-cream py-8">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="text-3xl font-extrabold tracking-tight text-black">
                  Explore <Underlined>Events</Underlined>{' '}
                  {selectedCity !== 'All Cities' && !mapView ? `in ${selectedCity}` : ''}
                </h1>
                <p className="mt-2.5 text-sm text-black/70">
                  {mapView
                    ? 'See what is on across our cities, then pick one to browse.'
                    : 'Filter by category, city, or search artists, venues, and experiences.'}
                </p>
              </div>
              <div
                role="group"
                aria-label="View"
                className="flex rounded-full bg-white p-1 shadow-sm ring-1 ring-black/10"
              >
                {[
                  { map: false, label: 'List', Icon: LayoutGrid },
                  { map: true, label: 'Map', Icon: MapIcon },
                ].map(({ map, label, Icon }) => (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={mapView === map}
                    onClick={() => mapView !== map && setView(map)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
                      mapView === map ? 'bg-black text-white' : 'text-black/70 hover:text-black'
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-5 lg:hidden">
              <MobileSearch />
            </div>
          </div>
        </section>
      )}

      {mapView ? (
        <CityMap
          events={events}
          selectedCity={selectedCity}
          onShowCity={showCityFromMap}
          className="bg-white py-8"
        />
      ) : (
        <>
          {/* 3. Categories: tiles on phones and tablets, a sticky chip row on desktop */}
          <CategoryRail
            categories={categories}
            selected={selectedCategory}
            onSelect={(slug) => setFilter('category', slug)}
            counts={categoryCounts}
            total={cityFiltered.length}
          />
          <section className="sticky top-[61px] z-30 hidden border-b border-black/8 bg-white/95 backdrop-blur-md lg:block">
            <div className="mx-auto max-w-7xl px-4 py-3.5 sm:px-6 lg:px-8">
              <div className="no-scrollbar -mr-4 flex items-center gap-2 overflow-x-auto pr-4 sm:-mr-6 sm:pr-6 lg:mr-0 lg:flex-wrap lg:pr-0">
                <button
                  type="button"
                  onClick={() => setFilter('category', null)}
                  className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition ${
                    selectedCategory === 'all'
                      ? 'bg-[#fb6107] text-snow shadow-sm'
                      : 'border border-black/10 bg-cream text-black hover:border-[#fb6107]/40'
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
                      onClick={() => setFilter('category', cat.slug)}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition ${
                        active
                          ? 'bg-olive text-white shadow-sm'
                          : 'border border-black/10 bg-cream text-black hover:border-[#7cb518] hover:bg-white'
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
              stories={allFeatured}
              loading={isLoadingEvents}
            />
          )}

          {/* ON HOLD: "Your weekend", until we decide whether to keep it.
      {!exploreMode && !onlineOnlyCity && selectedCategory === 'all' && !searchQuery && (
        <WeekendTimeline events={cityFiltered} city={selectedCity} />
      )}
      */}

          {/* 4B. All Upcoming Events Grid */}
          <section id="upcoming-events" className="scroll-mt-24 bg-cream py-12">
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
                    {filteredEvents.length}{' '}
                    {filteredEvents.length === 1 ? 'experience' : 'experiences'} found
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
                  <div className="hidden items-center gap-2 lg:flex">
                    <SlidersHorizontal className="h-4 w-4 text-black/50" aria-hidden="true" />
                    <Select
                      aria-label="Sort events"
                      variant="pill"
                      prefix="Sort:"
                      align="right"
                      value={sortBy}
                      onChange={(v) => setFilter('sort', v === 'date-asc' ? null : v)}
                      options={SORTS.map((s) => ({ value: s.id, label: s.label }))}
                    />
                  </div>
                </div>
              </div>

              <div
                role="group"
                aria-label="Filter events"
                className="mb-7 mt-4 hidden flex-wrap items-center gap-2 py-1.5 lg:flex"
              >
                <DateFilterChips
                  value={dateFilter}
                  onChange={(value) => setFilter('date', dateFilterToParam(value))}
                />
                <span className="mx-1 h-5 w-px shrink-0 bg-black/15" aria-hidden="true" />
                <button
                  type="button"
                  aria-pressed={featuredOnly}
                  onClick={() => setFilter('featured', featuredOnly ? null : '1')}
                  className={chipClass(featuredOnly)}
                >
                  <Star className="h-3.5 w-3.5" aria-hidden="true" />
                  Featured
                </button>
                <button
                  type="button"
                  aria-pressed={freeOnly}
                  onClick={() => setFilter('free', freeOnly ? null : '1')}
                  className={chipClass(freeOnly)}
                >
                  Free
                </button>
                <button
                  type="button"
                  aria-pressed={onlineOnly}
                  onClick={() => setFilter('online', onlineOnly ? null : '1')}
                  className={chipClass(onlineOnly)}
                >
                  Online
                </button>
              </div>

              <FilterSheet
                dateFilter={dateFilter}
                featuredOnly={featuredOnly}
                freeOnly={freeOnly}
                onlineOnly={onlineOnly}
                sortBy={sortBy}
                categories={categories}
                selectedCategory={selectedCategory}
                resultCount={filteredEvents.length}
                setFilter={setFilter}
                onDateChange={(value) => setFilter('date', dateFilterToParam(value))}
                onReset={clearSheetFilters}
              />

              {nearbyCities.length > 0 && (
                <div className="mb-7 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[20px] border border-black/8 bg-white px-4 py-3.5 text-sm">
                  <span className="font-bold text-black">
                    Not much on in {selectedCity} yet. Nearby:
                  </span>
                  {nearbyCities.map((c) => (
                    <button
                      key={c.city}
                      type="button"
                      onClick={() => setSelectedCity(c.city)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-black/12 bg-cream px-3 py-1.5 text-xs font-bold text-black transition hover:border-[#fb6107] hover:text-rust"
                    >
                      {c.city}
                      <span className="font-medium text-black/55">
                        {c.count} {c.count === 1 ? 'event' : 'events'} ·{' '}
                        {c.km < 50 ? 'next door' : `${Math.round(c.km / 10) * 10} km`}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {onlineOnlyCity && (
                <div className="mb-7 flex flex-col gap-4 rounded-[20px] border border-[#fbb02d]/50 bg-warm p-5 sm:flex-row sm:items-center sm:justify-between">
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
                    className="shrink-0 rounded-full bg-[#fb6107] px-5 py-2.5 text-center text-sm font-bold text-snow hover:bg-[#e15403]"
                  >
                    Host in {selectedCity}
                  </Link>
                </div>
              )}

              {isLoadingEvents ? (
                <EventGridSkeleton />
              ) : filteredEvents.length === 0 ? (
                <div className="rounded-[24px] border border-black/10 bg-white p-12 text-center shadow-editorial">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f3de2c]/30 text-[#fb6107]">
                    <Calendar className="h-7 w-7" />
                  </div>
                  <h3 className="mt-4 text-xl font-extrabold text-black">
                    No matching events right now
                  </h3>
                  <p className="mx-auto mt-2 max-w-md text-sm text-black/65">
                    Try a wider date range, another city or a different search, or host your own
                    event.
                  </p>
                  <div className="mt-6 flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="rounded-full bg-[#fb6107] px-5 py-2.5 text-sm font-bold text-snow hover:bg-[#e15403]"
                    >
                      Show All Events
                    </button>
                    <Link
                      to="/host"
                      className="rounded-full border border-black/15 bg-white px-5 py-2.5 text-sm font-bold text-black hover:border-olive"
                    >
                      Host an Event
                    </Link>
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {visibleEvents.map((ev) => (
                      <EventCard key={ev.id} event={ev} />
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
                          onClick={() => setFilter('show', String(visibleCount + PAGE_SIZE))}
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

          {/* 5. Make your own plans: an invite or a ticketed event */}
          <CreatePlansBanner />
        </>
      )}
    </div>
  );
};
