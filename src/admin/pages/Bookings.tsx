import React, { useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { adminFetch, useAdmin } from '../api';
import { fmtDate, fmtDateTime, fmtMoney, fmtNum } from '../format';
import { Badge, Card, Loadable, PageHeader, Pager, Pills, SearchField, StatTile } from '../ui';

type Status = 'confirmed' | 'pending' | 'cancelled' | 'refunded';

interface Booking {
  id: string;
  bookingCode: string;
  totalAmount: number;
  currency: string;
  status: Status;
  createdAt: string;
  tickets: number;
  user: { name: string; email: string };
  event: { title: string; slug: string; city: string; startTime: string };
}

interface BookingsData {
  totals: {
    all: number;
    byStatus: Partial<Record<Status, number>>;
    revenue: Array<{ currency: string; amount: number; count: number }>;
    revenueMonth: Array<{ currency: string; amount: number; count: number }>;
  };
  page: number;
  pageSize: number;
  matching: number;
  bookings: Booking[];
}

const TONE: Record<Status, 'good' | 'warn' | 'bad' | 'plain'> = {
  confirmed: 'good',
  pending: 'warn',
  cancelled: 'bad',
  refunded: 'plain',
};

const csvCell = (v: string | number) => {
  const s = String(v);
  // Quote, and stop spreadsheet apps reading a cell as a formula.
  return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

export const Bookings: React.FC = () => {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'all' | Status>('all');
  const [page, setPage] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const filters = { q, status: status === 'all' ? undefined : status };
  const query = useAdmin<BookingsData>('bookings', { ...filters, page });

  const exportCsv = async (matching: number, pageSize: number) => {
    setExporting(true);
    setExportError('');
    try {
      const pages = Math.min(40, Math.ceil(matching / pageSize));
      const all: Booking[] = [];
      for (let p = 0; p < pages; p++) {
        const res = await adminFetch<BookingsData>('bookings', { params: { ...filters, page: p } });
        all.push(...res.bookings);
      }
      const rows = [
        [
          'Booking code',
          'Booked at',
          'Name',
          'Email',
          'Event',
          'City',
          'Event date',
          'Tickets',
          'Amount',
          'Currency',
          'Status',
        ],
        ...all.map((b) => [
          b.bookingCode,
          new Date(b.createdAt).toISOString(),
          b.user.name,
          b.user.email,
          b.event.title,
          b.event.city,
          new Date(b.event.startTime).toISOString().slice(0, 10),
          b.tickets,
          b.totalAmount,
          b.currency,
          b.status,
        ]),
      ];
      const blob = new Blob(['\ufeff' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n')], {
        type: 'text/csv;charset=utf-8',
      });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `pingvite-bookings-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'The export failed.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Bookings"
        sub="Every ticket order, with who booked, for what, and what they paid."
      />
      <Loadable isPending={query.isPending} error={query.error} isFetching={query.isFetching}>
        {() => {
          const d = query.data!;
          const money = (rows: BookingsData['totals']['revenue']) =>
            rows.length
              ? rows.map((r) => fmtMoney(r.amount, r.currency)).join(' · ')
              : fmtMoney(0, 'INR');
          return (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatTile
                  label="All bookings"
                  value={fmtNum(d.totals.all)}
                  hint={`${fmtNum(d.totals.byStatus.confirmed ?? 0)} confirmed`}
                />
                <StatTile
                  label="Revenue, all time"
                  value={money(d.totals.revenue)}
                  hint="Confirmed bookings"
                />
                <StatTile
                  label="Revenue, last 30 days"
                  value={money(d.totals.revenueMonth)}
                  hint={`${fmtNum(d.totals.revenueMonth.reduce((n, r) => n + r.count, 0))} bookings`}
                />
                <StatTile
                  label="Cancelled or refunded"
                  value={fmtNum(
                    (d.totals.byStatus.cancelled ?? 0) + (d.totals.byStatus.refunded ?? 0)
                  )}
                  hint={`${fmtNum(d.totals.byStatus.pending ?? 0)} pending`}
                />
              </div>
              <Card>
                <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <SearchField
                    value={q}
                    onChange={(v) => {
                      setQ(v);
                      setPage(0);
                    }}
                    placeholder="Search code, name, email or event"
                  />
                  <div className="flex flex-wrap items-center gap-3">
                    <Pills
                      label="Status"
                      value={status}
                      onChange={(v) => {
                        setStatus(v);
                        setPage(0);
                      }}
                      options={[
                        { value: 'all' as const, label: 'All', count: d.totals.all },
                        ...(['confirmed', 'pending', 'cancelled', 'refunded'] as const).map(
                          (s) => ({
                            value: s,
                            label: s[0].toUpperCase() + s.slice(1),
                            count: d.totals.byStatus[s] ?? 0,
                          })
                        ),
                      ]}
                    />
                    <button
                      type="button"
                      onClick={() => exportCsv(d.matching, d.pageSize)}
                      disabled={exporting || d.matching === 0}
                      className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-bold text-black/75 transition hover:border-black/30 disabled:opacity-50"
                    >
                      {exporting ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Download className="h-3.5 w-3.5" />
                      )}
                      Export CSV
                    </button>
                  </div>
                </div>
                {exportError && (
                  <p
                    role="alert"
                    className="mb-3 rounded-xl bg-danger/10 px-3 py-2 text-xs font-semibold text-danger"
                  >
                    {exportError}
                  </p>
                )}
                {d.bookings.length === 0 ? (
                  <p className="py-10 text-center text-sm text-black/50">No bookings match.</p>
                ) : (
                  <div className="-mx-5 overflow-x-auto px-5">
                    <table className="w-full min-w-[760px] text-sm">
                      <thead>
                        <tr className="border-b border-black/10 text-left text-xs text-black/55">
                          <th className="py-2 font-bold">Booking</th>
                          <th className="py-2 font-bold">Booked by</th>
                          <th className="py-2 font-bold">Event</th>
                          <th className="py-2 text-right font-bold">Tickets</th>
                          <th className="py-2 text-right font-bold">Amount</th>
                          <th className="py-2 pl-4 font-bold">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/[0.06]">
                        {d.bookings.map((b) => (
                          <tr key={b.id}>
                            <td className="py-2.5 pr-3">
                              <div className="font-mono text-xs font-bold">{b.bookingCode}</div>
                              <div className="text-xs text-black/50">
                                {fmtDateTime(b.createdAt)}
                              </div>
                            </td>
                            <td className="py-2.5 pr-3">
                              <div className="font-semibold">{b.user.name}</div>
                              <div className="text-xs text-black/50">{b.user.email}</div>
                            </td>
                            <td className="max-w-[260px] py-2.5 pr-3">
                              <div className="truncate font-semibold">{b.event.title}</div>
                              <div className="text-xs text-black/50">
                                {b.event.city} · {fmtDate(b.event.startTime)}
                              </div>
                            </td>
                            <td className="py-2.5 text-right tabular-nums">{b.tickets}</td>
                            <td className="whitespace-nowrap py-2.5 text-right font-extrabold tabular-nums">
                              {fmtMoney(b.totalAmount, b.currency)}
                            </td>
                            <td className="py-2.5 pl-4">
                              <Badge tone={TONE[b.status] ?? 'plain'}>
                                {b.status[0].toUpperCase() + b.status.slice(1)}
                              </Badge>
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
