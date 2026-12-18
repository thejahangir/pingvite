import React, { useState } from 'react';
import { BadgeCheck } from 'lucide-react';
import { useAdmin } from '../api';
import { fmtAgo, fmtDate, fmtMoney, fmtNum } from '../format';
import { Badge, Card, Loadable, PageHeader, Pager, Pills, SearchField, StatTile } from '../ui';

interface UsersData {
  totals: { all: number; hosts: number; attendees: number; verified: number; newThisMonth: number };
  page: number;
  pageSize: number;
  matching: number;
  users: Array<{
    id: string;
    name: string;
    email: string;
    role: 'organizer' | 'attendee';
    isVerified: boolean;
    avatarUrl: string | null;
    createdAt: string;
    bookings: number;
    events: number;
    spent: Array<{ currency: string; amount: number }>;
  }>;
}

type Role = 'all' | 'organizer' | 'attendee';

export const Initials: React.FC<{ name: string; src?: string | null }> = ({ name, src }) =>
  src ? (
    <img src={src} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" />
  ) : (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#fb6107]/10 text-xs font-extrabold text-[#e15403]">
      {name
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase())
        .join('')}
    </span>
  );

export const UsersPage: React.FC = () => {
  const [q, setQ] = useState('');
  const [role, setRole] = useState<Role>('all');
  const [page, setPage] = useState(0);
  const query = useAdmin<UsersData>('users', { q, role: role === 'all' ? undefined : role, page });

  return (
    <>
      <PageHeader title="Users" sub="Everyone with a Pingvite account: hosts and attendees." />
      <Loadable isPending={query.isPending} error={query.error} isFetching={query.isFetching}>
        {() => {
          const d = query.data!;
          return (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatTile
                  label="All users"
                  value={fmtNum(d.totals.all)}
                  hint={`${fmtNum(d.totals.newThisMonth)} joined in the last 30 days`}
                />
                <StatTile label="Hosts" value={fmtNum(d.totals.hosts)} hint="Can publish events" />
                <StatTile label="Attendees" value={fmtNum(d.totals.attendees)} />
                <StatTile
                  label="Verified"
                  value={fmtNum(d.totals.verified)}
                  hint={
                    d.totals.all
                      ? `${Math.round((d.totals.verified / d.totals.all) * 100)}% of users`
                      : undefined
                  }
                />
              </div>
              <Card>
                <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <SearchField
                    value={q}
                    onChange={(v) => {
                      setQ(v);
                      setPage(0);
                    }}
                    placeholder="Search name or email"
                  />
                  <Pills<Role>
                    label="Role"
                    value={role}
                    onChange={(v) => {
                      setRole(v);
                      setPage(0);
                    }}
                    options={[
                      { value: 'all', label: 'Everyone', count: d.totals.all },
                      { value: 'organizer', label: 'Hosts', count: d.totals.hosts },
                      { value: 'attendee', label: 'Attendees', count: d.totals.attendees },
                    ]}
                  />
                </div>
                {d.users.length === 0 ? (
                  <p className="py-10 text-center text-sm text-black/50">No users match.</p>
                ) : (
                  <div className="-mx-5 overflow-x-auto px-5">
                    <table className="w-full min-w-[680px] text-sm">
                      <thead>
                        <tr className="border-b border-black/10 text-left text-xs text-black/55">
                          <th className="py-2 font-bold">User</th>
                          <th className="py-2 font-bold">Role</th>
                          <th className="py-2 text-right font-bold">Bookings</th>
                          <th className="py-2 text-right font-bold">Events hosted</th>
                          <th className="py-2 text-right font-bold">Spent</th>
                          <th className="py-2 text-right font-bold">Joined</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/[0.06]">
                        {d.users.map((u) => (
                          <tr key={u.id}>
                            <td className="py-2.5 pr-3">
                              <div className="flex items-center gap-3">
                                <Initials name={u.name} src={u.avatarUrl} />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1 font-semibold">
                                    <span className="truncate">{u.name}</span>
                                    {u.isVerified && (
                                      <BadgeCheck
                                        className="h-4 w-4 shrink-0 text-olive"
                                        aria-label="Verified"
                                      />
                                    )}
                                  </div>
                                  <div className="truncate text-xs text-black/50">{u.email}</div>
                                </div>
                              </div>
                            </td>
                            <td className="py-2.5">
                              {u.role === 'organizer' ? (
                                <Badge tone="brand">Host</Badge>
                              ) : (
                                <Badge>Attendee</Badge>
                              )}
                            </td>
                            <td className="py-2.5 text-right tabular-nums">{fmtNum(u.bookings)}</td>
                            <td className="py-2.5 text-right tabular-nums">{fmtNum(u.events)}</td>
                            <td className="py-2.5 text-right tabular-nums">
                              {u.spent.length ? (
                                u.spent.map((s) => fmtMoney(s.amount, s.currency)).join(' · ')
                              ) : (
                                <span className="text-black/35">—</span>
                              )}
                            </td>
                            <td
                              className="py-2.5 text-right text-xs text-black/55"
                              title={fmtDate(u.createdAt)}
                            >
                              {fmtAgo(u.createdAt)}
                            </td>
                          </tr>
                        ))}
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
