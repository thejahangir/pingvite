import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Video } from 'lucide-react';
import { useAdmin, useAdminChange } from '../api';
import { BarList } from '../charts';
import { fmtAgo, fmtDateTime, fmtNum, OCCASION_LABELS } from '../format';
import { Badge, Card, Loadable, PageHeader, Pager, Pills, SearchField, StatTile } from '../ui';

interface CelebrationsData {
  totals: { all: number; active: number; cancelled: number; rsvps: number };
  occasions: Array<{ label: string; count: number }>;
  page: number;
  pageSize: number;
  matching: number;
  celebrations: Array<{
    id: string;
    slug: string;
    occasion: string;
    title: string;
    hostName: string;
    startsAt: string;
    isOnline: boolean;
    status: 'active' | 'cancelled';
    createdAt: string;
    photoUrl: string | null;
    going: number;
    maybe: number;
    no: number;
  }>;
}

const occasion = (o: string) => OCCASION_LABELS[o] ?? o.replace(/-/g, ' ');

export const Celebrations: React.FC = () => {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'all' | 'active' | 'cancelled'>('all');
  const [page, setPage] = useState(0);
  const query = useAdmin<CelebrationsData>('celebrations', {
    q,
    status: status === 'all' ? undefined : status,
    page,
  });
  const change = useAdminChange<{ id: string; status: 'active' | 'cancelled' }>(
    'celebrations',
    'PATCH'
  );

  return (
    <>
      <PageHeader
        title="Celebrations"
        sub="Personal invitations: birthdays, weddings, get-togethers. Hosts share these by private link."
      />
      <Loadable isPending={query.isPending} error={query.error} isFetching={query.isFetching}>
        {() => {
          const d = query.data!;
          return (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatTile label="All celebrations" value={fmtNum(d.totals.all)} />
                <StatTile label="Active" value={fmtNum(d.totals.active)} />
                <StatTile label="Cancelled" value={fmtNum(d.totals.cancelled)} />
                <StatTile
                  label="Guest replies"
                  value={fmtNum(d.totals.rsvps)}
                  hint={
                    d.totals.all
                      ? `${(d.totals.rsvps / d.totals.all).toFixed(1)} per celebration`
                      : undefined
                  }
                />
              </div>
              <div className="grid gap-6 lg:grid-cols-3">
                <Card title="By occasion" className="lg:col-span-1">
                  <BarList
                    caption="Celebrations by occasion"
                    valueLabel="Celebrations"
                    rows={d.occasions.map((o) => ({ label: occasion(o.label), value: o.count }))}
                    empty="No celebrations yet."
                  />
                </Card>
                <Card className="lg:col-span-2">
                  <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <SearchField
                      value={q}
                      onChange={(v) => {
                        setQ(v);
                        setPage(0);
                      }}
                      placeholder="Search title or host"
                    />
                    <Pills
                      label="Status"
                      value={status}
                      onChange={(v) => {
                        setStatus(v);
                        setPage(0);
                      }}
                      options={[
                        { value: 'all', label: 'All' },
                        { value: 'active', label: 'Active' },
                        { value: 'cancelled', label: 'Cancelled' },
                      ]}
                    />
                  </div>
                  {change.error && (
                    <p
                      role="alert"
                      className="mb-3 rounded-xl bg-danger/10 px-3 py-2 text-xs font-semibold text-danger"
                    >
                      {change.error.message}
                    </p>
                  )}
                  {d.celebrations.length === 0 ? (
                    <p className="py-10 text-center text-sm text-black/50">
                      No celebrations match.
                    </p>
                  ) : (
                    <ul className="divide-y divide-black/[0.06]">
                      {d.celebrations.map((c) => {
                        const busy = change.isPending && change.variables?.id === c.id;
                        const cancelled = c.status === 'cancelled';
                        return (
                          <li
                            key={c.id}
                            className={`flex flex-wrap items-center gap-3 py-3 ${busy ? 'opacity-60' : ''}`}
                          >
                            {c.photoUrl ? (
                              <img
                                src={c.photoUrl}
                                alt=""
                                className="h-11 w-11 shrink-0 rounded-xl object-cover"
                              />
                            ) : (
                              <span
                                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#fbb02d]/20 text-lg"
                                aria-hidden="true"
                              >
                                🎉
                              </span>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <Link
                                  to={`/celebrate/${c.slug}`}
                                  target="_blank"
                                  className="group inline-flex min-w-0 items-center gap-1 font-semibold hover:text-[#e15403]"
                                >
                                  <span className="truncate">{c.title}</span>
                                  <ExternalLink
                                    className="h-3 w-3 shrink-0 opacity-0 group-hover:opacity-100"
                                    aria-hidden="true"
                                  />
                                </Link>
                                <Badge>{occasion(c.occasion)}</Badge>
                                {c.isOnline && (
                                  <Badge>
                                    <Video className="h-3 w-3" aria-hidden="true" /> Online
                                  </Badge>
                                )}
                                {cancelled && <Badge tone="bad">Cancelled</Badge>}
                              </div>
                              <div className="mt-0.5 text-xs text-black/50">
                                By {c.hostName} · {fmtDateTime(c.startsAt)} · created{' '}
                                {fmtAgo(c.createdAt)}
                              </div>
                            </div>
                            <div className="flex items-center gap-4 text-xs tabular-nums">
                              <span title="Guests coming, counting the people they bring">
                                <span className="font-extrabold">{c.going}</span>{' '}
                                <span className="text-black/50">going</span>
                              </span>
                              <span>
                                <span className="font-extrabold">{c.maybe}</span>{' '}
                                <span className="text-black/50">maybe</span>
                              </span>
                              <span>
                                <span className="font-extrabold">{c.no}</span>{' '}
                                <span className="text-black/50">no</span>
                              </span>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  if (
                                    !cancelled &&
                                    !confirm(
                                      `Cancel "${c.title}"? Guests will see that it is cancelled.`
                                    )
                                  )
                                    return;
                                  change.mutate({
                                    id: c.id,
                                    status: cancelled ? 'active' : 'cancelled',
                                  });
                                }}
                                className={`rounded-full border px-3 py-1.5 font-bold transition ${
                                  cancelled
                                    ? 'border-black/10 text-black/70 hover:border-black/30'
                                    : 'border-danger/30 text-danger hover:bg-danger/5'
                                }`}
                              >
                                {cancelled ? 'Restore' : 'Cancel'}
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  <Pager
                    page={d.page}
                    pageSize={d.pageSize}
                    matching={d.matching}
                    onPage={setPage}
                  />
                </Card>
              </div>
            </div>
          );
        }}
      </Loadable>
    </>
  );
};
