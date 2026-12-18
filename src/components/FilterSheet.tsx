import React, { useRef } from 'react';
import { SlidersHorizontal, Star, X } from 'lucide-react';
import type { DateFilter } from '../lib/dateFilter';
import type { CategoryDTO } from '../types/pingvite';
import { chipClass, DateFilterChips } from './DateFilterChips';
import { CategoryGrid } from './CategoryTiles';

export type SortBy = 'date-asc' | 'price-asc' | 'price-desc';

export const SORTS: Array<{ id: SortBy; label: string }> = [
  { id: 'date-asc', label: 'Soonest first' },
  { id: 'price-asc', label: 'Price: low to high' },
  { id: 'price-desc', label: 'Price: high to low' },
];

const DATE_LABELS: Record<string, string> = {
  today: 'Today',
  weekend: 'This weekend',
  month: 'This month',
};

interface FilterSheetProps {
  dateFilter: DateFilter;
  featuredOnly: boolean;
  freeOnly: boolean;
  onlineOnly: boolean;
  sortBy: SortBy;
  categories: CategoryDTO[];
  /** A category's slug, or 'all'. */
  selectedCategory: string;
  resultCount: number;
  /** Sets one URL filter, or clears it with null. */
  setFilter: (name: string, value: string | null) => void;
  onDateChange: (value: DateFilter) => void;
  onReset: () => void;
}

/**
 * Phones get one "Filters" button and a bottom sheet instead of a row of chips
 * and a sort menu. Active filters show as chips that remove themselves.
 */
export const FilterSheet: React.FC<FilterSheetProps> = ({
  dateFilter,
  featuredOnly,
  freeOnly,
  onlineOnly,
  sortBy,
  categories,
  selectedCategory,
  resultCount,
  setFilter,
  onDateChange,
  onReset,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const active: Array<{ label: string; clear: () => void }> = [];
  const category = categories.find((c) => c.slug === selectedCategory);
  if (category) active.push({ label: category.name, clear: () => setFilter('category', null) });
  if (dateFilter !== 'any') {
    active.push({
      label:
        typeof dateFilter === 'object'
          ? new Date(`${dateFilter.on}T00:00:00`).toLocaleDateString('en-US', {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
            })
          : DATE_LABELS[dateFilter],
      clear: () => onDateChange('any'),
    });
  }
  if (featuredOnly) active.push({ label: 'Featured', clear: () => setFilter('featured', null) });
  if (freeOnly) active.push({ label: 'Free', clear: () => setFilter('free', null) });
  if (onlineOnly) active.push({ label: 'Online', clear: () => setFilter('online', null) });
  if (sortBy !== 'date-asc') {
    active.push({
      label: SORTS.find((s) => s.id === sortBy)!.label,
      clear: () => setFilter('sort', null),
    });
  }

  const close = () => dialogRef.current?.close();

  return (
    <div className="lg:hidden">
      <div className="no-scrollbar -mx-4 mb-6 mt-4 flex items-center gap-2 overflow-x-auto px-4 py-1.5 sm:-mx-6 sm:px-6">
        <button
          type="button"
          onClick={() => dialogRef.current?.showModal()}
          aria-haspopup="dialog"
          className={chipClass(active.length > 0)}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          Filters
          {active.length > 0 && (
            <span className="rounded-full bg-[#fb6107] px-1.5 text-[10px] leading-4 text-snow">
              {active.length}
            </span>
          )}
        </button>
        {active.map((f) => (
          <button
            key={f.label}
            type="button"
            onClick={f.clear}
            aria-label={`Remove filter: ${f.label}`}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-black/15 bg-white px-3 py-2 text-xs font-bold text-black"
          >
            {f.label}
            <X className="h-3.5 w-3.5 text-black/55" aria-hidden="true" />
          </button>
        ))}
        {active.length === 0 && (
          <span className="whitespace-nowrap text-xs font-medium text-black/55">
            All categories · any date · soonest first
          </span>
        )}
      </div>

      <dialog
        ref={dialogRef}
        aria-labelledby="filter-sheet-title"
        onClick={(e) => {
          // A tap on the dimmed backdrop closes the sheet.
          if (e.target === e.currentTarget) close();
        }}
        className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[85vh] w-full max-w-none rounded-t-[24px] bg-white p-0 text-black backdrop:bg-ink/40 motion-dialog motion-dialog-sheet"
      >
        <div className="flex max-h-[85vh] flex-col">
          <div className="flex items-center justify-between border-b border-black/8 px-5 py-4">
            <h2 id="filter-sheet-title" className="text-lg font-extrabold">
              Filters
            </h2>
            <button
              type="button"
              onClick={close}
              aria-label="Close filters"
              className="rounded-full p-2 text-black/60 hover:bg-black/5 hover:text-black"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
            <fieldset>
              <legend className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-black/55">
                Category
              </legend>
              <CategoryGrid
                categories={categories}
                selected={selectedCategory}
                onSelect={(slug) => setFilter('category', slug)}
              />
            </fieldset>

            <fieldset>
              <legend className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-black/55">
                When
              </legend>
              <div className="flex flex-wrap gap-2">
                <DateFilterChips value={dateFilter} onChange={onDateChange} />
              </div>
            </fieldset>

            <fieldset>
              <legend className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-black/55">
                Show only
              </legend>
              <div className="flex flex-wrap gap-2">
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
            </fieldset>

            <fieldset>
              <legend className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-black/55">
                Sort by
              </legend>
              <div className="flex flex-col gap-1">
                {SORTS.map((s) => (
                  <label
                    key={s.id}
                    className="flex cursor-pointer items-center gap-3 rounded-xl px-1 py-2 text-sm font-semibold"
                  >
                    <input
                      type="radio"
                      name="sort"
                      checked={sortBy === s.id}
                      onChange={() => setFilter('sort', s.id === 'date-asc' ? null : s.id)}
                      className="h-4 w-4 accent-[#fb6107]"
                    />
                    {s.label}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          <div className="flex items-center gap-3 border-t border-black/8 px-5 py-4 pb-[max(16px,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={onReset}
              disabled={active.length === 0}
              className="rounded-full px-4 py-3 text-sm font-bold text-black disabled:text-black/35"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={close}
              className="flex-1 rounded-full bg-[#fb6107] px-5 py-3 text-sm font-extrabold text-snow hover:bg-[#e15403]"
            >
              {resultCount === 0
                ? 'No events match'
                : `Show ${resultCount} ${resultCount === 1 ? 'event' : 'events'}`}
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
};
