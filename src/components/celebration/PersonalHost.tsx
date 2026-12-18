import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Loader2 } from 'lucide-react';
import { countdown, fetchCelebration, hostedCelebrations } from '../../lib/celebrations';
import { occasionById } from '../../data/occasions';
import { OCCASION_ICONS, PersonalEventStudio } from './PersonalEventStudio';

/** The "Personal celebration" tab of Host an Event. */
export const PersonalHost: React.FC<{ editSlug: string | null }> = ({ editSlug }) => {
  const hosted = hostedCelebrations.use();

  if (editSlug) return <EditCelebration slug={editSlug} />;

  return (
    <div className="space-y-8">
      {hosted.length > 0 && (
        <section aria-labelledby="your-celebrations">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 id="your-celebrations" className="text-lg font-extrabold text-black">
              Your celebrations
            </h2>
            <span className="text-xs text-black/50">Saved in this browser</span>
          </div>
          <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
            {hosted.map((h) => {
              const Icon = OCCASION_ICONS[occasionById(h.occasion).id];
              const when = countdown(h.startsAt, null);
              return (
                <Link
                  key={h.slug}
                  to={`/celebrate/${h.slug}#host=${h.token}`}
                  className="group flex w-[260px] shrink-0 snap-start items-center gap-3 rounded-2xl border border-black/10 bg-white p-2.5 pr-4 shadow-sm transition hover:border-[#fb6107]/60"
                >
                  <img
                    src={h.photoUrl.replace(/([?&]w=)\d+/, '$1200')}
                    alt=""
                    className="h-14 w-14 shrink-0 rounded-xl object-cover"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1 text-[11px] font-bold text-black/55">
                      <Icon className="h-3 w-3" aria-hidden="true" />
                      {when ?? 'Took place'}
                    </span>
                    <span className="block truncate text-sm font-extrabold text-black">
                      {h.title}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#e15403]">
                      Replies{' '}
                      <ArrowRight className="h-3 w-3 transition group-hover:translate-x-0.5" />
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}
      <PersonalEventStudio />
    </div>
  );
};

/** Loads a celebration with the host key saved in this browser, then opens it in the studio. */
const EditCelebration: React.FC<{ slug: string }> = ({ slug }) => {
  const token = hostedCelebrations.get(slug)?.token ?? '';
  const { data, error, isPending } = useQuery({
    queryKey: ['celebration', slug, true],
    queryFn: () => fetchCelebration(slug, { token }),
    enabled: Boolean(token),
  });

  if (!token || (data && !data.rsvps)) {
    return (
      <div className="rounded-[24px] border border-black/10 bg-white p-8 text-center">
        <h2 className="text-xl font-extrabold text-black">Open your host link to edit</h2>
        <p className="mt-2 text-sm text-black/65">
          Only the host can edit an invitation. Open the host link you saved when you created it, on
          this device.
        </p>
      </div>
    );
  }
  if (isPending) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-sm font-semibold text-black/60">
        <Loader2 className="h-5 w-5 animate-spin" /> Loading your invitation…
      </div>
    );
  }
  if (error || !data) {
    return (
      <p className="py-24 text-center text-sm font-semibold text-danger">
        {(error as Error)?.message}
      </p>
    );
  }
  return (
    <div className="space-y-4">
      <Link to={`/celebrate/${slug}`} className="text-sm font-bold text-black/60 hover:text-black">
        ← Back to the invitation
      </Link>
      <PersonalEventStudio editing={{ celebration: data.celebration, token }} />
    </div>
  );
};
