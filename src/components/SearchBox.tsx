import React, { useId, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { History, MapPin, Search, X } from 'lucide-react';
import { usePingvite } from '../context/PingviteContext';
import { CITIES } from '../data/cities';
import { FROM_LIST } from '../lib/navigation';
import { getWhenLabel } from '../lib/when';
import { CategoryIcon } from './CategoryIcon';
import { usePresence } from '../lib/motion';
import { trackFeature } from '../lib/track';

const RECENT_KEY = 'pingvite_searches_v1';

function readRecent(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
    return Array.isArray(list) ? list.slice(0, 5) : [];
  } catch {
    return [];
  }
}

function rememberSearch(text: string) {
  const query = text.trim();
  if (query.length < 2) return;
  try {
    const list = [query, ...readRecent().filter((q) => q.toLowerCase() !== query.toLowerCase())];
    localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 5)));
  } catch {
    // Recent searches are a nicety.
  }
}

type Option =
  | { kind: 'event'; id: string; label: string; detail: string; image: string; slug: string }
  | { kind: 'city'; id: string; label: string; detail: string }
  | { kind: 'category'; id: string; label: string; detail: string; icon: string; slug: string }
  | { kind: 'recent'; id: string; label: string }
  | { kind: 'all'; id: string; label: string };

interface SearchBoxProps {
  /** Classes for the rounded field around the input. */
  className?: string;
  inputClassName?: string;
  /** Runs after the visitor submits or picks something, such as closing a menu. */
  onDone?: () => void;
}

/** The event search, with suggestions for events, cities and categories as you type. */
export const SearchBox: React.FC<SearchBoxProps> = ({
  className = '',
  inputClassName = '',
  onDone,
}) => {
  const { events, categories, searchQuery, setSearchQuery, setSelectedCity } = usePingvite();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [recent, setRecent] = useState(readRecent);
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const query = searchQuery.trim().toLowerCase();
  const options = useMemo<Option[]>(() => {
    if (!query) {
      return recent.map((text) => ({ kind: 'recent', id: `r-${text}`, label: text }));
    }
    const now = Date.now();
    const cityCounts = new Map<string, number>();
    for (const e of events) {
      if (!e.isOnline && new Date(e.endTime).getTime() >= now) {
        cityCounts.set(e.city, (cityCounts.get(e.city) ?? 0) + 1);
      }
    }
    const matches = (text: string) => text.toLowerCase().includes(query);
    const startsWith = (text: string) =>
      text
        .toLowerCase()
        .split(/[\s,&-]+/)
        .some((word) => word.startsWith(query));

    const cities: Option[] = CITIES.filter(
      (c) => c.name !== 'All Cities' && (startsWith(c.name) || (c.aliases && startsWith(c.aliases)))
    )
      .sort((a, b) => (cityCounts.get(b.name) ?? 0) - (cityCounts.get(a.name) ?? 0))
      .slice(0, 2)
      .map((c) => {
        const count = cityCounts.get(c.name) ?? 0;
        return {
          kind: 'city',
          id: `c-${c.name}`,
          label: c.name,
          detail: count > 0 ? `${count} ${count === 1 ? 'event' : 'events'}` : c.regionLabel,
        };
      });

    const cats: Option[] = categories
      .filter((c) => startsWith(c.name))
      .slice(0, 2)
      .map((c) => ({
        kind: 'category',
        id: `k-${c.slug}`,
        label: c.name,
        detail: 'Category',
        icon: c.icon,
        slug: c.slug,
      }));

    const found: Option[] = events
      .filter((e) => new Date(e.endTime).getTime() >= now)
      .map((e) => {
        const score = startsWith(e.title)
          ? 3
          : matches(e.title)
            ? 2
            : matches(`${e.venue} ${e.organizer.name}`)
              ? 1
              : 0;
        return { e, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score || a.e.startTime.localeCompare(b.e.startTime))
      .slice(0, 5)
      .map(({ e }) => ({
        kind: 'event',
        id: `e-${e.slug}`,
        label: e.title,
        detail: `${getWhenLabel(e).short} · ${e.isOnline ? 'Online' : `${e.venue}, ${e.city}`}`,
        image: e.coverImage,
        slug: e.slug,
      }));

    return [
      ...cities,
      ...cats,
      ...found,
      { kind: 'all', id: 'all', label: `See all results for "${searchQuery.trim()}"` },
    ];
  }, [query, recent, events, categories, searchQuery]);

  const showList = open && options.length > 0;
  const list = usePresence(showList);

  /** Shows the list of events below, on this page or on Explore. */
  const showResults = () => {
    if (location.pathname !== '/' && location.pathname !== '/explore') navigate('/explore');
    else {
      const params = new URLSearchParams(location.search);
      if (params.get('view') === 'map') navigate('/explore');
      requestAnimationFrame(() => document.getElementById('upcoming-events')?.scrollIntoView());
    }
  };

  const finish = () => {
    setOpen(false);
    setActive(-1);
    inputRef.current?.blur();
    onDone?.();
  };

  const choose = (option: Option) => {
    trackFeature('search', option.kind);
    switch (option.kind) {
      case 'event':
        rememberSearch(searchQuery);
        setSearchQuery('');
        navigate(`/events/${option.slug}`, { state: FROM_LIST });
        break;
      case 'city':
        setSearchQuery('');
        setSelectedCity(option.label);
        if (location.pathname !== '/') navigate('/explore');
        else
          requestAnimationFrame(() => document.getElementById('upcoming-events')?.scrollIntoView());
        break;
      case 'category':
        setSearchQuery('');
        navigate(`/explore?category=${option.slug}`);
        break;
      case 'recent':
        setSearchQuery(option.label);
        showResults();
        break;
      case 'all':
        rememberSearch(searchQuery);
        setRecent(readRecent());
        showResults();
        break;
    }
    finish();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((i) => {
        // Past either end, nothing is highlighted.
        const next = i + step;
        if (next >= options.length) return -1;
        return next < -1 ? options.length - 1 : next;
      });
    } else if (e.key === 'Escape') {
      if (open) {
        e.preventDefault();
        setOpen(false);
        setActive(-1);
      } else if (searchQuery) setSearchQuery('');
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const picked = options[active];
      if (showList && picked) choose(picked);
      else if (query) choose({ kind: 'all', id: 'all', label: '' });
      else finish();
    }
  };
  const activeOption = active >= 0 && active < options.length ? options[active] : undefined;

  return (
    <div
      role="search"
      className="relative w-full"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setOpen(false);
          setActive(-1);
        }
      }}
    >
      <div className={`flex items-center ${className}`}>
        <Search className="mr-2.5 h-4 w-4 shrink-0 text-black/50" aria-hidden="true" />
        <input
          ref={inputRef}
          type="search"
          enterKeyHint="search"
          role="combobox"
          aria-label="Search events, artists, venues"
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={listId}
          aria-activedescendant={activeOption ? `${listId}-${activeOption.id}` : undefined}
          autoComplete="off"
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => {
            setRecent(readRecent());
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
          placeholder="Search events, artists, venues..."
          className={`w-full bg-transparent text-black focus:outline-none [&::-webkit-search-cancel-button]:hidden ${inputClassName}`}
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              inputRef.current?.focus();
            }}
            className="ml-1 shrink-0 rounded-full p-1 text-black/50 hover:bg-black/5 hover:text-black"
            aria-label="Clear search"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {list.mounted && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Suggestions"
          data-state={list.state}
          className="motion-pop origin-top absolute inset-x-0 top-full z-50 mt-2 max-h-[min(70vh,460px)] overflow-y-auto rounded-2xl border border-black/10 bg-white p-1.5 text-left text-black shadow-editorial-hover"
        >
          {!query && (
            <li
              role="presentation"
              className="flex items-center justify-between px-3 pb-1 pt-1.5 text-[11px] font-extrabold uppercase tracking-wider text-black/45"
            >
              Recent searches
              <button
                type="button"
                tabIndex={-1}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  localStorage.removeItem(RECENT_KEY);
                  setRecent([]);
                }}
                className="normal-case tracking-normal hover:text-black"
              >
                Clear
              </button>
            </li>
          )}
          {options.map((option, i) => (
            <li
              key={option.id}
              id={`${listId}-${option.id}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(option)}
              onMouseMove={() => setActive(i)}
              className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 ${
                i === active ? 'bg-cream' : ''
              } ${option.kind === 'all' ? 'mt-1 border-t border-black/8 pt-2.5' : ''}`}
            >
              {option.kind === 'event' && (
                <img
                  src={option.image}
                  alt=""
                  className="h-10 w-10 shrink-0 rounded-lg object-cover"
                />
              )}
              {option.kind === 'city' && (
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-warm text-[#fb6107]">
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                </span>
              )}
              {option.kind === 'category' && (
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-limewash text-olive">
                  <CategoryIcon name={option.icon} className="h-4 w-4" />
                </span>
              )}
              {option.kind === 'recent' && (
                <History className="h-4 w-4 shrink-0 text-black/45" aria-hidden="true" />
              )}
              {option.kind === 'all' && (
                <Search className="h-4 w-4 shrink-0 text-[#fb6107]" aria-hidden="true" />
              )}
              <span className="min-w-0">
                <span
                  className={`block truncate text-sm ${
                    option.kind === 'all' ? 'font-bold text-rust' : 'font-bold'
                  }`}
                >
                  {option.label}
                </span>
                {'detail' in option && (
                  <span className="block truncate text-xs text-black/60">{option.detail}</span>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
