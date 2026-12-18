import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Palette } from 'lucide-react';
import { INVITATION_TEMPLATES } from '../data/seedData';
import { usePingvite } from '../context/PingviteContext';
import { InvitationCard } from '../components/InvitationCard';
import type { InvitationDTO } from '../types/pingvite';
import { Loading, Sk } from '../components/Skeleton';

const rsvpKey = (slug: string) => `pingvite_rsvp_${slug}`;

function hasRsvped(slug: string): boolean {
  try {
    return localStorage.getItem(rsvpKey(slug)) === '1';
  } catch {
    return false;
  }
}

class NotFoundError extends Error {}

async function fetchInvitation(slug: string): Promise<InvitationDTO> {
  const res = await fetch(`/api/invitations/${encodeURIComponent(slug)}`);
  if (res.status === 404) throw new NotFoundError('We could not find this invitation.');
  if (!res.ok) throw new Error('This invitation did not load.');
  const data = await res.json();
  return data.invitation;
}

/** What a guest sees when they open a shared invitation link. */
export const InvitePage: React.FC = () => {
  const { slug = '' } = useParams<{ slug: string }>();
  const { events, invitations } = usePingvite();
  const queryClient = useQueryClient();
  const [rsvpSent, setRsvpSent] = useState(() => hasRsvped(slug));
  // Invitations saved while the server was offline only exist in this browser.
  const saved = invitations.find((i) => i.shareSlug === slug);

  const { data, error, isPending } = useQuery({
    queryKey: ['invitation', slug],
    queryFn: () => fetchInvitation(slug),
    retry: (count, err) => !(err instanceof NotFoundError) && count < 2,
  });
  const invitation = data ?? (error ? saved : undefined);

  if (isPending && !invitation) {
    return (
      <Loading label="Opening the invitation…" className="min-h-[70vh] bg-cream px-4 py-10 sm:py-14">
        <Sk className="mx-auto h-[460px] max-w-2xl rounded-[28px]" />
      </Loading>
    );
  }

  if (!invitation) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="text-3xl font-extrabold text-black">
          {error instanceof NotFoundError ? 'Invitation not found' : 'Something went wrong'}
        </h1>
        <p className="mt-2.5 text-sm text-black/65">
          {error instanceof NotFoundError
            ? 'The link may be mistyped, or the host removed it.'
            : 'Check your connection and open the link again.'}
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex rounded-full bg-[#fb6107] px-6 py-3 text-sm font-bold text-snow hover:bg-[#e15403]"
        >
          Find events on Pingvite
        </Link>
      </div>
    );
  }

  const template =
    INVITATION_TEMPLATES.find((t) => t.id === invitation.templateId) ?? INVITATION_TEMPLATES[0];
  const event = invitation.eventId ? events.find((e) => e.id === invitation.eventId) : undefined;

  const handleRsvp = async () => {
    if (rsvpSent) return;
    setRsvpSent(true);
    try {
      localStorage.setItem(rsvpKey(slug), '1');
    } catch {
      // The count still goes up; only the remembered answer is lost.
    }
    try {
      const res = await fetch(`/api/invitations/${encodeURIComponent(slug)}`, { method: 'POST' });
      const body = await res.json();
      if (res.ok && body.invitation) {
        queryClient.setQueryData(['invitation', slug], body.invitation);
        return;
      }
    } catch {
      // Show the guest's answer anyway.
    }
    queryClient.setQueryData<InvitationDTO>(['invitation', slug], (old) =>
      old ? { ...old, rsvpCount: old.rsvpCount + 1 } : old
    );
  };

  return (
    <div className="min-h-screen bg-cream py-10 text-black sm:py-14">
      <div className="mx-auto max-w-2xl px-4 sm:px-6">
        <InvitationCard
          templateName={template.name}
          italicTitle={template.layout === 'sunlit-arch'}
          title={invitation.customTitle}
          message={invitation.customMessage}
          dateText={invitation.eventDateText}
          venueText={invitation.venueText}
          accentColor={invitation.accentColor}
          rsvpEnabled={invitation.rsvpEnabled}
          rsvpSent={rsvpSent}
          rsvpCount={invitation.rsvpCount}
          onRsvp={handleRsvp}
          event={event}
        />
        <p className="mt-6 flex flex-wrap items-center justify-center gap-x-1.5 text-center text-xs font-semibold text-black/60">
          <Palette className="h-3.5 w-3.5" />
          Made with Pingvite.
          <Link to="/invitations" className="font-extrabold text-black hover:text-[#fb6107]">
            Design your own invitation
          </Link>
        </p>
      </div>
    </div>
  );
};
