import React from 'react';
import { Link } from 'react-router-dom';
import { CalendarPlus, PartyPopper, Ticket, UserPlus } from 'lucide-react';
import { useAdmin } from '../api';
import { BarList, TimeChart } from '../charts';
import { fmtAgo, fmtDuration, fmtMoney, fmtNum } from '../format';
import { Card, Loadable, PageHeader, RangePicker, SourceNote, StatTile, useRange } from '../ui';

interface Stat {
  value: number;
  change: number | null;
}
interface OverviewData {
  bucket: 'day' | 'week' | 'month';
  liveNow: number;
  stats: Record<'visitors' | 'pageviews' | 'avgSessionMs' | 'bookings' | 'newUsers', Stat>;
  revenue: Array<{ currency: string; amount: number }>;
  created: { events: number; celebrations: number; rsvps: number };
  totals: { users: number; events: number; bookings: number; celebrations: number };
  series: Array<{ t: string; visitors: number; pageviews: number }>;
  topPages: Array<{ label: string; visitors: number; pageviews: number }>;
  activity: Array<{ kind: string; at: string; text: string; amount?: number; currency?: string }>;
  vercel: { configured: boolean; visitors?: number; pageviews?: number; error?: string };
}

const ACTIVITY_ICON: Record<string, React.ReactNode> = {
  booking: <Ticket className="h-4 w-4" />,
  user: <UserPlus className="h-4 w-4" />,
  event: <CalendarPlus className="h-4 w-4" />,
  celebration: <PartyPopper className="h-4 w-4" />,
};

export const Overview: React.FC = () => {
  const [range] = useRange();
  const q = useAdmin<OverviewData>('overview', { range });
  return (
    <>
      <PageHeader title="Overview" sub="How Pingvite is doing. Days are counted in India time.">
        {q.data && (
          <span className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-bold shadow-sm">
            <span className="relative flex h-2 w-2">
              {q.data.liveNow > 0 && (
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#7cb518] opacity-60" />
              )}
              <span
                className={`relative inline-flex h-2 w-2 rounded-full ${q.data.liveNow > 0 ? 'bg-[#7cb518]' : 'bg-black/25'}`}
              />
            </span>
            {q.data.liveNow} on the site now
          </span>
        )}
        <RangePicker />
      </PageHeader>
      <Loadable isPending={q.isPending} error={q.error} isFetching={q.isFetching}>
        {() => {
          const d = q.data!;
          return (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
                <StatTile
                  label="Visitors"
                  value={fmtNum(d.stats.visitors.value)}
                  change={d.stats.visitors.change}
                  trend={d.series.map((x) => x.visitors)}
                />
                <StatTile
                  label="Page views"
                  value={fmtNum(d.stats.pageviews.value)}
                  change={d.stats.pageviews.change}
                  trend={d.series.map((x) => x.pageviews)}
                />
                <StatTile
                  label="Average visit"
                  value={fmtDuration(d.stats.avgSessionMs.value)}
                  change={d.stats.avgSessionMs.change}
                />
                <StatTile
                  label="Bookings"
                  value={fmtNum(d.stats.bookings.value)}
                  change={d.stats.bookings.change}
                />
                <StatTile
                  label="New users"
                  value={fmtNum(d.stats.newUsers.value)}
                  change={d.stats.newUsers.change}
                />
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <Card
                  title="Traffic"
                  sub="Unique visitors and page views"
                  className="lg:col-span-2"
                >
                  <TimeChart
                    data={d.series}
                    bucket={d.bucket}
                    caption="Visitors and page views over time"
                    series={[
                      { key: 'visitors', label: 'Visitors' },
                      { key: 'pageviews', label: 'Page views' },
                    ]}
                  />
                </Card>
                <div className="space-y-6">
                  <Card title="Revenue" sub="Confirmed bookings in this period">
                    {d.revenue.length === 0 ? (
                      <p className="text-sm text-black/55">No paid bookings yet.</p>
                    ) : (
                      <div className="space-y-1">
                        {d.revenue.map((r) => (
                          <div key={r.currency} className="text-3xl font-extrabold tracking-tight">
                            {fmtMoney(r.amount, r.currency)}
                          </div>
                        ))}
                      </div>
                    )}
                    <Link
                      to="/admin/bookings"
                      className="mt-3 inline-block text-xs font-bold text-[#e15403] hover:underline"
                    >
                      See bookings →
                    </Link>
                  </Card>
                  <Card title="Created in this period">
                    <dl className="grid grid-cols-3 gap-2 text-center">
                      {[
                        ['Events', d.created.events],
                        ['Celebrations', d.created.celebrations],
                        ['RSVPs', d.created.rsvps],
                      ].map(([k, v]) => (
                        <div key={k} className="rounded-xl bg-cream p-2.5">
                          <dd className="text-xl font-extrabold">{fmtNum(Number(v))}</dd>
                          <dt className="text-[11px] font-semibold text-black/55">{k}</dt>
                        </div>
                      ))}
                    </dl>
                    <p className="mt-3 text-xs text-black/55">
                      All time: {fmtNum(d.totals.users)} users · {fmtNum(d.totals.events)} events ·{' '}
                      {fmtNum(d.totals.bookings)} bookings · {fmtNum(d.totals.celebrations)}{' '}
                      celebrations
                    </p>
                  </Card>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <Card
                  title="Top pages"
                  sub="By page views"
                  action={
                    <Link
                      to="/admin/visitors"
                      className="text-xs font-bold text-[#e15403] hover:underline"
                    >
                      Visitors →
                    </Link>
                  }
                >
                  <BarList
                    caption="Top pages by page views"
                    valueLabel="Page views"
                    rows={d.topPages.map((p) => ({ label: p.label, value: p.pageviews }))}
                  />
                </Card>
                <Card title="Latest activity">
                  {d.activity.length === 0 ? (
                    <p className="text-sm text-black/55">Nothing has happened yet.</p>
                  ) : (
                    <ul className="divide-y divide-black/[0.06]">
                      {d.activity.map((a, i) => (
                        <li key={i} className="flex items-center gap-3 py-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cream text-black/60">
                            {ACTIVITY_ICON[a.kind]}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-sm">{a.text}</span>
                          {a.amount !== undefined && a.currency && (
                            <span className="shrink-0 text-sm font-extrabold tabular-nums">
                              {fmtMoney(a.amount, a.currency)}
                            </span>
                          )}
                          <span className="shrink-0 text-xs text-black/45">{fmtAgo(a.at)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              </div>

              <Card title="Vercel Web Analytics" sub="The same period, as Vercel counts it">
                {!d.vercel.configured ? (
                  <p className="text-sm text-black/60">
                    Not connected. Add <code className="font-mono text-xs">VERCEL_TOKEN</code> and{' '}
                    <code className="font-mono text-xs">VERCEL_PROJECT_ID</code> to see
                    Vercel&apos;s numbers here.{' '}
                    <Link to="/admin/settings" className="font-bold text-[#e15403] hover:underline">
                      How to connect
                    </Link>
                  </p>
                ) : d.vercel.error ? (
                  <p className="text-sm text-danger">{d.vercel.error}</p>
                ) : (
                  <div className="flex flex-wrap gap-8">
                    <div>
                      <div className="text-xs font-bold text-black/55">Visitors</div>
                      <div className="text-2xl font-extrabold">
                        {fmtNum(d.vercel.visitors ?? 0)}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-bold text-black/55">Page views</div>
                      <div className="text-2xl font-extrabold">
                        {fmtNum(d.vercel.pageviews ?? 0)}
                      </div>
                    </div>
                  </div>
                )}
              </Card>
              <SourceNote>
                Visitors, page views and visit length come from Pingvite&apos;s own anonymous
                tracking (no names or emails; visitors who ask not to be tracked are left out).
                Bookings, users and revenue come from the database. Vercel counts visitors
                differently, so its numbers will not match exactly.
              </SourceNote>
            </div>
          );
        }}
      </Loadable>
    </>
  );
};
