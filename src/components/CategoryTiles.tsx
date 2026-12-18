import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, LayoutGrid, X } from 'lucide-react';
import type { CategoryDTO } from '../types/pingvite';
import { CategoryIcon } from './CategoryIcon';

/**
 * Each category keeps its own colour wherever it shows, by its icon, so a
 * filter never repaints the others. Unknown icons get the brand tangerine.
 */
const TONES: Record<string, string> = {
  Music: '#fb6107',
  Briefcase: '#3f6e8c',
  Utensils: '#d98a00',
  Users: '#7c5cc4',
  HeartPulse: '#e0475b',
  Compass: '#5c8001',
  GraduationCap: '#2f7d8c',
  Globe: '#55838f',
};
const toneOf = (icon: string) => TONES[icon] ?? '#fb6107';

interface TilesProps {
  categories: CategoryDTO[];
  /** A category's slug, or 'all'. */
  selected: string;
  onSelect: (slug: string | null) => void;
}

/** One square, softly coloured icon tile with its name underneath. */
const Tile: React.FC<{
  label: string;
  active: boolean;
  tone?: string;
  icon: React.ReactNode;
  onClick: () => void;
  wide?: boolean;
}> = ({ label, active, tone, icon, onClick, wide }) => (
  <button
    type="button"
    aria-pressed={active}
    data-active={active || undefined}
    onClick={onClick}
    className={`group flex shrink-0 flex-col items-center gap-1.5 rounded-2xl pt-1 focus-visible:outline-none ${
      wide ? 'w-full' : 'w-[74px]'
    }`}
  >
    <span
      className={`flex h-[58px] w-[58px] items-center justify-center rounded-[20px] transition duration-200 group-focus-visible:ring-2 group-focus-visible:ring-black group-active:scale-95 motion-reduce:transition-none ${
        active
          ? '-translate-y-0.5 shadow-lg ring-2 ring-[#fb6107]/40 ring-offset-2 ring-offset-white'
          : ''
      }`}
      style={
        tone
          ? { backgroundColor: `${tone}1f`, color: tone }
          : { backgroundColor: 'rgb(var(--c-black) / 0.06)', color: 'rgb(var(--c-black))' }
      }
    >
      <span className="dark:brightness-[1.7]">{icon}</span>
    </span>
    <span
      className={`line-clamp-2 text-center text-[11px] font-bold leading-tight ${
        active ? 'text-[#e15403] dark:text-[#ff8a4c]' : 'text-black/70'
      }`}
    >
      {label}
    </span>
  </button>
);

/** "All" plus every category, as tiles. */
const TileSet: React.FC<TilesProps & { wide?: boolean }> = ({
  categories,
  selected,
  onSelect,
  wide,
}) => (
  <>
    <Tile
      label="All"
      active={selected === 'all'}
      icon={<LayoutGrid className="h-6 w-6" aria-hidden="true" />}
      onClick={() => onSelect(null)}
      wide={wide}
    />
    {categories.map((cat) => (
      <Tile
        key={cat.id}
        label={cat.name}
        active={selected === cat.slug}
        tone={toneOf(cat.icon)}
        icon={<CategoryIcon name={cat.icon} className="h-6 w-6" />}
        onClick={() => onSelect(cat.slug)}
        wide={wide}
      />
    ))}
  </>
);

/** A grid of tiles, for the Filters sheet. */
export const CategoryGrid: React.FC<TilesProps> = (props) => (
  <div className="grid grid-cols-3 gap-x-2 gap-y-4 sm:grid-cols-5">
    <TileSet {...props} wide />
  </div>
);

/** "Music & Art" → "Music", "Online Events" → "Online": short enough for a small tile. */
const shortName = (name: string) => name.split(' & ')[0].replace(/ Events$/, '');

const eventsLabel = (n: number) => `${n} ${n === 1 ? 'event' : 'events'}`;

type Size = 'big' | 'wide' | 'small';

/**
 * A bento grid of four columns: the busiest category gets a big tile, the
 * next three wide ones, the rest small ones, and "All" a dark wide tile.
 * Sixteen cells, no gaps, nothing to scroll sideways.
 */
const Bento: React.FC<TilesProps & { counts: Record<string, number>; total: number }> = ({
  categories,
  selected,
  onSelect,
  counts,
  total,
}) => {
  // Busiest first; ties keep the usual order, so the grid does not shuffle needlessly.
  const ranked = categories
    .map((cat, i) => ({ cat, i, n: counts[cat.slug] ?? 0 }))
    .sort((a, b) => b.n - a.n || a.i - b.i);
  const sizeOf = (rank: number): Size => (rank === 0 ? 'big' : rank <= 3 ? 'wide' : 'small');

  const ring = (active: boolean) =>
    active ? 'ring-2 ring-[#fb6107]/40 ring-offset-2 ring-offset-white' : 'ring-1 ring-black/[0.06]';

  return (
    <div className="grid grid-flow-row-dense auto-rows-[68px] grid-cols-4 gap-2 sm:auto-rows-[76px]">
      {ranked.map(({ cat, n }, rank) => {
        const size = sizeOf(rank);
        const tone = toneOf(cat.icon);
        const active = selected === cat.slug;
        return (
          <button
            key={cat.id}
            type="button"
            aria-pressed={active}
            aria-label={`${cat.name}, ${eventsLabel(n)}`}
            onClick={() => onSelect(cat.slug)}
            className={`group relative isolate overflow-hidden rounded-[18px] text-left transition duration-200 active:scale-[0.97] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black ${ring(active)} ${
              size === 'big'
                ? 'col-span-2 row-span-2 p-3.5'
                : size === 'wide'
                  ? 'col-span-2 p-2.5'
                  : 'p-2'
            }`}
            style={{ backgroundColor: `${tone}${active ? '33' : '1a'}` }}
          >
            {size === 'big' && (
              <>
                {/* A large faded icon in the corner, for character */}
                <span
                  className="absolute -bottom-5 -right-5 -z-10 rotate-[-14deg] opacity-[0.16] dark:brightness-[1.7]"
                  style={{ color: tone }}
                  aria-hidden="true"
                >
                  <CategoryIcon name={cat.icon} className="h-28 w-28" />
                </span>
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white shadow-sm dark:brightness-[1.7]"
                  style={{ color: tone }}
                >
                  <CategoryIcon name={cat.icon} className="h-5 w-5" />
                </span>
                <span className="absolute bottom-3.5 left-3.5 right-3.5">
                  <span className="block text-[15px] font-extrabold leading-tight text-black">
                    {cat.name}
                  </span>
                  <span className="mt-0.5 block text-[11px] font-bold text-black/55">
                    {n > 0 ? `${eventsLabel(n)} · most popular` : 'Nothing on yet'}
                  </span>
                </span>
              </>
            )}
            {size === 'wide' && (
              <span className="flex h-full items-center gap-2.5">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm dark:brightness-[1.7]"
                  style={{ color: tone }}
                >
                  <CategoryIcon name={cat.icon} className="h-[18px] w-[18px]" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-extrabold leading-tight text-black">
                    {shortName(cat.name)}
                  </span>
                  <span className="block text-[11px] font-bold text-black/50">
                    {eventsLabel(n)}
                  </span>
                </span>
              </span>
            )}
            {size === 'small' && (
              <span className="flex h-full flex-col justify-between">
                <span className="dark:brightness-[1.7]" style={{ color: tone }}>
                  <CategoryIcon name={cat.icon} className="h-[18px] w-[18px]" />
                </span>
                <span className="truncate text-[11px] font-extrabold leading-tight text-black">
                  {shortName(cat.name)}
                </span>
              </span>
            )}
          </button>
        );
      })}

      <button
        type="button"
        aria-pressed={selected === 'all'}
        aria-label={`All events, ${eventsLabel(total)}`}
        onClick={() => onSelect(null)}
        className={`relative col-span-2 flex items-center gap-2.5 overflow-hidden rounded-[18px] bg-gradient-to-br from-[#fb6107]/[0.16] to-[#fbb02d]/[0.2] p-2.5 text-left text-black transition duration-200 active:scale-[0.97] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black ${
          selected === 'all'
            ? 'ring-2 ring-[#fb6107]/40 ring-offset-2 ring-offset-white'
            : 'ring-1 ring-black/[0.06]'
        }`}
      >
        <span
          className="absolute inset-0 bg-[radial-gradient(70%_110%_at_100%_100%,rgba(251,97,7,0.18),transparent_70%)]"
          aria-hidden="true"
        />
        <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#fb6107] text-snow shadow-sm shadow-[#fb6107]/30">
          <LayoutGrid className="h-[18px] w-[18px]" aria-hidden="true" />
        </span>
        <span className="relative min-w-0">
          <span className="block text-[13px] font-extrabold leading-tight">All events</span>
          <span className="block text-[11px] font-bold text-black/55">{eventsLabel(total)}</span>
        </span>
      </button>
    </div>
  );
};

interface RailProps extends TilesProps {
  /** Upcoming events in each category, by slug, for the chosen city. */
  counts: Record<string, number>;
  total: number;
}

/**
 * Phones and tablets: every category at once, as a bento grid. Once it
 * scrolls away, a slim bar under the header shows the current choice and a
 * "Change" button that brings the grid back in a sheet.
 */
export const CategoryRail: React.FC<RailProps> = (props) => {
  const { categories, selected, onSelect } = props;
  const railRef = useRef<HTMLElement>(null);
  const sheetRef = useRef<HTMLDialogElement>(null);
  const [pinned, setPinned] = useState(false);

  // The slim bar shows only after the grid has gone up past the header.
  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    const observer = new IntersectionObserver(
      ([entry]) =>
        setPinned(!entry.isIntersecting && entry.boundingClientRect.top < window.innerHeight / 2),
      { rootMargin: '-64px 0px 0px 0px' }
    );
    observer.observe(rail);
    return () => observer.disconnect();
  }, []);

  const current = categories.find((c) => c.slug === selected);
  const closeSheet = () => sheetRef.current?.close();

  return (
    <>
      <section
        ref={railRef}
        aria-labelledby="mood-heading"
        className="border-b border-black/8 bg-white px-4 pb-5 pt-5 sm:px-6 lg:hidden"
      >
        <h2 id="mood-heading" className="mb-3 text-sm font-extrabold text-black">
          What are you in the mood for?
        </h2>
        <Bento {...props} />
      </section>

      {/* Slim bar once the grid is out of sight */}
      <div
        aria-hidden={!pinned}
        className={`fixed inset-x-0 top-16 z-30 border-b border-black/8 bg-white/95 backdrop-blur-md transition duration-300 motion-reduce:transition-none lg:hidden ${
          pinned ? 'visible translate-y-0 opacity-100' : 'invisible -translate-y-3 opacity-0'
        }`}
      >
        <div className="flex items-center justify-between gap-3 px-4 py-2 sm:px-6">
          <span className="flex min-w-0 items-center gap-2 text-sm font-extrabold text-black">
            {current ? (
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg dark:brightness-[1.7]"
                style={{
                  backgroundColor: `${toneOf(current.icon)}1f`,
                  color: toneOf(current.icon),
                }}
              >
                <CategoryIcon name={current.icon} className="h-4 w-4" />
              </span>
            ) : (
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#fb6107] text-snow">
                <LayoutGrid className="h-4 w-4" aria-hidden="true" />
              </span>
            )}
            <span className="truncate">{current ? current.name : 'All events'}</span>
          </span>
          <span className="flex shrink-0 items-center gap-1.5">
            {current && (
              <button
                type="button"
                tabIndex={pinned ? 0 : -1}
                onClick={() => onSelect(null)}
                aria-label={`Show all events, not just ${current.name}`}
                className="rounded-full p-2 text-black/55 hover:bg-black/5 hover:text-black"
              >
                <X className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              tabIndex={pinned ? 0 : -1}
              aria-haspopup="dialog"
              onClick={() => sheetRef.current?.showModal()}
              className="inline-flex items-center gap-1 rounded-full bg-black px-3.5 py-1.5 text-xs font-extrabold text-white"
            >
              Change
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </span>
        </div>
      </div>

      <dialog
        ref={sheetRef}
        aria-labelledby="category-sheet-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) closeSheet();
        }}
        className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[85vh] w-full max-w-none rounded-t-[24px] bg-white p-0 text-black backdrop:bg-ink/40 motion-dialog motion-dialog-sheet lg:hidden"
      >
        <div className="flex items-center justify-between border-b border-black/8 px-5 py-4">
          <h2 id="category-sheet-title" className="text-lg font-extrabold">
            Pick a category
          </h2>
          <button
            type="button"
            onClick={closeSheet}
            aria-label="Close"
            className="rounded-full p-2 text-black/60 hover:bg-black/5 hover:text-black"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="px-4 pb-[max(20px,env(safe-area-inset-bottom))] pt-4 sm:px-6">
          <Bento
            {...props}
            onSelect={(slug) => {
              onSelect(slug);
              closeSheet();
            }}
          />
        </div>
      </dialog>
    </>
  );
};
