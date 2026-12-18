import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAdmin } from '../api';
import { BarList, TimeChart } from '../charts';
import { countryName, fmtNum, fmtPct } from '../format';
import {
  Card,
  Loadable,
  PageHeader,
  Pills,
  RangePicker,
  SourceNote,
  StatTile,
  useRange,
} from '../ui';

type Row = { label: string; visitors: number; pageviews: number };
interface VisitorsData {
  bucket: 'day' | 'week' | 'month';
  totals: {
    visitors: { value: number; change: number | null };
    newVisitors: number;
    returning: number;
    pageviews: { value: number; change: number | null };
    sessions: number;
    pagesPerSession: number;
    bounceRate: number;
  };
  series: Array<{ t: string; visitors: number; newVisitors: number }>;
  countries: Row[];
  devices: Row[];
  browsers: Row[];
  referrers: Row[];
  pages: Row[];
  landing: Array<{ label: string; sessions: number }>;
  vercel:
    | { configured: false }
    | { configured: true; error: string }
    | {
        configured: true;
        error?: undefined;
        totals: { visitors: number; pageviews: number };
        series: Array<{ t: string; visitors: number; pageviews: number }>;
        countries: Row[];
        devices: Row[];
        browsers: Row[];
        os: Row[];
        referrers: Row[];
        pages: Row[];
      };
}

const share = (rows: Row[], total: number) =>
  rows.map((r) => ({
    label: r.label,
    value: r.visitors,
    sub: total ? fmtPct(r.visitors / total) : undefined,
  }));

export const Visitors: React.FC = () => {
  const [range] = useRange();
  const [source, setSource] = useState<'pingvite' | 'vercel'>('pingvite');
  const q = useAdmin<VisitorsData>('visitors', { range });

  return (
    <>
      <PageHeader title="Visitors" sub="Who comes to Pingvite, from where, and on what.">
        <Pills
          label="Source"
          value={source}
          onChange={setSource}
          options={[
            { value: 'pingvite', label: 'Pingvite tracking' },
            { value: 'vercel', label: 'Vercel Web Analytics' },
          ]}
        />
        <RangePicker />
      </PageHeader>
      <Loadable isPending={q.isPending} error={q.error} isFetching={q.isFetching}>
        {() => {
          const d = q.data!;
          if (source === 'vercel') return <VercelView d={d} />;
          const t = d.totals;
          return (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
                <StatTile
                  label="Visitors"
                  value={fmtNum(t.visitors.value)}
                  change={t.visitors.change}
                />
                <StatTile
                  label="New visitors"
                  value={fmtNum(t.newVisitors)}
                  hint={
                    t.visitors.value
                      ? `${fmtPct(t.newVisitors / t.visitors.value)} of visitors`
                      : undefined
                  }
                />
                <StatTile
                  label="Returning"
                  value={fmtNum(t.returning)}
                  hint="Came back after an earlier visit"
                />
                <StatTile
                  label="Page views"
                  value={fmtNum(t.pageviews.value)}
                  change={t.pageviews.change}
                />
                <StatTile
                  label="Pages per visit"
                  value={t.pagesPerSession.toFixed(1)}
                  hint={`${fmtNum(t.sessions)} visits`}
                />
                <StatTile
                  label="Single-page visits"
                  value={fmtPct(t.bounceRate)}
                  hint="Left after one page"
                />
              </div>
              <Card title="Visitors over time" sub="Everyone, and those here for the first time">
                <TimeChart
                  data={d.series}
                  bucket={d.bucket}
                  caption="Visitors and new visitors over time"
                  series={[
                    { key: 'visitors', label: 'Visitors' },
                    { key: 'newVisitors', label: 'New visitors' },
                  ]}
                />
              </Card>
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <Card title="Countries">
                  <BarList
                    caption="Visitors by country"
                    valueLabel="Visitors"
                    rows={share(
                      d.countries.map((c) => ({ ...c, label: countryName(c.label) })),
                      t.visitors.value
                    )}
                  />
                </Card>
                <Card title="Devices">
                  <BarList
                    caption="Visitors by device"
                    valueLabel="Visitors"
                    rows={share(d.devices, t.visitors.value)}
                  />
                </Card>
                <Card title="Browsers">
                  <BarList
                    caption="Visitors by browser"
                    valueLabel="Visitors"
                    rows={share(d.browsers, t.visitors.value)}
                  />
                </Card>
                <Card title="Where they came from" sub="Other sites that sent visitors">
                  <BarList
                    caption="Referring sites"
                    valueLabel="Visitors"
                    empty="No visits from other sites yet."
                    rows={d.referrers.map((r) => ({ label: r.label, value: r.visitors }))}
                  />
                </Card>
                <Card title="First page" sub="Where visits start">
                  <BarList
                    caption="Landing pages"
                    valueLabel="Visits"
                    rows={d.landing.map((r) => ({ label: r.label, value: r.sessions }))}
                  />
                </Card>
                <Card title="Most viewed pages">
                  <BarList
                    caption="Pages by views"
                    valueLabel="Page views"
                    rows={d.pages.map((r) => ({ label: r.label, value: r.pageviews }))}
                  />
                </Card>
              </div>
              <SourceNote>
                Counted by Pingvite&apos;s anonymous tracking: a random id per browser, no names or
                emails. Countries come from Vercel&apos;s network, so they show as Unknown when
                running locally. Private links (invitations, shortlists, celebrations) are counted
                without their address.
              </SourceNote>
            </div>
          );
        }}
      </Loadable>
    </>
  );
};

const VercelView: React.FC<{ d: VisitorsData }> = ({ d }) => {
  const v = d.vercel;
  if (!v.configured) {
    return (
      <Card title="Connect Vercel Web Analytics">
        <p className="text-sm text-black/65">
          Pingvite already sends page views to Vercel Web Analytics. To read them here, add a Vercel
          access token and the project id to the server:{' '}
          <code className="font-mono text-xs">VERCEL_TOKEN</code> and{' '}
          <code className="font-mono text-xs">VERCEL_PROJECT_ID</code> (and{' '}
          <code className="font-mono text-xs">VERCEL_TEAM_ID</code> if the project belongs to a
          team).
        </p>
        <Link
          to="/admin/settings"
          className="mt-3 inline-block text-sm font-bold text-[#e15403] hover:underline"
        >
          See the setup steps →
        </Link>
      </Card>
    );
  }
  if (v.error !== undefined) {
    return (
      <Card title="Vercel Web Analytics did not answer">
        <p className="text-sm text-danger">{v.error}</p>
        <p className="mt-2 text-xs text-black/55">
          On the Hobby plan Vercel keeps one month of data, so longer ranges may be refused. Try 7
          or 30 days.
        </p>
      </Card>
    );
  }
  const total = v.totals.visitors;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3">
        <StatTile label="Visitors (Vercel)" value={fmtNum(v.totals.visitors)} />
        <StatTile label="Page views (Vercel)" value={fmtNum(v.totals.pageviews)} />
      </div>
      <Card title="Visitors over time" sub="As counted by Vercel">
        <TimeChart
          data={v.series}
          bucket={d.bucket}
          caption="Vercel visitors and page views over time"
          series={[
            { key: 'visitors', label: 'Visitors' },
            { key: 'pageviews', label: 'Page views' },
          ]}
        />
      </Card>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card title="Countries">
          <BarList
            caption="Vercel visitors by country"
            rows={share(
              v.countries.map((c) => ({ ...c, label: countryName(c.label) })),
              total
            )}
          />
        </Card>
        <Card title="Devices">
          <BarList caption="Vercel visitors by device" rows={share(v.devices, total)} />
        </Card>
        <Card title="Browsers">
          <BarList caption="Vercel visitors by browser" rows={share(v.browsers, total)} />
        </Card>
        <Card title="Operating systems">
          <BarList caption="Vercel visitors by operating system" rows={share(v.os, total)} />
        </Card>
        <Card title="Referrers">
          <BarList
            caption="Vercel referrers"
            rows={v.referrers.map((r) => ({ label: r.label, value: r.visitors }))}
          />
        </Card>
        <Card title="Pages">
          <BarList
            caption="Vercel pages"
            rows={v.pages.map((r) => ({ label: r.label, value: r.pageviews }))}
          />
        </Card>
      </div>
      <SourceNote>From the Vercel Web Analytics API, production traffic only.</SourceNote>
    </div>
  );
};
