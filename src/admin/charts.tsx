import React, { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Table2 } from 'lucide-react';
import { fmtBucket, fmtNum } from './format';

/**
 * Charts for the admin pages. Series 1 is tangerine, series 2 is blue: a pair
 * checked for colour-blind separation on both the light and dark surfaces.
 * Text always uses the text colours, never the series colour.
 */
export const SERIES = ['text-[#fb6107]', 'text-[#257de0] dark:text-[#338ced]'] as const;
const SWATCH = ['bg-[#fb6107]', 'bg-[#257de0] dark:bg-[#338ced]'] as const;

type Bucket = 'day' | 'week' | 'month';

/** Round, readable axis steps: 1, 2, 2.5 or 5 times a power of ten. */
/** Whole numbers (counts) never get steps smaller than 1, so labels do not repeat. */
function niceTicks(max: number, count = 4, whole = false) {
  if (max <= 0) return [0, 1];
  const raw = max / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const nice = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? raw;
  const step = whole ? Math.max(1, Math.ceil(nice)) : nice;
  const ticks: number[] = [];
  for (let v = 0; v <= max + step * 0.001; v += step) ticks.push(v);
  if (ticks[ticks.length - 1] < max) ticks.push(ticks[ticks.length - 1] + step);
  return ticks;
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(600);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(240, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/** A small table of the same numbers, for screen readers and exact values. */
export const TableToggle: React.FC<{
  columns: string[];
  rows: Array<Array<string | number>>;
  caption: string;
}> = ({ columns, rows, caption }) => {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="mt-3">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-black/55 hover:text-black"
      >
        <Table2 className="h-3.5 w-3.5" /> {open ? 'Hide table' : 'Show as table'}
      </button>
      {open && (
        <div id={id} className="mt-2 max-h-72 overflow-auto rounded-xl border border-black/10">
          <table className="w-full text-left text-xs">
            <caption className="sr-only">{caption}</caption>
            <thead className="sticky top-0 bg-cream">
              <tr>
                {columns.map((c, i) => (
                  <th
                    key={c}
                    className={`px-3 py-2 font-bold text-black/60 ${i ? 'text-right' : ''}`}
                  >
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06]">
              {rows.map((r, i) => (
                <tr key={i}>
                  {r.map((cell, j) => (
                    <td key={j} className={`px-3 py-1.5 ${j ? 'text-right tabular-nums' : ''}`}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export interface TimeSeries {
  key: string;
  label: string;
}

/**
 * Values over time: a 2px line with a light wash under the first series,
 * a crosshair that snaps to the nearest bucket, and one tooltip for every series.
 */
export function TimeChart<T extends { t: string }>({
  data,
  series,
  bucket,
  format = fmtNum,
  height = 220,
  caption,
}: {
  data: T[];
  series: TimeSeries[];
  bucket: Bucket;
  format?: (v: number) => string;
  height?: number;
  caption: string;
}) {
  const [wrapRef, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const pad = { top: 12, right: 12, bottom: 26, left: 44 };
  const w = width - pad.left - pad.right;
  const h = height - pad.top - pad.bottom;
  const value = (row: T, key: string) => Number((row as Record<string, unknown>)[key] ?? 0);
  const max = Math.max(0, ...data.flatMap((d) => series.map((s) => value(d, s.key))));
  const whole = data.every((d) => series.every((s) => Number.isInteger(value(d, s.key))));
  const ticks = niceTicks(max, 4, whole);
  const top = ticks[ticks.length - 1] || 1;
  const x = (i: number) => (data.length <= 1 ? w / 2 : (i / (data.length - 1)) * w);
  const y = (v: number) => h - (v / top) * h;
  const labelEvery = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(w / 72))));

  const paths = series.map((s) => {
    const pts = data.map((d, i) => `${x(i).toFixed(1)},${y(value(d, s.key)).toFixed(1)}`);
    return {
      line: `M${pts.join('L')}`,
      area: `M0,${h}L${pts.join('L')}L${x(data.length - 1)},${h}Z`,
    };
  });

  const pick = (clientX: number, rect: DOMRect) => {
    const px = clientX - rect.left - pad.left;
    const i = Math.round((px / Math.max(1, w)) * (data.length - 1));
    setHover(Math.max(0, Math.min(data.length - 1, i)));
  };

  const tip = hover !== null ? data[hover] : null;
  const tipLeft = hover !== null ? pad.left + x(hover) : 0;

  return (
    <div>
      {series.length > 1 && (
        <div className="mb-3 flex flex-wrap gap-4 text-xs font-semibold text-black/65">
          {series.map((s, i) => (
            <span key={s.key} className="inline-flex items-center gap-1.5">
              <span className={`h-0.5 w-4 rounded-full ${SWATCH[i]}`} aria-hidden="true" />
              {s.label}
            </span>
          ))}
        </div>
      )}
      <div ref={wrapRef} className="relative">
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={caption}
          tabIndex={0}
          className="block touch-pan-y overflow-visible outline-none focus-visible:ring-2 focus-visible:ring-[#fb6107]/40"
          onPointerMove={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
          onPointerLeave={() => setHover(null)}
          onBlur={() => setHover(null)}
          onKeyDown={(e) => {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
            e.preventDefault();
            setHover((i) => {
              const cur = i ?? (e.key === 'ArrowLeft' ? data.length : -1);
              return Math.max(0, Math.min(data.length - 1, cur + (e.key === 'ArrowLeft' ? -1 : 1)));
            });
          }}
        >
          <g transform={`translate(${pad.left},${pad.top})`}>
            {ticks.map((t) => (
              <g key={t}>
                <line
                  x1={0}
                  x2={w}
                  y1={y(t)}
                  y2={y(t)}
                  className="text-black/10"
                  stroke="currentColor"
                  strokeWidth={1}
                />
                <text
                  x={-8}
                  y={y(t)}
                  dy="0.32em"
                  textAnchor="end"
                  className="fill-black/50 text-[11px] tabular-nums"
                >
                  {format(t)}
                </text>
              </g>
            ))}
            {data.map((d, i) =>
              i % labelEvery === 0 ? (
                <text
                  key={d.t}
                  x={x(i)}
                  y={h + 18}
                  textAnchor="middle"
                  className="fill-black/50 text-[11px]"
                >
                  {fmtBucket(d.t, bucket)}
                </text>
              ) : null
            )}
            {series.map((s, i) => (
              <g key={s.key} className={SERIES[i]}>
                {i === 0 && <path d={paths[i].area} fill="currentColor" opacity={0.1} />}
                <path
                  d={paths[i].line}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              </g>
            ))}
            {/* The latest value, labelled at the end of the first line. */}
            {data.length > 0 && hover === null && (
              <g className={SERIES[0]}>
                <circle
                  cx={x(data.length - 1)}
                  cy={y(value(data[data.length - 1], series[0].key))}
                  r={4}
                  fill="currentColor"
                  className="stroke-white"
                  strokeWidth={2}
                />
              </g>
            )}
            {hover !== null && (
              <g>
                <line
                  x1={x(hover)}
                  x2={x(hover)}
                  y1={0}
                  y2={h}
                  className="text-black/30"
                  stroke="currentColor"
                  strokeWidth={1}
                />
                {series.map((s, i) => (
                  <circle
                    key={s.key}
                    cx={x(hover)}
                    cy={y(value(data[hover], s.key))}
                    r={4}
                    fill="currentColor"
                    className={`${SERIES[i]} stroke-white`}
                    strokeWidth={2}
                  />
                ))}
              </g>
            )}
          </g>
        </svg>
        {tip && (
          <div
            role="status"
            className="pointer-events-none absolute top-0 z-10 min-w-[140px] rounded-xl border border-black/10 bg-white px-3 py-2 text-xs shadow-lg"
            style={{
              left: Math.min(Math.max(tipLeft, 70), width - 70),
              transform: 'translateX(-50%) translateY(-8px)',
            }}
          >
            <div className="mb-1 font-semibold text-black/55">{fmtBucket(tip.t, bucket, true)}</div>
            {series.map((s, i) => (
              <div key={s.key} className="flex items-center gap-2">
                <span className={`h-0.5 w-3 rounded-full ${SWATCH[i]}`} aria-hidden="true" />
                <span className="font-extrabold tabular-nums text-black">
                  {format(value(tip, s.key))}
                </span>
                <span className="text-black/55">{s.label}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      <TableToggle
        caption={caption}
        columns={[
          bucket === 'month' ? 'Month' : bucket === 'week' ? 'Week' : 'Day',
          ...series.map((s) => s.label),
        ]}
        rows={data.map((d) => [
          fmtBucket(d.t, bucket, true),
          ...series.map((s) => format(value(d, s.key))),
        ])}
      />
    </div>
  );
}

export interface BarRow {
  label: string;
  value: number;
  /** Optional second line under the label, such as "32% of visitors". */
  sub?: string;
  icon?: React.ReactNode;
}

/** A ranked list with a thin bar per row; the value sits at the end. */
export const BarList: React.FC<{
  rows: BarRow[];
  format?: (v: number) => string;
  empty?: string;
  caption: string;
  valueLabel?: string;
}> = ({
  rows,
  format = fmtNum,
  empty = 'Nothing yet for this period.',
  caption,
  valueLabel = 'Value',
}) => {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="py-6 text-center text-sm text-black/50">{empty}</p>;
  return (
    <div>
      <ul className="space-y-3" aria-label={caption}>
        {rows.map((r) => (
          <li key={r.label} className="group" title={`${r.label}: ${format(r.value)}`}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="flex min-w-0 items-center gap-2">
                {r.icon}
                <span className="truncate font-semibold text-black">{r.label}</span>
                {r.sub && <span className="shrink-0 text-xs text-black/45">{r.sub}</span>}
              </span>
              <span className="shrink-0 font-extrabold tabular-nums text-black">
                {format(r.value)}
              </span>
            </div>
            <div className="mt-1.5 h-2 rounded-full bg-black/[0.05]">
              <div
                className="h-full rounded-r-[4px] bg-[#fb6107] transition-[width,opacity] duration-500 group-hover:opacity-80"
                style={{ width: `${Math.max(1.5, (r.value / max) * 100)}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
      <TableToggle
        caption={caption}
        columns={['Name', valueLabel]}
        rows={rows.map((r) => [r.label, format(r.value)])}
      />
    </div>
  );
};

/** Columns for a handful of ordered groups, such as session-length bands. */
export const Columns: React.FC<{
  rows: Array<{ label: string; value: number }>;
  format?: (v: number) => string;
  caption: string;
  height?: number;
}> = ({ rows, format = fmtNum, caption, height = 200 }) => {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const pad = { top: 22, bottom: 24 };
  const h = height - pad.top - pad.bottom;
  const max = Math.max(1, ...rows.map((r) => r.value));
  const slot = width / Math.max(1, rows.length);
  const bar = Math.min(24, slot * 0.5);
  return (
    <div ref={ref}>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={caption}
        className="block overflow-visible"
      >
        <line
          x1={0}
          x2={width}
          y1={pad.top + h}
          y2={pad.top + h}
          className="text-black/15"
          stroke="currentColor"
        />
        {rows.map((r, i) => {
          const bh = r.value > 0 ? Math.max(3, (r.value / max) * h) : 0;
          const cx = slot * i + slot / 2;
          const yTop = pad.top + h - bh;
          return (
            <g
              key={r.label}
              tabIndex={0}
              onPointerEnter={() => setHover(i)}
              onPointerLeave={() => setHover(null)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              className="outline-none"
            >
              <title>{`${r.label}: ${format(r.value)}`}</title>
              <rect x={slot * i} y={pad.top} width={slot} height={h} fill="transparent" />
              {bh > 0 && (
                <path
                  d={`M${cx - bar / 2},${pad.top + h}V${yTop + 4}q0,-4 4,-4h${bar - 8}q4,0 4,4V${pad.top + h}Z`}
                  className={`text-[#fb6107] transition-opacity ${hover !== null && hover !== i ? 'opacity-50' : ''}`}
                  fill="currentColor"
                />
              )}
              <text
                x={cx}
                y={yTop - 6}
                textAnchor="middle"
                className="fill-black text-[11px] font-bold tabular-nums"
              >
                {format(r.value)}
              </text>
              <text
                x={cx}
                y={pad.top + h + 16}
                textAnchor="middle"
                className="fill-black/55 text-[11px]"
              >
                {r.label}
              </text>
            </g>
          );
        })}
      </svg>
      <TableToggle
        caption={caption}
        columns={['Group', 'Value']}
        rows={rows.map((r) => [r.label, format(r.value)])}
      />
    </div>
  );
};

/** A tiny trend line for stat tiles. */
export const Sparkline: React.FC<{ values: number[]; className?: string }> = ({
  values,
  className = '',
}) => {
  const d = useMemo(() => {
    if (values.length < 2) return '';
    const max = Math.max(1, ...values);
    return values
      .map(
        (v, i) =>
          `${i ? 'L' : 'M'}${((i / (values.length - 1)) * 100).toFixed(1)},${(28 - (v / max) * 26).toFixed(1)}`
      )
      .join('');
  }, [values]);
  if (!d) return null;
  return (
    <svg
      viewBox="0 0 100 30"
      preserveAspectRatio="none"
      className={`h-8 w-full ${className}`}
      aria-hidden="true"
    >
      <path
        d={d}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        vectorEffect="non-scaling-stroke"
        strokeLinejoin="round"
      />
    </svg>
  );
};
