import React from 'react';
import { useAdmin } from '../api';
import { TimeChart } from '../charts';
import { FEATURE_LABELS, featureLabel, fmtAgo, fmtNum, fmtPct } from '../format';
import {
  Badge,
  Card,
  Delta,
  Loadable,
  PageHeader,
  RangePicker,
  SourceNote,
  StatTile,
  useRange,
} from '../ui';

interface FeaturesData {
  bucket: 'day' | 'week' | 'month';
  visitors: number;
  totalUses: number;
  features: Array<{
    name: string;
    uses: number;
    people: number;
    adoption: number;
    change: number | null;
    last: string;
  }>;
  series: Array<{ t: string; uses: number }>;
  vercelCustomEvents: boolean;
}

export const Features: React.FC = () => {
  const [range] = useRange();
  const q = useAdmin<FeaturesData>('features', { range });
  return (
    <>
      <PageHeader title="Feature use" sub="Which parts of Pingvite people actually use.">
        <RangePicker />
      </PageHeader>
      <Loadable isPending={q.isPending} error={q.error} isFetching={q.isFetching}>
        {() => {
          const d = q.data!;
          const top = d.features[0];
          const tracked = Object.keys(FEATURE_LABELS);
          const unused = tracked.filter((n) => !d.features.some((f) => f.name === n));
          return (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatTile label="Actions taken" value={fmtNum(d.totalUses)} />
                <StatTile
                  label="Features used"
                  value={`${d.features.length} of ${tracked.length}`}
                />
                <StatTile
                  label="Most used"
                  value={top ? featureLabel(top.name) : '—'}
                  hint={top ? `${fmtNum(top.uses)} times` : undefined}
                />
                <StatTile
                  label="Actions per visitor"
                  value={d.visitors ? (d.totalUses / d.visitors).toFixed(1) : '0'}
                  hint={`${fmtNum(d.visitors)} visitors`}
                />
              </div>
              <Card title="Actions over time">
                <TimeChart
                  data={d.series}
                  bucket={d.bucket}
                  caption="Feature actions over time"
                  series={[{ key: 'uses', label: 'Actions' }]}
                />
              </Card>
              <Card
                title="Every feature"
                sub="Reach is the share of visitors who used it at least once"
              >
                {d.features.length === 0 ? (
                  <p className="py-6 text-center text-sm text-black/50">
                    No features used in this period yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-black/10 text-left text-xs text-black/55">
                          <th className="py-2 font-bold">Feature</th>
                          <th className="py-2 text-right font-bold">Uses</th>
                          <th className="py-2 text-right font-bold">People</th>
                          <th className="w-48 py-2 pl-4 font-bold">Reach</th>
                          <th className="py-2 pl-4 font-bold">Change</th>
                          <th className="py-2 text-right font-bold">Last used</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/[0.06]">
                        {d.features.map((f) => (
                          <tr key={f.name}>
                            <td className="py-2.5">
                              <div className="font-semibold">{featureLabel(f.name)}</div>
                              <div className="text-[11px] text-black/45">
                                {FEATURE_LABELS[f.name]?.area ?? 'Other'}
                              </div>
                            </td>
                            <td className="py-2.5 text-right font-extrabold tabular-nums">
                              {fmtNum(f.uses)}
                            </td>
                            <td className="py-2.5 text-right tabular-nums">{fmtNum(f.people)}</td>
                            <td className="py-2.5 pl-4">
                              <div className="flex items-center gap-2">
                                <div className="h-2 flex-1 rounded-full bg-black/[0.05]">
                                  <div
                                    className="h-full rounded-r-[4px] bg-[#fb6107]"
                                    style={{
                                      width: `${Math.min(100, Math.max(1.5, f.adoption * 100))}%`,
                                    }}
                                  />
                                </div>
                                <span className="w-10 text-right text-xs tabular-nums">
                                  {fmtPct(f.adoption)}
                                </span>
                              </div>
                            </td>
                            <td className="py-2.5 pl-4">
                              <Delta change={f.change} vs="" />
                            </td>
                            <td className="py-2.5 text-right text-xs text-black/55">
                              {fmtAgo(f.last)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
              {unused.length > 0 && (
                <Card
                  title="Not used in this period"
                  sub="Worth a look: hard to find, or not needed?"
                >
                  <div className="flex flex-wrap gap-2">
                    {unused.map((n) => (
                      <Badge key={n}>{featureLabel(n)}</Badge>
                    ))}
                  </div>
                </Card>
              )}
              <SourceNote>
                Each action is counted when it happens, from Pingvite&apos;s anonymous tracking. The
                same actions are also sent to Vercel Web Analytics as custom events; Vercel shows
                those on its Pro plan.
              </SourceNote>
            </div>
          );
        }}
      </Loadable>
    </>
  );
};
