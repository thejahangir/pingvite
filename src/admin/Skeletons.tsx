import React from 'react';
import { Loading, Sk } from '../components/Skeleton';

/**
 * Loading placeholders for the admin pages, each shaped like the page it
 * stands in for. This file is loaded with the main site, so it shows even
 * before the admin code arrives: keep it light.
 */

type Kind = 'dashboard' | 'table' | 'list' | 'cards';

const KINDS: Array<[RegExp, Kind]> = [
  [/^\/admin\/(users|events|bookings|celebrations)/, 'table'],
  [/^\/admin\/announcements/, 'list'],
  [/^\/admin\/settings/, 'cards'],
];

/** Which skeleton fits the admin page at this path. */
export const kindFor = (pathname: string): Kind =>
  KINDS.find(([re]) => re.test(pathname))?.[1] ?? 'dashboard';

const Panel: React.FC<{ className?: string; children: React.ReactNode }> = ({
  className = '',
  children,
}) => (
  <div className={`rounded-[20px] border border-black/10 bg-white p-5 shadow-sm ${className}`}>
    {children}
  </div>
);

const PanelTitle = () => (
  <>
    <Sk className="h-4 w-36 rounded-full" />
    <Sk className="mt-2 h-3 w-52 max-w-full rounded-full" />
  </>
);

const Tiles = () => (
  <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
    {[0, 1, 2, 3].map((i) => (
      <div key={i} className="rounded-[20px] border border-black/10 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <Sk className="h-3 w-20 rounded-full" />
          <Sk className="h-6 w-6 rounded-lg" />
        </div>
        <Sk className="mt-3 h-7 w-24 rounded-lg" />
        <Sk className="mt-2.5 h-3 w-28 max-w-full rounded-full" />
        <Sk className="mt-3 h-8 w-full rounded-lg" />
      </div>
    ))}
  </div>
);

const Rows: React.FC<{ count: number; avatar?: boolean }> = ({ count, avatar }) => (
  <div className="divide-y divide-black/[0.06]">
    {Array.from({ length: count }, (_, i) => (
      <div key={i} className="flex items-center gap-3 py-3">
        {avatar && <Sk className="h-9 w-9 shrink-0 rounded-full" />}
        <div className="min-w-0 flex-1 space-y-1.5">
          <Sk className="h-3.5 w-2/5 rounded-full" />
          <Sk className="h-3 w-1/4 rounded-full" />
        </div>
        <Sk className="hidden h-3.5 w-16 rounded-full sm:block" />
        <Sk className="h-6 w-14 rounded-full" />
      </div>
    ))}
  </div>
);

/** A chart area with faint grid lines and bars rising from the baseline. */
const Chart = () => (
  <div className="relative mt-5 h-56">
    {[0, 1, 2, 3].map((i) => (
      <div
        key={i}
        className="absolute inset-x-0 border-t border-dashed border-black/[0.07]"
        style={{ top: `${i * 33}%` }}
        aria-hidden="true"
      />
    ))}
    <div className="absolute inset-x-0 bottom-0 flex h-full items-end gap-1.5">
      {[38, 52, 45, 63, 58, 72, 66, 80, 74, 61, 69, 85, 78, 70].map((h, i) => (
        <div key={i} className="skeleton flex-1 rounded-t-md" style={{ height: `${h}%` }} />
      ))}
    </div>
  </div>
);

const BODIES: Record<Kind, () => React.ReactElement> = {
  dashboard: () => (
    <div className="space-y-4">
      <Tiles />
      <Panel>
        <PanelTitle />
        <Chart />
      </Panel>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel>
          <PanelTitle />
          <div className="mt-3">
            <Rows count={5} />
          </div>
        </Panel>
        <Panel>
          <PanelTitle />
          <div className="mt-3">
            <Rows count={5} />
          </div>
        </Panel>
      </div>
    </div>
  ),
  table: () => (
    <div className="space-y-4">
      <Tiles />
      <div className="flex flex-wrap items-center gap-2">
        <Sk className="h-10 w-full rounded-full sm:w-72" />
        <Sk className="h-9 w-20 rounded-full" />
        <Sk className="h-9 w-24 rounded-full" />
        <Sk className="h-9 w-20 rounded-full" />
      </div>
      <Panel className="!p-0">
        <div className="flex gap-6 border-b border-black/10 px-5 py-3.5">
          {[28, 16, 14, 12].map((w, i) => (
            <div key={i} className="skeleton h-3 rounded-full" style={{ width: `${w}%` }} />
          ))}
        </div>
        <div className="px-5">
          <Rows count={8} avatar />
        </div>
      </Panel>
    </div>
  ),
  list: () => (
    <div className="space-y-3">
      {[0, 1, 2].map((i) => (
        <Panel key={i} className="flex items-center gap-4">
          <Sk className="h-16 w-16 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1 space-y-2">
            <Sk className="h-4 w-1/3 rounded-full" />
            <Sk className="h-3 w-3/5 rounded-full" />
            <Sk className="h-3 w-1/4 rounded-full" />
          </div>
          <Sk className="h-7 w-16 rounded-full" />
        </Panel>
      ))}
    </div>
  ),
  cards: () => (
    <div className="grid gap-6 lg:grid-cols-2">
      {[6, 3, 3, 4].map((n, i) => (
        <Panel key={i}>
          <PanelTitle />
          <div className="mt-3">
            <Rows count={n} />
          </div>
        </Panel>
      ))}
    </div>
  ),
};

/** The part of a page below its header, while its data loads. */
export const AdminBodySkeleton: React.FC<{ pathname: string }> = ({ pathname }) => {
  const Body = BODIES[kindFor(pathname)];
  return (
    <Loading>
      <Body />
    </Loading>
  );
};

/** A whole page, header included, while its code loads. */
export const AdminPageSkeleton: React.FC<{ pathname: string; wait?: boolean }> = ({
  pathname,
  wait = true,
}) => {
  const Body = BODIES[kindFor(pathname)];
  return (
    <Loading wait={wait}>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Sk className="h-8 w-48 rounded-xl" />
          <Sk className="mt-2 h-3.5 w-72 max-w-full rounded-full" />
        </div>
        <Sk className="h-10 w-64 max-w-full rounded-full" />
      </div>
      <Body />
    </Loading>
  );
};

function hasAdminSession() {
  try {
    const s = JSON.parse(localStorage.getItem('pingvite_admin_session') ?? 'null');
    return Boolean(s && new Date(s.expiresAt).getTime() > Date.now());
  } catch {
    return false;
  }
}

/** /admin before its code arrives: the sidebar and page, or the sign-in screen. */
export const AdminBootSkeleton: React.FC = () => {
  const pathname = typeof window === 'undefined' ? '/admin' : window.location.pathname;

  if (!hasAdminSession()) {
    return (
      <Loading className="flex min-h-screen bg-white">
        <div className="hidden w-[44%] bg-[#0d0b09] lg:block" />
        <div className="flex flex-1 items-center justify-center px-6">
          <div className="w-full max-w-[400px]">
            <Sk className="h-12 w-12 rounded-2xl" />
            <Sk className="mt-5 h-8 w-52 rounded-xl" />
            <Sk className="mt-3 h-3.5 w-full rounded-full" />
            <Sk className="mt-8 h-3.5 w-28 rounded-full" />
            <Sk className="mt-2 h-12 w-full rounded-2xl" />
            <div className="mt-6 h-12 w-full rounded-full bg-[#fb6107]/30" aria-hidden="true" />
          </div>
        </div>
      </Loading>
    );
  }

  return (
    <div className="min-h-screen bg-cream">
      <div className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-black/10 bg-white lg:flex">
        <div className="flex h-16 items-center gap-2 border-b border-black/10 px-5">
          <Sk className="h-8 w-28 rounded-lg" />
          <Sk className="h-4 w-12 rounded-full" />
        </div>
        <div className="space-y-6 px-6 py-6">
          {[5, 5, 2].map((n, g) => (
            <div key={g} className="space-y-3.5">
              <Sk className="h-2.5 w-16 rounded-full" />
              {Array.from({ length: n }, (_, i) => (
                <div key={i} className="flex items-center gap-3">
                  <Sk className="h-4 w-4 rounded" />
                  <Sk className="h-3 w-24 rounded-full" />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="flex h-14 items-center justify-between border-b border-black/10 bg-white px-4 lg:hidden">
        <Sk className="h-8 w-28 rounded-lg" />
        <Sk className="h-10 w-10 rounded-full" />
      </div>
      <div className="px-4 py-8 sm:px-6 lg:ml-60 lg:px-10">
        <div className="mx-auto max-w-7xl">
          <AdminPageSkeleton pathname={pathname} wait={false} />
        </div>
      </div>
    </div>
  );
};
