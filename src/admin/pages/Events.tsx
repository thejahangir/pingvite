import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Star } from 'lucide-react';
import { Select } from '../../components/Select';
import { useAdmin, useAdminChange } from '../api';
import { fmtDate, fmtMoney, fmtNum } from '../format';
import { Card, Loadable, PageHeader, Pager, Pills, SearchField, StatTile } from '../ui';

type Status = 'published' | 'draft' | 'cancelled';

interface EventsData {
  totals: {
    all: number;
    published: number;
    draft: number;
    cancelled: number;
    featured: number;
    upcoming: number;
  };
  page: number;
  pageSize: number;
  matching: number;
  events: Array<{
    id: string;
    slug: string;
    title: string;
    city: string;
    country: string;
    startTime: string;
    endTime: string;
    coverImage: string | null;
    isFeatured: boolean;
    status: Status;
    organizer: { name: string };
    category: { name: string } | null;
    sold: number;
    capacity: number;
    revenue: Record<string, number>;
  }>;
}

const STATUS_OPTIONS: Array<{ value: Status; label: string }> = [
  { value: 'published', label: 'Published' },
  { value: 'draft', label: 'Draft' },
  { value: 'cancelled', label: 'Cancelled' },
];

export const EventsPage: React.FC = () => {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'all' | Status>('all');
  const [when, setWhen] = useState<'all' | 'upcoming' | 'past'>('upcoming');
  const [page, setPage] = useState(0);
  const query = useAdmin<EventsData>('events', {
    q,
    status: status === 'all' ? undefined : status,
    when: when === 'all' ? undefined : when,
    page,
  });
  const change = useAdminChange<{ id: string; isFeatured?: boolean; status?: Status }>(
    'events',
    'PATCH'
  );
  const reset =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      setPage(0);
    };

  return (
    <>
      <PageHeader
        title="Events"
        sub="Every ticketed event: sales, status, and what is featured on the home page."
      />
      <Loadable isPending={query.isPending} error={query.error} isFetching={query.isFetching}>
        {() => {
          const d = query.data!;
          return (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatTile
                  label="All events"
                  value={fmtNum(d.totals.all)}
                  hint={`${fmtNum(d.totals.draft)} drafts`}
                />
                <StatTile
                  label="Upcoming and live"
                  value={fmtNum(d.totals.upcoming)}
                  hint="Published, not yet over"
                />
                <StatTile
                  label="Featured"
                  value={fmtNum(d.totals.featured)}
                  hint="Shown first on the home page"
                />
                <StatTile label="Cancelled" value={fmtNum(d.totals.cancelled)} />
              </div>
              <Card>
                <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <SearchField
                    value={q}
                    onChange={reset(setQ)}
                    placeholder="Search title, city or host"
                  />
                  <div className="flex flex-wrap gap-3">
                    <Pills
                      label="When"
                      value={when}
                      onChange={reset(setWhen)}
                      options={[
                        { value: 'upcoming', label: 'Upcoming' },
                        { value: 'past', label: 'Past' },
                        { value: 'all', label: 'Any time' },
                      ]}
                    />
                    <Pills
                      label="Status"
                      value={status}
                      onChange={reset(setStatus)}
                      options={[{ value: 'all' as const, label: 'Any status' }, ...STATUS_OPTIONS]}
                    />
                  </div>
                </div>
                {change.error && (
                  <p
                    role="alert"
                    className="mb-3 rounded-xl bg-danger/10 px-3 py-2 text-xs font-semibold text-danger"
                  >
                    {change.error.message}
                  </p>
                )}
                {d.events.length === 0 ? (
                  <p className="py-10 text-center text-sm text-black/50">No events match.</p>
                ) : (
                  <div className="-mx-5 overflow-x-auto px-5">
                    <table className="w-full min-w-[820px] text-sm">
                      <thead>
                        <tr className="border-b border-black/10 text-left text-xs text-black/55">
                          <th className="py-2 font-bold">Event</th>
                          <th className="py-2 font-bold">Date</th>
                          <th className="w-40 py-2 font-bold">Sold</th>
                          <th className="py-2 text-right font-bold">Revenue</th>
                          <th className="py-2 pl-4 text-center font-bold">Featured</th>
                          <th className="py-2 pl-3 font-bold">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/[0.06]">
                        {d.events.map((e) => {
                          const share = e.capacity ? e.sold / e.capacity : 0;
                          const busy = change.isPending && change.variables?.id === e.id;
                          return (
                            <tr key={e.id} className={busy ? 'opacity-60' : ''}>
                              <td className="py-2.5 pr-3">
                                <div className="flex items-center gap-3">
                                  {e.coverImage ? (
                                    <img
                                      src={e.coverImage}
                                      alt=""
                                      loading="lazy"
                                      className="h-10 w-14 shrink-0 rounded-lg bg-black/[0.06] object-cover"
                                    />
                                  ) : (
                                    <span className="h-10 w-14 shrink-0 rounded-lg bg-black/[0.06]" />
                                  )}
                                  <div className="min-w-0">
                                    <Link
                                      to={`/events/${e.slug}`}
                                      target="_blank"
                                      className="group inline-flex max-w-[260px] items-center gap-1 font-semibold hover:text-[#e15403]"
                                    >
                                      <span className="truncate">{e.title}</span>
                                      <ExternalLink
                                        className="h-3 w-3 shrink-0 opacity-0 group-hover:opacity-100"
                                        aria-hidden="true"
                                      />
                                    </Link>
                                    <div className="truncate text-xs text-black/50">
                                      {e.city} · {e.organizer.name}
                                      {e.category ? ` · ${e.category.name}` : ''}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="whitespace-nowrap py-2.5 text-xs">
                                {fmtDate(e.startTime)}
                              </td>
                              <td className="py-2.5">
                                <div className="text-xs tabular-nums">
                                  <span className="font-extrabold">{fmtNum(e.sold)}</span>
                                  <span className="text-black/50"> of {fmtNum(e.capacity)}</span>
                                </div>
                                <div className="mt-1 h-1.5 w-32 rounded-full bg-black/[0.06]">
                                  <div
                                    className="h-full rounded-r-[4px] bg-[#fb6107]"
                                    style={{ width: `${Math.min(100, share * 100)}%` }}
                                  />
                                </div>
                              </td>
                              <td className="whitespace-nowrap py-2.5 text-right tabular-nums">
                                {Object.entries(e.revenue)
                                  .filter(([, v]) => v > 0)
                                  .map(([c, v]) => fmtMoney(v, c))
                                  .join(' · ') || <span className="text-black/35">—</span>}
                              </td>
                              <td className="py-2.5 pl-4 text-center">
                                <button
                                  type="button"
                                  aria-pressed={e.isFeatured}
                                  aria-label={
                                    e.isFeatured
                                      ? `Stop featuring ${e.title}`
                                      : `Feature ${e.title}`
                                  }
                                  title={
                                    e.isFeatured
                                      ? 'Featured: click to remove'
                                      : 'Feature on the home page'
                                  }
                                  disabled={busy}
                                  onClick={() =>
                                    change.mutate({ id: e.id, isFeatured: !e.isFeatured })
                                  }
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-black/[0.05]"
                                >
                                  <Star
                                    className={`h-4 w-4 ${e.isFeatured ? 'fill-[#fbb02d] text-[#fbb02d]' : 'text-black/30'}`}
                                  />
                                </button>
                              </td>
                              <td className="py-2.5 pl-3">
                                <Select<Status>
                                  aria-label={`Status of ${e.title}`}
                                  value={e.status}
                                  onChange={(s) => {
                                    if (s === e.status) return;
                                    if (
                                      s === 'cancelled' &&
                                      !confirm(
                                        `Cancel "${e.title}"? It will show as cancelled to everyone.`
                                      )
                                    )
                                      return;
                                    change.mutate({ id: e.id, status: s });
                                  }}
                                  options={STATUS_OPTIONS}
                                  align="right"
                                  className="!w-32"
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
                <Pager page={d.page} pageSize={d.pageSize} matching={d.matching} onPage={setPage} />
              </Card>
            </div>
          );
        }}
      </Loadable>
    </>
  );
};
