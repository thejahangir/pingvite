import React from 'react';
import { useAdmin } from '../api';
import { TimeChart } from '../charts';
import { fmtMoney, fmtNum, fmtPct } from '../format';
import { Card, Loadable, PageHeader, RangePicker, SourceNote, StatTile, useRange } from '../ui';

type Series = Array<{ t: string; v: number }>;
interface GrowthData {
  bucket: 'day' | 'week' | 'month';
  totals: Record<
    'users' | 'events' | 'bookings' | 'celebrations',
    { total: number; atStart: number; change: number | null }
  >;
  series: Record<
    | 'users'
    | 'events'
    | 'bookings'
    | 'revenueINR'
    | 'revenueAED'
    | 'celebrations'
    | 'visitors'
    | 'newVisitors',
    Series
  >;
  funnel: Array<{ label: string; people: number }>;
}

const SMALL: Array<{
  key: keyof GrowthData['series'];
  title: string;
  format?: (v: number) => string;
}> = [
  { key: 'visitors', title: 'Visitors' },
  { key: 'newVisitors', title: 'New visitors' },
  { key: 'users', title: 'New users' },
  { key: 'bookings', title: 'Bookings' },
  { key: 'events', title: 'New events' },
  { key: 'celebrations', title: 'New celebrations' },
  { key: 'revenueINR', title: 'Revenue in rupees', format: (v) => fmtMoney(v, 'INR') },
  { key: 'revenueAED', title: 'Revenue in dirhams', format: (v) => fmtMoney(v, 'AED') },
];

export const Growth: React.FC = () => {
  const [range] = useRange();
  const q = useAdmin<GrowthData>('growth', { range: range === '7d' ? '30d' : range });
  return (
    <>
      <PageHeader
        title="Growth"
        sub="Is Pingvite getting bigger? Totals, new arrivals and the booking funnel."
      >
        <RangePicker />
      </PageHeader>
      <Loadable isPending={q.isPending} error={q.error} isFetching={q.isFetching}>
        {() => {
          const d = q.data!;
          const tile = (
            k: keyof GrowthData['totals'],
            label: string,
            s: keyof GrowthData['series']
          ) => (
            <StatTile
              label={label}
              value={fmtNum(d.totals[k].total)}
              change={d.totals[k].change}
              vs="since the period began"
              trend={d.series[s].map((x) => x.v)}
            />
          );
          const top = d.funnel[0]?.people ?? 0;
          return (
            <div className="space-y-6">
              {range === '7d' && (
                <p className="rounded-xl bg-warm px-4 py-2 text-xs font-semibold text-black/70">
                  Growth needs a longer view, so this page shows 30 days.
                </p>
              )}
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {tile('users', 'Users', 'users')}
                {tile('events', 'Events', 'events')}
                {tile('bookings', 'Bookings', 'bookings')}
                {tile('celebrations', 'Celebrations', 'celebrations')}
              </div>
              <p className="-mt-3 text-xs text-black/50">
                Totals to date; change is against the total at the start of the period.
              </p>

              <Card title="Booking funnel" sub="Visitors in this period, and how far they got">
                <ol className="space-y-3">
                  {d.funnel.map((f, i) => {
                    const prev = i ? d.funnel[i - 1].people : f.people;
                    return (
                      <li key={f.label}>
                        <div className="flex items-baseline justify-between gap-3 text-sm">
                          <span className="font-semibold">
                            <span className="mr-2 text-xs font-extrabold text-black/40">
                              {i + 1}
                            </span>
                            {f.label}
                          </span>
                          <span className="flex items-baseline gap-3">
                            {i > 0 && (
                              <span className="text-xs text-black/50">
                                {prev ? fmtPct(f.people / prev) : '—'} of the step before
                              </span>
                            )}
                            <span className="w-14 text-right font-extrabold tabular-nums">
                              {fmtNum(f.people)}
                            </span>
                          </span>
                        </div>
                        <div className="mt-1.5 h-3 rounded-full bg-black/[0.05]">
                          <div
                            className="h-full rounded-r-[4px] bg-[#fb6107]"
                            style={{
                              width: `${top ? (f.people ? Math.max(1.5, (f.people / top) * 100) : 0) : 0}%`,
                            }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ol>
                {top > 0 && (
                  <p className="mt-4 text-sm">
                    <span className="font-extrabold">
                      {fmtPct((d.funnel[3]?.people ?? 0) / top, 1)}
                    </span>{' '}
                    <span className="text-black/60">of visitors booked tickets.</span>
                  </p>
                )}
              </Card>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                {SMALL.map((s) => (
                  <Card
                    key={s.key}
                    title={s.title}
                    sub={`Total in period: ${(s.format ?? fmtNum)(d.series[s.key].reduce((n, x) => n + x.v, 0))}`}
                  >
                    <TimeChart
                      data={d.series[s.key]}
                      bucket={d.bucket}
                      height={170}
                      format={s.format ?? fmtNum}
                      caption={`${s.title} over time`}
                      series={[{ key: 'v', label: s.title }]}
                    />
                  </Card>
                ))}
              </div>
              <SourceNote>
                Users, events, bookings, revenue and celebrations come from the database. Visitors
                and the funnel come from Pingvite&apos;s anonymous tracking, which started when the
                admin pages were added, so earlier periods show no visitors.
              </SourceNote>
            </div>
          );
        }}
      </Loadable>
    </>
  );
};
