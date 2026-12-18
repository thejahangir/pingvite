import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Globe, Search, X } from 'lucide-react';
import { CITIES, CITY_GROUPS } from '../data/cities';
import type { EventDTO } from '../types/pingvite';
import { CityLandmark } from './CityLandmark';

const ALL = 'All Cities';
const POPULAR = [
  'Mumbai',
  'Delhi',
  'Bengaluru',
  'Hyderabad',
  'Dubai',
  'Abu Dhabi',
  'Riyadh',
  'Doha',
];

const countLabel = (count: number) => `${count} ${count === 1 ? 'event' : 'events'}`;

interface CityMenuProps {
  events: EventDTO[];
  selected: string;
  onSelect: (city: string) => void;
  onClose: () => void;
  /** "closed" while the menu animates away. */
  state?: 'open' | 'closed';
}

/** City picker: a mega menu on desktop and a full-screen sheet on smaller screens. */
export const CityMenu: React.FC<CityMenuProps> = ({
  events,
  selected,
  onSelect,
  onClose,
  state = 'open',
}) => {
  const [query, setQuery] = useState('');
  const panelRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const isDesktop = window.matchMedia('(min-width: 1024px)').matches;
    const returnFocusTo = document.activeElement as HTMLElement | null;
    // On phones, focusing the search box would cover the cities with a keyboard.
    if (isDesktop) searchRef.current?.focus();
    else panelRef.current?.focus();

    const previousOverflow = document.body.style.overflow;
    if (!isDesktop) document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      returnFocusTo?.focus({ preventScroll: true });
    };
  }, [onClose]);

  const { counts, total } = useMemo(() => {
    const now = Date.now();
    const upcoming = events.filter((e) => new Date(e.endTime).getTime() >= now);
    const byCity = new Map<string, number>();
    for (const event of upcoming) {
      if (!event.isOnline) byCity.set(event.city, (byCity.get(event.city) ?? 0) + 1);
    }
    return { counts: byCity, total: upcoming.length };
  }, [events]);

  const q = query.trim().toLowerCase();
  const matches = useMemo(() => {
    if (!q) return [];
    const found = CITIES.filter(
      (c) =>
        c.name !== ALL && `${c.name} ${c.aliases ?? ''} ${c.regionLabel}`.toLowerCase().includes(q)
    );
    // Cities whose own name starts with the query come first.
    const rank = (name: string) => (name.toLowerCase().startsWith(q) ? 0 : 1);
    return found.sort((a, b) => rank(a.name) - rank(b.name));
  }, [q]);

  const cityRow = (name: string, detail?: string) => {
    const count = counts.get(name) ?? 0;
    const active = name === selected;
    return (
      <button
        key={name}
        type="button"
        aria-current={active || undefined}
        onClick={() => onSelect(name)}
        className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1 text-left text-sm transition min-h-10 lg:min-h-[34px] ${
          active
            ? 'bg-[#fb6107]/10 font-bold text-rust'
            : count > 0
              ? 'font-bold text-black hover:bg-[#fb6107]/10'
              : 'font-medium text-black/70 hover:bg-[#fb6107]/10 hover:text-black'
        }`}
      >
        <span className="min-w-0">
          {/* Soft hyphen: where the one very long name may wrap. */}
          <span className="block">{name.replace('anantha', 'anantha\u00AD')}</span>
          {detail && <span className="block text-xs font-normal text-black/60">{detail}</span>}
        </span>
        {active ? (
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
        ) : (
          count > 0 && (
            <span
              className="shrink-0 rounded-full bg-[#7cb518]/20 px-2 py-0.5 text-[11px] font-extrabold text-olive-deep"
              aria-label={countLabel(count)}
            >
              {count}
            </span>
          )
        )}
      </button>
    );
  };

  const groupHeading = (label: string) => (
    <h3 className="mb-1 px-2 text-xs font-extrabold text-black">{label}</h3>
  );

  const indiaGroups = CITY_GROUPS.filter((g) => g.area === 'India');
  const gulf = CITY_GROUPS.filter((g) => g.area === 'Middle East');
  const multiCity = gulf.filter((g) => g.cities.length > 1);
  const singleCity = gulf.filter((g) => g.cities.length === 1);

  return (
    <>
      <div
        data-state={state}
        className="motion-fade no-print fixed inset-0 z-[39] hidden bg-ink/30 lg:block"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-label="Choose your city"
        tabIndex={-1}
        data-state={state}
        className="motion-drop no-print fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-white focus:outline-none lg:bottom-auto lg:top-[65px] lg:z-[41] lg:max-h-[calc(100vh-85px)] lg:rounded-b-[28px] lg:shadow-2xl"
      >
        <div className="mx-auto max-w-7xl px-4 pb-8 sm:px-6 lg:px-8 lg:pb-7">
          {/* Search */}
          <div className="sticky top-0 z-10 -mx-4 bg-white px-4 pb-3 pt-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 lg:pt-6">
            <div className="mb-3 flex items-center justify-between lg:hidden">
              <h2 className="text-xl font-extrabold text-black">Choose your city</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close city menu"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-black/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <form
                role="search"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (matches[0]) onSelect(matches[0].name);
                }}
                className="flex flex-1 items-center rounded-full border border-black/15 bg-cream px-4 py-2.5 focus-within:border-[#fb6107] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#fb6107]/15"
              >
                <Search className="mr-2.5 h-4 w-4 shrink-0 text-black/50" aria-hidden="true" />
                <input
                  ref={searchRef}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search for your city"
                  aria-label="Search for your city"
                  className="w-full bg-transparent text-base text-black placeholder:text-black/55 focus:outline-none lg:text-sm"
                />
              </form>
              <button
                type="button"
                aria-current={selected === ALL || undefined}
                onClick={() => onSelect(ALL)}
                className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-full border px-5 py-2.5 text-sm font-bold transition ${
                  selected === ALL
                    ? 'border-black bg-black text-white'
                    : 'border-black/15 bg-white text-black hover:border-[#fb6107] hover:text-rust'
                }`}
              >
                <Globe className="h-4 w-4" aria-hidden="true" />
                All cities · {countLabel(total)}
              </button>
            </div>
          </div>

          {q ? (
            <div className="min-h-[240px] pt-2" aria-live="polite">
              {matches.length > 0 ? (
                <div className="grid grid-cols-1 gap-1 sm:grid-cols-2 lg:grid-cols-4">
                  {matches.map((c) => cityRow(c.name, c.regionLabel))}
                </div>
              ) : (
                <div className="py-10 text-center">
                  <p className="text-lg font-extrabold text-black">
                    We&apos;re not in “{query.trim()}” yet
                  </p>
                  <p className="mt-1 text-sm text-black/70">
                    Check the spelling, or browse events in all cities.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Popular cities */}
              <div className="grid grid-cols-2 gap-2.5 pt-2 sm:grid-cols-4 lg:grid-cols-8 lg:gap-3">
                {POPULAR.map((name) => {
                  const active = name === selected;
                  const count = counts.get(name) ?? 0;
                  return (
                    <button
                      key={name}
                      type="button"
                      aria-current={active || undefined}
                      onClick={() => onSelect(name)}
                      className={`group flex flex-col items-center rounded-2xl border px-2 pb-3 pt-3.5 text-center transition ${
                        active
                          ? 'border-[#fb6107] bg-warm text-[#fb6107]'
                          : 'border-transparent bg-cream text-black/85 hover:border-[#fb6107]/50 hover:bg-warm hover:text-[#fb6107]'
                      }`}
                    >
                      <CityLandmark
                        city={name}
                        className="h-14 w-auto transition-transform duration-200 group-hover:-translate-y-0.5"
                      />
                      <span className="mt-2 text-sm font-extrabold text-black">{name}</span>
                      <span className="text-xs font-medium text-black/65">
                        {count > 0 ? countLabel(count) : 'No events yet'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Every city, by region */}
              <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[4fr_3fr]">
                <section aria-label="India">
                  <h2 className="mb-3 px-2 text-lg font-extrabold text-black">India</h2>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4">
                    {indiaGroups.map((group) => (
                      <div key={group.label}>
                        {groupHeading(group.label)}
                        {group.cities.map(([name]) => cityRow(name))}
                      </div>
                    ))}
                  </div>
                </section>
                <section
                  aria-label="Middle East"
                  className="-mx-2 rounded-[20px] bg-warm p-4 lg:mx-0 lg:-mt-2 lg:pt-2"
                >
                  <h2 className="mb-3 px-2 text-lg font-extrabold text-black">Middle East</h2>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3">
                    {multiCity.map((group) => (
                      <div key={group.label}>
                        {groupHeading(group.label)}
                        {group.cities.map(([name]) => cityRow(name))}
                      </div>
                    ))}
                    <div className="col-span-2 sm:col-span-1">
                      {groupHeading('More countries')}
                      <div className="grid grid-cols-2 gap-x-4 sm:grid-cols-1">
                        {singleCity.map((group) => cityRow(group.cities[0][0], group.label))}
                      </div>
                    </div>
                  </div>
                </section>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
};
