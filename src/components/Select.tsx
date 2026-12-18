import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';
import { usePresence } from '../lib/motion';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
  /** A second, smaller line under the label. */
  hint?: string;
  /** Heading of the group the option sits under. */
  group?: string;
}

interface SelectProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: SelectOption<T>[];
  /** Names the control for screen readers when there is no visible <label>. */
  'aria-label'?: string;
  /** Points at a visible label's id. */
  'aria-labelledby'?: string;
  id?: string;
  /** "pill" for toolbars (Sort), "field" for forms. */
  variant?: 'pill' | 'field';
  /** Shown before the chosen label, such as "Sort:". */
  prefix?: string;
  /** Adds a filter box; on by default for long lists. */
  searchable?: boolean;
  className?: string;
  /** Lines the menu up with the right edge of the button. */
  align?: 'left' | 'right';
}

const MENU_MAX_HEIGHT = 320;

/**
 * A styled replacement for <select>: same keyboard use (arrows, Home/End,
 * typing a letter, Enter, Escape) and announced as a list box.
 */
export function Select<T extends string>({
  value,
  onChange,
  options,
  id,
  variant = 'field',
  prefix,
  searchable,
  className = '',
  align = 'left',
  ...aria
}: SelectProps<T>) {
  const autoId = useId();
  const buttonId = id ?? `${autoId}-button`;
  const listId = `${autoId}-list`;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [query, setQuery] = useState('');
  const [dropUp, setDropUp] = useState(false);
  const menu = usePresence(open);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const typed = useRef({ text: '', at: 0 });

  const canSearch = searchable ?? options.length > 10;
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) => o.label.toLowerCase().includes(q) || o.group?.toLowerCase().includes(q)
    );
  }, [options, query]);
  const selected = options.find((o) => o.value === value);

  const openMenu = (at?: number) => {
    const index =
      at ??
      Math.max(
        0,
        options.findIndex((o) => o.value === value)
      );
    setQuery('');
    setActive(index);
    // Opens upwards when there is not enough room below.
    const rect = buttonRef.current?.getBoundingClientRect();
    if (rect) {
      const below = window.innerHeight - rect.bottom;
      setDropUp(below < Math.min(MENU_MAX_HEIGHT, options.length * 40 + 16) && rect.top > below);
    }
    setOpen(true);
  };

  const close = (focusButton = true) => {
    setOpen(false);
    if (focusButton) buttonRef.current?.focus();
  };

  const choose = (option: SelectOption<T> | undefined) => {
    if (!option) return;
    if (option.value !== value) onChange(option.value);
    close();
  };

  // On opening, the chosen option sits mid-list; after that it just stays in view.
  const justOpened = useRef(false);
  useLayoutEffect(() => {
    if (open) justOpened.current = true;
  }, [open]);
  useLayoutEffect(() => {
    if (!open) return;
    const list = listRef.current;
    const el = list?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    if (!list || !el) return;
    if (justOpened.current) {
      justOpened.current = false;
      list.scrollTop = el.offsetTop - list.clientHeight / 2 + el.offsetHeight / 2;
    } else {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [active, open, shown]);

  useEffect(() => {
    if (open && canSearch) searchRef.current?.focus();
    else if (open) listRef.current?.focus();
  }, [open, canSearch]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) close(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  /** Jumps to the next option starting with the letters typed. */
  const typeAhead = (key: string) => {
    const now = Date.now();
    const text = (now - typed.current.at > 600 ? '' : typed.current.text) + key.toLowerCase();
    typed.current = { text, at: now };
    const start = text.length === 1 ? active + 1 : active;
    for (let i = 0; i < shown.length; i++) {
      const index = (start + i) % shown.length;
      if (shown[index].label.toLowerCase().startsWith(text)) return index;
    }
    return -1;
  };

  const onButtonKey = (e: React.KeyboardEvent) => {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
      e.preventDefault();
      openMenu();
    } else if (e.key.length === 1 && /\S/.test(e.key)) {
      // Like a native select: typing picks without opening.
      const index = typeAhead(e.key);
      if (index >= 0) onChange(shown[index].value);
    }
  };

  const onListKey = (e: React.KeyboardEvent) => {
    const last = shown.length - 1;
    const move = (to: number) => {
      e.preventDefault();
      setActive(Math.max(0, Math.min(last, to)));
    };
    switch (e.key) {
      case 'ArrowDown':
        return move(active + 1);
      case 'ArrowUp':
        return move(active - 1);
      case 'Home':
        return move(0);
      case 'End':
        return move(last);
      case 'PageDown':
        return move(active + 8);
      case 'PageUp':
        return move(active - 8);
      case 'Enter':
        e.preventDefault();
        return choose(shown[active]);
      case 'Escape':
        e.preventDefault();
        return close();
      case 'Tab':
        return close(false);
      case ' ':
        if (!canSearch) {
          e.preventDefault();
          return choose(shown[active]);
        }
        return;
      default:
        if (!canSearch && e.key.length === 1) {
          const index = typeAhead(e.key);
          if (index >= 0) setActive(index);
        }
    }
  };

  const buttonClass =
    variant === 'pill'
      ? 'rounded-full border px-3.5 py-2 text-xs font-bold'
      : 'w-full rounded-xl border px-4 py-3 text-sm font-semibold';

  let lastGroup: string | undefined;
  const activeId = shown[active] ? `${listId}-${active}` : undefined;

  return (
    <div ref={wrapRef} className={`relative ${variant === 'field' ? 'w-full' : ''} ${className}`}>
      <button
        ref={buttonRef}
        id={buttonId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        {...aria}
        onClick={() => (open ? close() : openMenu())}
        onKeyDown={onButtonKey}
        className={`flex items-center justify-between gap-2 bg-white text-left text-black transition focus:outline-none focus-visible:border-[#fb6107] focus-visible:ring-2 focus-visible:ring-[#fb6107]/20 ${buttonClass} ${
          open
            ? 'border-[#fb6107] ring-2 ring-[#fb6107]/15'
            : 'border-black/15 hover:border-black/30'
        }`}
      >
        <span className="min-w-0 truncate">
          {prefix && <span className="font-semibold text-black/55">{prefix} </span>}
          {selected?.label ?? 'Choose…'}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-black/55 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {menu.mounted && (
        <div
          data-state={menu.state}
          className={`motion-pop absolute z-50 flex min-w-full overflow-hidden rounded-2xl border border-black/10 bg-white shadow-editorial-hover ${
            // Opening upwards, the filter box sits at the bottom, next to the button.
            dropUp
              ? 'bottom-full mb-2 origin-bottom flex-col-reverse'
              : 'top-full mt-2 origin-top flex-col'
          } ${align === 'right' ? 'right-0' : 'left-0'} ${variant === 'pill' ? 'w-max max-w-[calc(100vw-2rem)]' : ''}`}
        >
          {canSearch && (
            <div
              className={`flex items-center gap-2 border-black/10 px-3 py-2 ${dropUp ? 'border-t' : 'border-b'}`}
            >
              <Search className="h-4 w-4 shrink-0 text-black/45" aria-hidden="true" />
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                onKeyDown={onListKey}
                placeholder="Type to filter…"
                aria-label="Filter options"
                aria-controls={listId}
                aria-activedescendant={open ? activeId : undefined}
                className="w-full bg-transparent py-1 text-sm text-black placeholder:text-black/45 focus:outline-none"
              />
            </div>
          )}
          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            tabIndex={-1}
            aria-labelledby={aria['aria-labelledby'] ?? buttonId}
            aria-activedescendant={open && !canSearch ? activeId : undefined}
            onKeyDown={canSearch ? undefined : onListKey}
            style={{ maxHeight: MENU_MAX_HEIGHT }}
            className="relative overflow-y-auto overscroll-contain p-1.5 focus:outline-none"
          >
            {shown.length === 0 && <li className="px-3 py-3 text-sm text-black/55">No matches</li>}
            {shown.map((option, index) => {
              const heading = option.group && option.group !== lastGroup ? option.group : null;
              lastGroup = option.group;
              const isSelected = option.value === value;
              return (
                <React.Fragment key={option.value}>
                  {heading && (
                    <li
                      role="presentation"
                      className="px-3 pb-1 pt-2.5 text-[11px] font-extrabold uppercase tracking-wider text-black/45 first:pt-1"
                    >
                      {heading}
                    </li>
                  )}
                  <li
                    id={`${listId}-${index}`}
                    data-index={index}
                    role="option"
                    aria-selected={isSelected}
                    onPointerMove={() => setActive(index)}
                    onClick={() => choose(option)}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm ${
                      index === active ? 'bg-cream' : ''
                    } ${isSelected ? 'font-bold text-black' : 'font-medium text-black/80'}`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{option.label}</span>
                      {option.hint && (
                        <span className="block truncate text-xs font-medium text-black/50">
                          {option.hint}
                        </span>
                      )}
                    </span>
                    {isSelected && (
                      <Check className="h-4 w-4 shrink-0 text-[#fb6107]" aria-hidden="true" />
                    )}
                  </li>
                </React.Fragment>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
