import React from 'react';
import { Monitor, Smartphone, Tablet } from 'lucide-react';
import { useAdmin } from '../api';
import { BarList, Columns, TimeChart } from '../charts';
import { fmtDuration, fmtNum, fmtPct } from '../format';
import { Card, Loadable, PageHeader, RangePicker, SourceNote, StatTile, useRange } from '../ui';

interface ScreenTimeData {
  bucket: 'day' | 'week' | 'month';
  totals: {
    sessions: number;
    avgMs: { value: number; change: number | null };
    medianMs: number;
    totalHours: number;
    engagedShare: number;
  };
  distribution: Array<{ label: string; sessions: number }>;
  devices: Array<{ label: string; avgMs: number; sessions: number }>;
  pages: Array<{ label: string; views: number; avgMs: number; totalMs: number }>;
  series: Array<{ t: string; avgMs: number }>;
}

const DEVICE_ICON: Record<string, React.ReactNode> = {
  Mobile: <Smartphone className="h-4 w-4 text-black/45" />,
  Tablet: <Tablet className="h-4 w-4 text-black/45" />,
  Desktop: <Monitor className="h-4 w-4 text-black/45" />,
};

export const ScreenTime: React.FC = () => {
  const [range] = useRange();
  const q = useAdmin<ScreenTimeData>('screen-time', { range });
  return (
    <>
      <PageHeader title="Screen time" sub="How long people stay, and where they spend it.">
        <RangePicker />
      </PageHeader>
      <Loadable isPending={q.isPending} error={q.error} isFetching={q.isFetching}>
        {() => {
          const d = q.data!;
          const t = d.totals;
          return (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatTile
                  label="Average visit"
                  value={fmtDuration(t.avgMs.value)}
                  change={t.avgMs.change}
                />
                <StatTile
                  label="Typical visit"
                  value={fmtDuration(t.medianMs)}
                  hint="Half of visits are shorter"
                />
                <StatTile
                  label="Engaged visits"
                  value={fmtPct(t.engagedShare)}
                  hint="Stayed a minute or more"
                />
                <StatTile
                  label="Total time on Pingvite"
                  value={
                    t.totalHours >= 1
                      ? `${t.totalHours.toFixed(t.totalHours < 10 ? 1 : 0)} h`
                      : fmtDuration(t.totalHours * 3_600_000)
                  }
                  hint={`${fmtNum(t.sessions)} visits`}
                />
              </div>
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
                <Card title="Average visit over time" className="lg:col-span-3">
                  <TimeChart
                    data={d.series}
                    bucket={d.bucket}
                    format={fmtDuration}
                    caption="Average visit length over time"
                    series={[{ key: 'avgMs', label: 'Average visit' }]}
                  />
                </Card>
                <Card
                  title="How long visits last"
                  sub="Number of visits in each band"
                  className="lg:col-span-2"
                >
                  <Columns
                    caption="Visits by length"
                    rows={d.distribution.map((x) => ({ label: x.label, value: x.sessions }))}
                  />
                </Card>
              </div>
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <Card
                  title="Where time is spent"
                  sub="Total reading time per page"
                  className="lg:col-span-2"
                >
                  {d.pages.length === 0 ? (
                    <p className="py-6 text-center text-sm text-black/50">
                      Nothing yet for this period.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-black/10 text-left text-xs text-black/55">
                            <th className="py-2 font-bold">Page</th>
                            <th className="py-2 text-right font-bold">Views</th>
                            <th className="py-2 text-right font-bold">Average</th>
                            <th className="py-2 text-right font-bold">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-black/[0.06]">
                          {d.pages.map((p) => (
                            <tr key={p.label}>
                              <td className="max-w-[260px] truncate py-2 font-semibold">
                                {p.label}
                              </td>
                              <td className="py-2 text-right tabular-nums">{fmtNum(p.views)}</td>
                              <td className="py-2 text-right tabular-nums">
                                {fmtDuration(p.avgMs)}
                              </td>
                              <td className="py-2 text-right font-extrabold tabular-nums">
                                {fmtDuration(p.totalMs)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Card>
                <Card title="By device" sub="Average visit">
                  <BarList
                    caption="Average visit by device"
                    valueLabel="Average visit"
                    format={fmtDuration}
                    rows={d.devices.map((x) => ({
                      label: x.label,
                      value: x.avgMs,
                      sub: `${fmtNum(x.sessions)} visits`,
                      icon: DEVICE_ICON[x.label],
                    }))}
                  />
                </Card>
              </div>
              <SourceNote>
                Time counts only while the page is open and on screen: a tab left in the background
                does not add up. Very short glances (under half a second) are left out, and a single
                page view is capped at 30 minutes.
              </SourceNote>
            </div>
          );
        }}
      </Loadable>
    </>
  );
};
