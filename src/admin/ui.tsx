import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Minus,
  Search,
} from 'lucide-react';
import { Sparkline } from './charts';
import { fmtPct } from './format';

export const RANGE_OPTIONS = [
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' },
  { value: '12m', label: '12 months' },
] as const;
export type RangeValue = (typeof RANGE_OPTIONS)[number]['value'];

/** The date range lives in the address, so links and reloads keep it. */
export function useRange(): [RangeValue, (r: RangeValue) => void] {
  const [params, setParams] = useSearchParams();
  const raw = params.get('range');
  const value = (RANGE_OPTIONS.find((o) => o.value === raw)?.value ?? '30d') as RangeValue;
  return [
    value,
    (r) => {
      const next = new URLSearchParams(params);
      if (r === '30d') next.delete('range');
      else next.set('range', r);
      setParams(next, { replace: true });
    },
  ];
}

export const RangePicker: React.FC = () => {
  const [range, setRange] = useRange();
  return (
    <div
      role="radiogroup"
      aria-label="Date range"
      className="inline-flex rounded-full border border-black/10 bg-white p-1 shadow-sm"
    >
      {RANGE_OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={range === o.value}
          onClick={() => setRange(o.value)}
          className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
            range === o.value ? 'bg-black text-white' : 'text-black/60 hover:text-black'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
};

export const PageHeader: React.FC<{ title: string; sub?: string; children?: React.ReactNode }> = ({
  title,
  sub,
  children,
}) => (
  <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
    <div>
      <h1 className="text-2xl font-extrabold tracking-tight text-black sm:text-3xl">{title}</h1>
      {sub && <p className="mt-1 text-sm text-black/60">{sub}</p>}
    </div>
    {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
  </div>
);

export const Card: React.FC<{
  title?: string;
  sub?: string;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}> = ({ title, sub, action, className = '', children }) => (
  <section className={`rounded-[20px] border border-black/10 bg-white p-5 shadow-sm ${className}`}>
    {(title || action) && (
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          {title && <h2 className="text-base font-extrabold text-black">{title}</h2>}
          {sub && <p className="text-xs text-black/55">{sub}</p>}
        </div>
        {action}
      </div>
    )}
    {children}
  </section>
);

/** Change against the previous period. Green when the change is good news. */
export const Delta: React.FC<{
  change: number | null | undefined;
  goodWhenUp?: boolean;
  vs?: string;
}> = ({ change, goodWhenUp = true, vs = 'vs previous period' }) => {
  if (change === undefined) return null;
  if (change === null) {
    return <span className="text-xs font-bold text-olive">New · {vs}</span>;
  }
  const flat = Math.abs(change) < 0.005;
  const good = flat ? null : change > 0 === goodWhenUp;
  const Icon = flat ? Minus : change > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className="inline-flex items-center gap-1 text-xs">
      <span
        className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-extrabold ${
          good === null
            ? 'bg-black/[0.06] text-black/60'
            : good
              ? 'bg-[#7cb518]/15 text-olive'
              : 'bg-danger/10 text-danger'
        }`}
      >
        <Icon className="h-3 w-3" aria-hidden="true" />
        {flat ? '0%' : fmtPct(Math.abs(change), Math.abs(change) < 0.1 ? 1 : 0)}
      </span>
      <span className="text-black/45">{vs}</span>
    </span>
  );
};

export const StatTile: React.FC<{
  label: string;
  value: string;
  change?: number | null;
  goodWhenUp?: boolean;
  /** What the change compares with. */
  vs?: string;
  hint?: string;
  trend?: number[];
  icon?: React.ReactNode;
}> = ({ label, value, change, goodWhenUp, vs, hint, trend, icon }) => (
  <div className="rounded-[20px] border border-black/10 bg-white p-4 shadow-sm">
    <div className="flex items-center justify-between gap-2 text-xs font-bold text-black/55">
      {label}
      {icon}
    </div>
    <div className="mt-1.5 text-[28px] font-extrabold leading-tight tracking-tight text-black">
      {value}
    </div>
    <div className="mt-1 min-h-[20px]">
      {change !== undefined ? (
        <Delta change={change} goodWhenUp={goodWhenUp} vs={vs} />
      ) : (
        hint && <span className="text-xs text-black/50">{hint}</span>
      )}
    </div>
    {trend && trend.length > 1 && <Sparkline values={trend} className="mt-2 text-[#fb6107]" />}
  </div>
);

export const Badge: React.FC<{
  tone?: 'good' | 'warn' | 'bad' | 'plain' | 'brand';
  children: React.ReactNode;
}> = ({ tone = 'plain', children }) => (
  <span
    className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
      {
        good: 'bg-[#7cb518]/15 text-olive',
        warn: 'bg-[#f3de2c]/40 text-ink dark:text-[#f3de2c] dark:bg-[#f3de2c]/15',
        bad: 'bg-danger/10 text-danger',
        plain: 'bg-black/[0.06] text-black/65',
        brand: 'bg-[#fb6107]/10 text-[#e15403]',
      }[tone]
    }`}
  >
    {children}
  </span>
);

/** A search field that waits for a pause in typing. */
export const SearchField: React.FC<{
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}> = ({ value, onChange, placeholder }) => {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  useEffect(() => {
    if (draft === value) return;
    const t = setTimeout(() => onChange(draft), 300);
    return () => clearTimeout(t);
  }, [draft, value, onChange]);
  return (
    <label className="relative block w-full sm:w-72">
      <span className="sr-only">{placeholder}</span>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-black/40" />
      <input
        type="search"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-full border border-black/10 bg-white py-2 pl-9 pr-3 text-sm outline-none transition placeholder:text-black/40 focus:border-[#fb6107] focus:ring-4 focus:ring-[#fb6107]/15"
      />
    </label>
  );
};

export function Pills<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: Array<{ value: T; label: string; count?: number }>;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
            value === o.value
              ? 'border-black bg-black text-white'
              : 'border-black/10 bg-white text-black/70 hover:border-black/30'
          }`}
        >
          {o.label}
          {o.count !== undefined && <span className="ml-1 opacity-60">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export const Pager: React.FC<{
  page: number;
  pageSize: number;
  matching: number;
  onPage: (p: number) => void;
}> = ({ page, pageSize, matching, onPage }) => {
  const pages = Math.max(1, Math.ceil(matching / pageSize));
  if (matching === 0) return null;
  return (
    <div className="mt-4 flex items-center justify-between text-xs text-black/55">
      <span>
        {page * pageSize + 1}–{Math.min(matching, (page + 1) * pageSize)} of {matching}
      </span>
      <div className="flex gap-1">
        <button
          type="button"
          disabled={page === 0}
          onClick={() => onPage(page - 1)}
          aria-label="Previous page"
          className="flex h-8 w-8 items-center justify-center rounded-full border border-black/10 bg-white disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          disabled={page >= pages - 1}
          onClick={() => onPage(page + 1)}
          aria-label="Next page"
          className="flex h-8 w-8 items-center justify-center rounded-full border border-black/10 bg-white disabled:opacity-40"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

/** Loading, error and refetching states around a page's content. */
export const Loadable: React.FC<{
  isPending: boolean;
  error: unknown;
  isFetching?: boolean;
  children: () => React.ReactNode;
}> = ({ isPending, error, isFetching, children }) => {
  if (isPending) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-[20px] bg-black/[0.05]" />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-[20px] bg-black/[0.05]" />
      </div>
    );
  }
  if (error) {
    return (
      <div
        role="alert"
        className="flex items-start gap-3 rounded-[20px] border border-danger/30 bg-danger/5 p-5 text-sm"
      >
        <AlertTriangle className="h-5 w-5 shrink-0 text-danger" />
        <div>
          <div className="font-extrabold text-black">This page could not load</div>
          <div className="mt-0.5 text-black/65">
            {error instanceof Error ? error.message : 'Please try again.'}
          </div>
        </div>
      </div>
    );
  }
  // A new range loads behind the old numbers, dimmed, with no jump.
  return (
    <div className={`relative transition-opacity ${isFetching ? 'opacity-60' : ''}`}>
      {isFetching && (
        <Loader2
          className="absolute -top-10 right-0 h-4 w-4 animate-spin text-black/40"
          aria-label="Updating"
        />
      )}
      {children()}
    </div>
  );
};

/** Explains where a page's numbers come from. */
export const SourceNote: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="mt-8 border-t border-black/10 pt-4 text-xs leading-relaxed text-black/50">
    {children}
  </p>
);
