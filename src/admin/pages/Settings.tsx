import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  CircleDashed,
  Eye,
  EyeOff,
  ExternalLink,
  KeyRound,
  Loader2,
  LogOut,
} from 'lucide-react';
import { AdminError, changePassword, session, useAdmin, useAdminChange } from '../api';
import { fmtDate, fmtNum } from '../format';
import { Badge, Card, Loadable, PageHeader } from '../ui';

interface SettingsData {
  env: Array<{ key: string; set: boolean; purpose: string }>;
  analytics: { events: number; oldest: string | null };
  password: { source: 'saved' | 'env' };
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

              <PasswordCard source={d.password.source} />

              <Card title="Your session">
                <p className="text-sm text-black/65">
                  You stay signed in on this device for 12 hours. Changing the admin password signs
                  every other device out.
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

const MIN = 10;
type Field = 'current' | 'next' | 'confirm';

const PasswordCard: React.FC<{ source: 'saved' | 'env' }> = ({ source }) => {
  const client = useQueryClient();
  const [values, setValues] = useState<Record<Field, string>>({
    current: '',
    next: '',
    confirm: '',
  });
  const [show, setShow] = useState(false);
  const [error, setError] = useState<{ field?: Field; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const update = (field: Field) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    setError(null);
    setDone(false);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (values.next.length < MIN)
      return setError({ field: 'next', message: `Use at least ${MIN} characters.` });
    if (values.next !== values.confirm)
      return setError({ field: 'confirm', message: 'The two new passwords do not match.' });
    setBusy(true);
    try {
      await changePassword(values.current, values.next);
      setValues({ current: '', next: '', confirm: '' });
      setDone(true);
      client.invalidateQueries({ queryKey: ['admin', 'settings'] });
    } catch (err) {
      const field = err instanceof AdminError ? (err.field as Field | undefined) : undefined;
      setError({ field, message: err instanceof Error ? err.message : 'Something went wrong.' });
    } finally {
      setBusy(false);
    }
  };

  const input = (field: Field, label: string, autoComplete: string, hint?: string) => (
    <label className="block text-xs font-bold text-black/70">
      {label}
      <input
        type={show ? 'text' : 'password'}
        value={values[field]}
        onChange={update(field)}
        autoComplete={autoComplete}
        required
        aria-invalid={error?.field === field}
        className="mt-1.5 w-full rounded-xl border border-black/15 bg-white px-3 py-2 text-sm font-normal text-black outline-none focus:border-[#fb6107] focus:ring-4 focus:ring-[#fb6107]/15 aria-[invalid=true]:border-danger"
      />
      {hint && <span className="mt-1 block font-normal text-black/45">{hint}</span>}
    </label>
  );

  return (
    <Card
      title="Admin password"
      sub={
        source === 'saved'
          ? 'Set from this page. ADMIN_PASSWORD in Vercel is no longer used.'
          : 'Right now this is ADMIN_PASSWORD from Vercel. Set a new one here to replace it.'
      }
    >
      <form onSubmit={submit} className="space-y-3" noValidate>
        {/* Lets password managers save the new password against the admin login. */}
        <input type="text" name="username" value="admin" autoComplete="username" readOnly hidden />
        {input('current', 'Current password', 'current-password')}
        {input('next', 'New password', 'new-password', `At least ${MIN} characters.`)}
        {input('confirm', 'Type the new password again', 'new-password')}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={busy || !values.current || !values.next || !values.confirm}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#fb6107] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#e15403] disabled:opacity-50"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <KeyRound className="h-4 w-4" aria-hidden="true" />
            )}
            Change password
          </button>
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-black/55 hover:text-black"
          >
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            {show ? 'Hide passwords' : 'Show passwords'}
          </button>
        </div>
        <div aria-live="polite">
          {error && <p className="text-xs font-semibold text-danger">{error.message}</p>}
          {done && (
            <p className="text-xs font-semibold text-olive">
              Password changed. Other devices have been signed out.
            </p>
          )}
        </div>
      </form>
      <p className="mt-4 text-xs text-black/50">
        Forgot it? In Supabase, delete the <code className="font-mono">admin_password</code> row
        from the <code className="font-mono">app_settings</code> table. Sign-in then goes back to{' '}
        <code className="font-mono">ADMIN_PASSWORD</code>.
      </p>
    </Card>
  );
};
