import React from 'react';
import { CheckCircle2, CircleAlert, CircleX, RefreshCw } from 'lucide-react';
import { useAdmin } from '../api';
import { fmtAgo, fmtDateTime, fmtNum } from '../format';
import {
  Badge,
  Card,
  Loadable,
  PageHeader,
  RangePicker,
  SourceNote,
  StatTile,
  useRange,
} from '../ui';

interface HealthData {
  checkedAt: string;
  database: { ok: boolean; ms: number };
  integrations: Array<{ id: string; label: string; ok: boolean; warn?: boolean; detail: string }>;
  records: Record<
    'users' | 'events' | 'bookings' | 'celebrations' | 'analyticsEvents' | 'announcements',
    number
  >;
  errors: {
    last24h: number;
    prev24h: number;
    last7d: number;
    affected7d: number;
    top: Array<{
      type: string;
      name: string;
      count: number;
      people: number;
      last: string;
      path: string;
    }>;
    recent: Array<{
      type: string;
      name: string;
      path: string;
      browser: string;
      device: string;
      createdAt: string;
    }>;
  };
  vitals: Array<{ name: string; p75: number; samples: number }>;
  slowPages: Array<{ label: string; p75: number; samples: number }>;
}

/** Google's Core Web Vitals thresholds: good up to the first, poor past the second. */
const VITALS: Array<{
  name: string;
  label: string;
  what: string;
  good: number;
  poor: number;
  unit: 'ms' | '';
}> = [
  {
    name: 'LCP',
    label: 'Largest paint',
    what: 'When the main content shows',
    good: 2500,
    poor: 4000,
    unit: 'ms',
  },
  {
    name: 'INP',
    label: 'Response to taps',
    what: 'How fast the page reacts',
    good: 200,
    poor: 500,
    unit: 'ms',
  },
  {
    name: 'CLS',
    label: 'Layout shift',
    what: 'How much things jump around',
    good: 0.1,
    poor: 0.25,
    unit: '',
  },
  {
    name: 'FCP',
    label: 'First paint',
    what: 'When anything first shows',
    good: 1800,
    poor: 3000,
    unit: 'ms',
  },
  {
    name: 'TTFB',
    label: 'Server response',
    what: 'Time to the first byte',
    good: 800,
    poor: 1800,
    unit: 'ms',
  },
];

const fmtVital = (v: number, unit: 'ms' | '') =>
  unit === '' ? v.toFixed(2) : v >= 1000 ? `${(v / 1000).toFixed(2)} s` : `${Math.round(v)} ms`;

const rate = (v: number, good: number, poor: number) =>
  v <= good
    ? { label: 'Good', tone: 'good' as const, Icon: CheckCircle2 }
    : v <= poor
      ? { label: 'Needs work', tone: 'warn' as const, Icon: CircleAlert }
      : { label: 'Poor', tone: 'bad' as const, Icon: CircleX };

const RECORD_LABELS: Record<keyof HealthData['records'], string> = {
  users: 'Users',
  events: 'Events',
  bookings: 'Bookings',
  celebrations: 'Celebrations',
  analyticsEvents: 'Tracking records',
  announcements: 'Announcements',
};

export const Health: React.FC = () => {
  const [range] = useRange();
  const q = useAdmin<HealthData>('health', { range });
  return (
    <>
      <PageHeader
        title="App health"
        sub="Is everything working, and is the site fast for the people using it?"
      >
        <button
          type="button"
          onClick={() => q.refetch()}
          className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-bold text-black/70 shadow-sm transition hover:border-black/30"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${q.isFetching ? 'animate-spin' : ''}`} /> Check again
        </button>
        <RangePicker />
      </PageHeader>
      <Loadable isPending={q.isPending} error={q.error} isFetching={q.isFetching}>
        {() => {
          const d = q.data!;
          const problems = d.integrations.filter((i) => !i.ok && !i.warn).length;
          const errChange = d.errors.prev24h
            ? (d.errors.last24h - d.errors.prev24h) / d.errors.prev24h
            : d.errors.last24h
              ? null
              : 0;
          return (
            <div className="space-y-6">
              <div
                className={`flex items-center gap-3 rounded-[20px] border p-4 ${
                  problems ? 'border-danger/30 bg-danger/5' : 'border-[#7cb518]/40 bg-[#7cb518]/10'
                }`}
              >
                {problems ? (
                  <CircleX className="h-6 w-6 shrink-0 text-danger" />
                ) : (
                  <CheckCircle2 className="h-6 w-6 shrink-0 text-olive" />
                )}
                <div>
                  <div className="font-extrabold">
                    {problems
                      ? `${problems} service${problems > 1 ? 's' : ''} need attention`
                      : 'All services are working'}
                  </div>
                  <div className="text-xs text-black/55">Checked {fmtAgo(d.checkedAt)}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatTile
                  label="Database response"
                  value={`${d.database.ms} ms`}
                  hint={d.database.ok ? 'Answering' : 'Not answering'}
                />
                <StatTile
                  label="Errors, last 24 h"
                  value={fmtNum(d.errors.last24h)}
                  change={errChange}
                  goodWhenUp={false}
                  vs="vs the day before"
                />
                <StatTile
                  label="Errors, last 7 days"
                  value={fmtNum(d.errors.last7d)}
                  hint={`${fmtNum(d.errors.affected7d)} visitors affected`}
                />
                <StatTile
                  label="Tracking records"
                  value={fmtNum(d.records.analyticsEvents)}
                  hint="Stored in the database"
                />
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <Card title="Services">
                  <ul className="divide-y divide-black/[0.06]">
                    {d.integrations.map((i) => {
                      const Icon = i.ok ? CheckCircle2 : i.warn ? CircleAlert : CircleX;
                      return (
                        <li key={i.id} className="flex items-start gap-3 py-3">
                          <Icon
                            className={`mt-0.5 h-5 w-5 shrink-0 ${i.ok ? 'text-olive' : i.warn ? 'text-[#c98a00]' : 'text-danger'}`}
                            aria-hidden="true"
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-semibold">{i.label}</div>
                            <div className="break-words text-xs text-black/55">{i.detail}</div>
                          </div>
                          <span className="ml-auto">
                            <Badge tone={i.ok ? 'good' : i.warn ? 'warn' : 'bad'}>
                              {i.ok ? 'OK' : i.warn ? 'Not set up' : 'Problem'}
                            </Badge>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </Card>
                <Card title="Records in the database">
                  <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {(Object.keys(RECORD_LABELS) as Array<keyof HealthData['records']>).map((k) => (
                      <div key={k} className="rounded-xl bg-black/[0.03] p-3">
                        <dt className="text-xs text-black/55">{RECORD_LABELS[k]}</dt>
                        <dd className="text-lg font-extrabold tabular-nums">
                          {fmtNum(d.records[k])}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </Card>
              </div>

              <Card
                title="Speed for real visitors"
                sub="75th percentile: three in four visits were this fast or faster"
              >
                {d.vitals.length === 0 ? (
                  <p className="py-6 text-center text-sm text-black/50">
                    No speed readings in this period yet.
                  </p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    {VITALS.map((v) => {
                      const m = d.vitals.find((x) => x.name === v.name);
                      if (!m) {
                        return (
                          <div key={v.name} className="rounded-xl border border-black/10 p-3">
                            <div className="text-xs font-bold text-black/55">{v.label}</div>
                            <div className="mt-1 text-lg font-extrabold text-black/30">—</div>
                            <div className="text-[11px] text-black/45">{v.what}</div>
                          </div>
                        );
                      }
                      const r = rate(m.p75, v.good, v.poor);
                      return (
                        <div key={v.name} className="rounded-xl border border-black/10 p-3">
                          <div className="flex items-center justify-between gap-2 text-xs font-bold text-black/55">
                            {v.label}
                            <Badge tone={r.tone}>
                              <r.Icon className="h-3 w-3" aria-hidden="true" />
                              {r.label}
                            </Badge>
                          </div>
                          <div className="mt-1 text-xl font-extrabold tabular-nums">
                            {fmtVital(m.p75, v.unit)}
                          </div>
                          <div className="text-[11px] text-black/45">
                            {v.what} · good under {fmtVital(v.good, v.unit)} · {fmtNum(m.samples)}{' '}
                            readings
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
                {d.slowPages.length > 0 && (
                  <div className="mt-5">
                    <h3 className="mb-2 text-sm font-extrabold">
                      Slowest pages to show their main content
                    </h3>
                    <ul className="divide-y divide-black/[0.06] text-sm">
                      {d.slowPages.map((p) => {
                        const r = rate(p.p75, 2500, 4000);
                        return (
                          <li key={p.label} className="flex items-center gap-3 py-2">
                            <span className="min-w-0 flex-1 truncate font-mono text-xs">
                              {p.label}
                            </span>
                            <span className="text-xs text-black/45">
                              {fmtNum(p.samples)} readings
                            </span>
                            <span className="w-16 text-right font-extrabold tabular-nums">
                              {fmtVital(p.p75, 'ms')}
                            </span>
                            <Badge tone={r.tone}>{r.label}</Badge>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </Card>

              <div className="grid gap-6 lg:grid-cols-2">
                <Card title="Most common errors" sub="Last 7 days">
                  {d.errors.top.length === 0 ? (
                    <p className="flex items-center justify-center gap-2 py-6 text-sm text-black/50">
                      <CheckCircle2 className="h-4 w-4 text-olive" /> No errors in the last 7 days.
                    </p>
                  ) : (
                    <ul className="divide-y divide-black/[0.06]">
                      {d.errors.top.map((e) => (
                        <li key={`${e.type}${e.name}`} className="py-2.5">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="break-words text-sm font-semibold">{e.name}</div>
                              <div className="mt-0.5 text-xs text-black/50">
                                <Badge tone={e.type === 'api_error' ? 'warn' : 'bad'}>
                                  {e.type === 'api_error' ? 'Server' : 'Browser'}
                                </Badge>{' '}
                                on <span className="font-mono">{e.path || '/'}</span> · last{' '}
                                {fmtAgo(e.last)}
                              </div>
                            </div>
                            <div className="shrink-0 text-right">
                              <div className="font-extrabold tabular-nums">{fmtNum(e.count)}</div>
                              <div className="text-[11px] text-black/45">
                                {fmtNum(e.people)} people
                              </div>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
                <Card title="Latest errors">
                  {d.errors.recent.length === 0 ? (
                    <p className="py-6 text-center text-sm text-black/50">Nothing recorded.</p>
                  ) : (
                    <ul className="divide-y divide-black/[0.06]">
                      {d.errors.recent.map((e, i) => (
                        <li key={i} className="py-2.5 text-sm">
                          <div className="break-words font-semibold">{e.name}</div>
                          <div className="text-xs text-black/50">
                            {fmtDateTime(e.createdAt)} ·{' '}
                            <span className="font-mono">{e.path || '/'}</span> · {e.browser} on{' '}
                            {e.device}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              </div>

              <SourceNote>
                Errors and speed readings come from visitors&apos; browsers through Pingvite&apos;s
                anonymous tracking. Server errors are API calls that failed with a 5xx status or no
                answer. Full server logs are in the Vercel dashboard under Logs.
              </SourceNote>
            </div>
          );
        }}
      </Loadable>
    </>
  );
};
