import React, { useState } from 'react';
import { CheckCircle2, CircleDashed, ExternalLink, Loader2, LogOut } from 'lucide-react';
import { session, useAdmin, useAdminChange } from '../api';
import { fmtDate, fmtNum } from '../format';
import { Badge, Card, Loadable, PageHeader } from '../ui';

interface SettingsData {
  env: Array<{ key: string; set: boolean; purpose: string }>;
  analytics: { events: number; oldest: string | null };
}

export const SettingsPage: React.FC = () => {
  const q = useAdmin<SettingsData>('settings');
  const purge = useAdminChange<{ days: number }>('purge', 'POST');
  const [days, setDays] = useState(180);
  const [result, setResult] = useState('');

  return (
    <>
      <PageHeader title="Settings" sub="Server setup, analytics data and your admin session." />
      <Loadable isPending={q.isPending} error={q.error} isFetching={q.isFetching}>
        {() => {
          const d = q.data!;
          const vercelReady =
            d.env.some((e) => e.key === 'VERCEL_TOKEN' && e.set) &&
            d.env.some((e) => e.key === 'VERCEL_PROJECT_ID' && e.set);
          return (
            <div className="grid gap-6 lg:grid-cols-2">
              <Card
                title="Server settings"
                sub="Set in Vercel under Settings → Environment Variables. Values are never shown here."
                className="lg:row-span-2"
              >
                <ul className="divide-y divide-black/[0.06]">
                  {d.env.map((e) => (
                    <li key={e.key} className="flex items-center gap-3 py-2.5">
                      {e.set ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-olive" aria-hidden="true" />
                      ) : (
                        <CircleDashed
                          className="h-4 w-4 shrink-0 text-black/35"
                          aria-hidden="true"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="break-all font-mono text-xs font-bold">{e.key}</div>
                        <div className="text-xs text-black/50">{e.purpose}</div>
                      </div>
                      <Badge tone={e.set ? 'good' : 'plain'}>{e.set ? 'Set' : 'Not set'}</Badge>
                    </li>
                  ))}
                </ul>
              </Card>

              <Card
                title="Vercel Web Analytics"
                sub={
                  vercelReady
                    ? 'Connected: Vercel numbers show on Overview and Visitors.'
                    : 'Optional: see Vercel’s own numbers next to Pingvite’s.'
                }
              >
                <ol className="list-decimal space-y-2 pl-5 text-sm text-black/75">
                  <li>
                    In the Vercel dashboard, open the project and turn on <b>Analytics</b>. The site
                    already sends page views to it.
                  </li>
                  <li>
                    Create a token under <b>Account Settings → Tokens</b> and add it as{' '}
                    <code className="font-mono text-xs">VERCEL_TOKEN</code>.
                  </li>
                  <li>
                    Copy the Project ID from <b>Project Settings → General</b> into{' '}
                    <code className="font-mono text-xs">VERCEL_PROJECT_ID</code>. If the project
                    belongs to a team, add the team ID as{' '}
                    <code className="font-mono text-xs">VERCEL_TEAM_ID</code>.
                  </li>
                  <li>Redeploy so the settings take effect.</li>
                </ol>
                <a
                  href="https://vercel.com/docs/analytics"
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#e15403] hover:underline"
                >
                  Vercel Analytics docs <ExternalLink className="h-3 w-3" />
                </a>
                <p className="mt-3 text-xs text-black/50">
                  On the free Hobby plan Vercel keeps one month of data and does not show custom
                  events. Pingvite&apos;s own tracking has neither limit.
                </p>
              </Card>

              <Card
                title="Analytics data"
                sub="Pingvite's own anonymous tracking, stored in your database"
              >
                <dl className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-black/[0.03] p-3">
                    <dt className="text-xs text-black/55">Records</dt>
                    <dd className="text-lg font-extrabold tabular-nums">
                      {fmtNum(d.analytics.events)}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-black/[0.03] p-3">
                    <dt className="text-xs text-black/55">Oldest record</dt>
                    <dd className="text-lg font-extrabold">
                      {d.analytics.oldest ? fmtDate(d.analytics.oldest) : '—'}
                    </dd>
                  </div>
                </dl>
                <form
                  className="mt-4 flex flex-wrap items-end gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    setResult('');
                    if (
                      !confirm(
                        `Delete tracking records older than ${days} days? This cannot be undone.`
                      )
                    )
                      return;
                    purge.mutate(
                      { days },
                      {
                        onSuccess: (r) =>
                          setResult(
                            `Deleted ${fmtNum((r as { deleted: number }).deleted)} records.`
                          ),
                      }
                    );
                  }}
                >
                  <label className="text-xs font-bold text-black/70">
                    Delete records older than
                    <span className="mt-1.5 flex items-center gap-2">
                      <input
                        type="number"
                        min={30}
                        max={3650}
                        value={days}
                        onChange={(e) => setDays(Math.max(30, Number(e.target.value) || 30))}
                        className="w-24 rounded-xl border border-black/15 bg-white px-3 py-2 text-sm outline-none focus:border-[#fb6107] focus:ring-4 focus:ring-[#fb6107]/15"
                      />
                      <span className="font-semibold text-black/55">days</span>
                    </span>
                  </label>
                  <button
                    type="submit"
                    disabled={purge.isPending || !d.analytics.events}
                    className="inline-flex items-center gap-1.5 rounded-full border border-danger/30 px-4 py-2 text-sm font-bold text-danger transition hover:bg-danger/5 disabled:opacity-50"
                  >
                    {purge.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Delete old
                    records
                  </button>
                </form>
                {result && <p className="mt-2 text-xs font-semibold text-olive">{result}</p>}
                {purge.error && (
                  <p className="mt-2 text-xs font-semibold text-danger">{purge.error.message}</p>
                )}
                <p className="mt-3 text-xs text-black/50">
                  Records hold no names or emails: a random visitor ID, the page, the country and
                  the device type. Visitors who turn on Do Not Track are not counted.
                </p>
              </Card>

              <Card title="Your session">
                <p className="text-sm text-black/65">
                  You stay signed in on this device for 12 hours. Changing{' '}
                  <code className="font-mono text-xs">ADMIN_PASSWORD</code> signs everyone out.
                </p>
                <button
                  type="button"
                  onClick={() => session.set(null)}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-black/15 px-4 py-2 text-sm font-bold transition hover:border-black/40"
                >
                  <LogOut className="h-4 w-4" /> Sign out
                </button>
              </Card>
            </div>
          );
        }}
      </Loadable>
    </>
  );
};
