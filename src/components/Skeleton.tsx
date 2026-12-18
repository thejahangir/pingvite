import React from 'react';

/**
 * Loading placeholders shaped like the content that is on its way, with a
 * light sweeping across (still for visitors who ask for less motion).
 * Styles: .skeleton, .skeleton-dark and .skeleton-wait in index.css.
 */

/** One placeholder block. Size and shape come from className. */
export const Sk: React.FC<{ className?: string; dark?: boolean }> = ({ className = '', dark }) => (
  <div className={`${dark ? 'skeleton-dark' : 'skeleton'} ${className}`} aria-hidden="true" />
);

/**
 * Announces "Loading…" once to screen readers and hides the shapes from them.
 * With wait, it shows only after a moment, so quick loads do not flicker.
 */
export const Loading: React.FC<{
  wait?: boolean;
  label?: string;
  className?: string;
  children: React.ReactNode;
}> = ({ wait = true, label = 'Loading…', className = '', children }) => (
  <div role="status" aria-busy="true" className={`${wait ? 'skeleton-wait' : ''} ${className}`}>
    <span className="sr-only">{label}</span>
    {children}
  </div>
);

/** The home hero while events load. Same size and layout as HeroBanner. */
export const HeroSkeleton: React.FC = () => (
  <Loading wait={false} label="Loading events…">
    <section className="relative isolate w-full overflow-hidden bg-[#1c1410]">
      <div
        className="absolute inset-0 -z-10 bg-[radial-gradient(60%_80%_at_85%_20%,rgba(251,97,7,0.16),transparent_70%)]"
        aria-hidden="true"
      />
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:min-h-[600px] lg:grid-cols-12 lg:items-center lg:px-8">
        <div className="lg:col-span-7">
          <Sk dark className="mb-5 h-8 w-52 rounded-full" />
          <div className="space-y-3 sm:space-y-4">
            <Sk dark className="h-10 w-[92%] rounded-2xl sm:h-14 lg:h-16" />
            <Sk dark className="h-10 w-[78%] rounded-2xl sm:h-14 lg:h-16" />
            <Sk dark className="h-10 w-[55%] rounded-2xl sm:h-14 lg:h-16" />
          </div>
          <div className="mt-7 max-w-xl space-y-2.5 sm:mt-9">
            <Sk dark className="h-4 w-full rounded-full" />
            <Sk dark className="h-4 w-4/5 rounded-full" />
          </div>
          <Sk dark className="mt-7 h-14 w-full rounded-full lg:hidden" />
          <div className="mt-7 flex flex-wrap gap-3.5">
            <div className="h-[52px] w-40 rounded-full bg-[#fb6107]/35" aria-hidden="true" />
            <Sk dark className="h-[52px] w-40 rounded-full" />
          </div>
          <Sk dark className="mt-6 h-4 w-72 max-w-full rounded-full" />
        </div>

        <div className="w-full max-w-xl rounded-[24px] bg-white p-5 shadow-2xl sm:p-6 lg:col-span-5 lg:ml-auto lg:max-w-[400px]">
          <Sk className="h-3.5 w-32 rounded-full" />
          <Sk className="mt-3 h-6 w-[85%] rounded-lg" />
          <Sk className="mt-2 h-6 w-1/2 rounded-lg" />
          <Sk className="mt-4 h-4 w-3/5 rounded-full" />
          <Sk className="mt-2 h-4 w-2/5 rounded-full" />
          <div className="mt-5 flex items-center justify-between">
            <Sk className="h-6 w-20 rounded-lg" />
            <Sk className="h-10 w-32 rounded-full" />
          </div>
          <div className="mt-5 grid grid-cols-3 gap-2.5 border-t border-black/10 pt-5">
            {[0, 1, 2].map((i) => (
              <Sk key={i} className="h-16 rounded-xl" />
            ))}
          </div>
        </div>
      </div>
    </section>
  </Loading>
);

/** An event card while it loads. Same shape as EventCard. */
export const EventCardSkeleton: React.FC = () => (
  <div className="overflow-hidden rounded-[22px] border border-black/10 bg-white shadow-editorial">
    <Sk className="h-44 rounded-none" />
    <div className="space-y-2.5 p-4">
      <Sk className="h-3 w-24 rounded-full" />
      <Sk className="h-5 w-[90%] rounded-lg" />
      <Sk className="h-5 w-3/5 rounded-lg" />
      <Sk className="h-3.5 w-1/2 rounded-full" />
      <div className="flex items-center justify-between pt-3">
        <Sk className="h-5 w-16 rounded-lg" />
        <Sk className="h-9 w-24 rounded-full" />
      </div>
    </div>
  </div>
);

export const EventGridSkeleton: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <Loading label="Loading events…">
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: count }, (_, i) => (
        <EventCardSkeleton key={i} />
      ))}
    </div>
  </Loading>
);

/** An event page while it loads: cover, details and the booking card. */
export const EventDetailSkeleton: React.FC = () => (
  <Loading label="Loading event…" className="min-h-screen bg-canvas pb-20">
    <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7 xl:col-span-8">
          <Sk className="h-72 rounded-[24px] sm:h-96" />
          <div className="rounded-[24px] border border-black/10 bg-white p-6 shadow-editorial">
            <Sk className="h-4 w-28 rounded-full" />
            <Sk className="mt-4 h-9 w-[80%] rounded-xl" />
            <Sk className="mt-3 h-9 w-1/2 rounded-xl" />
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <Sk className="h-16 rounded-2xl" />
              <Sk className="h-16 rounded-2xl" />
            </div>
            <div className="mt-6 space-y-2.5">
              <Sk className="h-4 w-full rounded-full" />
              <Sk className="h-4 w-[95%] rounded-full" />
              <Sk className="h-4 w-3/4 rounded-full" />
            </div>
          </div>
        </div>
        <div className="lg:col-span-5 xl:col-span-4">
          <div className="rounded-[24px] border border-black/10 bg-white p-6 shadow-editorial">
            <Sk className="h-6 w-40 rounded-lg" />
            <div className="mt-5 space-y-3">
              <Sk className="h-20 rounded-2xl" />
              <Sk className="h-20 rounded-2xl" />
            </div>
            <Sk className="mt-6 h-12 rounded-full" />
          </div>
        </div>
      </div>
    </div>
  </Loading>
);

/** Any other page: a title, a row of cards and a list. */
export const PageSkeleton: React.FC = () => (
  <Loading className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
    <Sk className="h-9 w-64 max-w-full rounded-xl" />
    <Sk className="mt-3 h-4 w-96 max-w-full rounded-full" />
    <div className="mt-8 grid gap-4 sm:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="rounded-[20px] border border-black/10 bg-white p-5">
          <Sk className="h-10 w-10 rounded-xl" />
          <Sk className="mt-4 h-5 w-3/4 rounded-lg" />
          <Sk className="mt-2 h-3.5 w-1/2 rounded-full" />
        </div>
      ))}
    </div>
    <div className="mt-6 divide-y divide-black/[0.06] rounded-[20px] border border-black/10 bg-white px-5">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex items-center gap-4 py-4">
          <Sk className="h-12 w-12 shrink-0 rounded-xl" />
          <div className="flex-1 space-y-2">
            <Sk className="h-4 w-2/5 rounded-full" />
            <Sk className="h-3 w-1/4 rounded-full" />
          </div>
          <Sk className="hidden h-8 w-20 rounded-full sm:block" />
        </div>
      ))}
    </div>
  </Loading>
);

/** The phone home screen's top while events load. Mirrors MobileHero. */
export const MobileHeroSkeleton: React.FC = () => (
  <Loading wait={false} label="Loading events…" className="bg-white px-4 pb-6 pt-5 sm:px-6">
    <Sk className="h-4 w-36 rounded-full" />
    <Sk className="mt-2.5 h-8 w-64 rounded-xl" />
    <Sk className="mt-4 h-[50px] rounded-2xl" />
    <Sk className="mt-7 h-5 w-32 rounded-full" />
    <div className="mt-3 flex gap-3 overflow-hidden">
      {[0, 1].map((i) => (
        <Sk key={i} className="aspect-[4/5] w-[78%] max-w-[300px] shrink-0 rounded-[26px]" />
      ))}
    </div>
  </Loading>
);

/** The home page before its code arrives: the hero, then the event grid. */
export const HomeSkeleton: React.FC = () => (
  <>
    <div className="hidden lg:block">
      <HeroSkeleton />
    </div>
    <div className="lg:hidden">
      <MobileHeroSkeleton />
    </div>
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <Sk className="mb-6 h-8 w-56 rounded-xl" />
      <EventGridSkeleton />
    </div>
  </>
);

/** The skeleton that fits the page being opened. */
export const RouteSkeleton: React.FC<{ pathname: string }> = ({ pathname }) => {
  if (pathname === '/') return <HomeSkeleton />;
  if (pathname.startsWith('/explore'))
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <EventGridSkeleton count={8} />
      </div>
    );
  if (pathname.startsWith('/events/')) return <EventDetailSkeleton />;
  return <PageSkeleton />;
};
