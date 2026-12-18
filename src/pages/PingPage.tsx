import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, Check, MapPin } from 'lucide-react';
import { Underlined } from '../components/BrushStroke';
import { PingLink } from '../components/PingLink';
import { describeEvent, getAvailability } from '../lib/format';
import {
  createVoterKey,
  fetchPing,
  readName,
  readOwnVote,
  rememberName,
  rememberOwnVote,
  votePing,
} from '../lib/pings';
import type { EventDTO, PingDTO } from '../types/pingvite';
import { EventGridSkeleton, Sk } from '../components/Skeleton';

const REFRESH_MS = 15_000;

interface OptionCardProps {
  event: EventDTO;
  voters: string[];
  isLeader: boolean;
  chosen: boolean;
  onToggle: () => void;
}

const OptionCard: React.FC<OptionCardProps> = ({ event, voters, isLeader, chosen, onToggle }) => {
  const details = describeEvent(event);
  const ended = new Date(event.endTime).getTime() < Date.now();
  const closed = ended || getAvailability(event) === 'sold-out';
  return (
    <li
      className={`flex flex-col overflow-hidden rounded-[22px] border-2 bg-white ${
        chosen ? 'border-[#7cb518]' : 'border-black/10'
      }`}
    >
      <div className="relative">
        <img
          src={event.coverImage.replace(/([?&]w=)\d+/, '$1600')}
          alt=""
          className="h-40 w-full object-cover"
        />
        {(closed || isLeader) && (
          <span
            className={`absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-extrabold ${
              closed ? 'bg-black text-white' : 'bg-[#f3de2c] text-ink'
            }`}
          >
            {ended ? 'Ended' : closed ? 'Sold out' : 'Most votes'}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h2 className="text-lg font-extrabold leading-snug text-black">{event.title}</h2>
        <div className="mt-2 flex flex-col gap-1.5 text-sm text-black/75">
          <span className="flex items-start gap-2">
            <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[#fb6107]" aria-hidden="true" />
            {details.when}
          </span>
          <span className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#fb6107]" aria-hidden="true" />
            {details.where}
          </span>
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-3">
          <span className="text-base font-extrabold">{details.price}</span>
          <Link
            to={`/events/${event.slug}`}
            className="text-sm font-bold text-rust hover:underline"
          >
            {closed ? 'See event' : 'See and book'}
          </Link>
        </div>
        <p className="mb-4 mt-3 break-words text-sm text-black/75">
          {voters.length === 0 ? (
            'No votes yet'
          ) : (
            <>
              <strong className="text-black">{voters.length} in:</strong> {voters.join(', ')}
            </>
          )}
        </p>
        <button
          type="button"
          aria-pressed={chosen}
          aria-label={`I'm in for ${event.title}`}
          onClick={onToggle}
          className={`mt-auto inline-flex items-center justify-center gap-2 rounded-full border px-5 py-3 text-sm font-extrabold transition-colors ${
            chosen
              ? 'border-black bg-black text-white'
              : 'border-black/20 bg-white text-black hover:border-black'
          }`}
        >
          {chosen && <Check className="h-4 w-4" aria-hidden="true" />}
          I&apos;m in
        </button>
      </div>
    </li>
  );
};

const Shortlist: React.FC<{ ping: PingDTO }> = ({ ping }) => {
  const queryClient = useQueryClient();
  const [ownVote, setOwnVote] = useState(() => readOwnVote(ping.slug));
  const [choices, setChoices] = useState<string[]>(ownVote?.eventIds ?? []);
  const [name, setName] = useState(readName);
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const votersFor = (event: EventDTO) =>
    ping.votes.filter((v) => v.eventIds.includes(event.id)).map((v) => v.name);
  const mostVotes = Math.max(...ping.events.map((e) => votersFor(e).length));
  const hasChanges = !ownVote || [...choices].sort().join() !== [...ownVote.eventIds].sort().join();

  const toggle = (id: string) =>
    setChoices((prev) => (prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsSaving(true);
    const vote = { voterKey: ownVote?.voterKey ?? createVoterKey(), eventIds: choices };
    try {
      const updated = await votePing(ping.slug, { ...vote, name });
      rememberName(name.trim());
      rememberOwnVote(ping.slug, vote);
      setOwnVote(vote);
      queryClient.setQueryData(['ping', ping.slug], updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  let submitLabel = 'Vote saved';
  if (isSaving) submitLabel = 'Saving…';
  else if (hasChanges && choices.length === 0) submitLabel = "I can't make any";
  else if (hasChanges) submitLabel = ownVote ? 'Update my vote' : 'Send my vote';

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-extrabold tracking-tight text-black [overflow-wrap:anywhere] sm:text-4xl">
        {ping.hostName} <Underlined>pinged</Underlined> you
      </h1>
      <p className="mt-4 text-base text-black/75">
        Tap every event you&apos;re in for.{' '}
        {ping.votes.length === 0
          ? 'You can be the first to vote.'
          : `${ping.votes.length} ${ping.votes.length === 1 ? 'person has' : 'people have'} voted so far.`}
      </p>

      <form onSubmit={submit}>
        <ul className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
          {ping.events.map((event) => {
            const voters = votersFor(event);
            return (
              <OptionCard
                key={event.id}
                event={event}
                voters={voters}
                isLeader={
                  ping.events.length > 1 && voters.length > 0 && voters.length === mostVotes
                }
                chosen={choices.includes(event.id)}
                onToggle={() => toggle(event.id)}
              />
            );
          })}
        </ul>

        <div className="mt-8 flex max-w-xl flex-col gap-3 sm:flex-row sm:items-end">
          <label className="flex-1 text-sm font-bold text-black">
            Your name
            <input
              required
              maxLength={40}
              autoComplete="given-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-black/15 bg-white px-3.5 py-3 text-base font-medium focus:border-[#fb6107] focus:outline-none"
            />
          </label>
          <button
            type="submit"
            disabled={isSaving || !hasChanges}
            className="rounded-full bg-[#fb6107] px-7 py-3.5 text-sm font-extrabold text-snow transition-colors enabled:hover:bg-[#e15403] disabled:opacity-60"
          >
            {submitLabel}
          </button>
        </div>
        <div aria-live="polite" className="mt-3 text-sm font-bold">
          {error && <p className="text-danger">{error}</p>}
          {!error && !hasChanges && (
            <p className="text-olive">Your vote is in. You can change it any time.</p>
          )}
        </div>
      </form>

      <section className="mt-10 max-w-xl border-t border-black/10 pt-8">
        <h2 className="mb-3 text-lg font-extrabold text-black">Bring in more friends</h2>
        <PingLink slug={ping.slug} />
      </section>
    </div>
  );
};

/** The page friends open from a shared link. */
export const PingPage: React.FC = () => {
  const { slug = '' } = useParams<{ slug: string }>();
  const { data, error, isPending } = useQuery({
    queryKey: ['ping', slug],
    queryFn: () => fetchPing(slug),
    refetchInterval: (query) => (query.state.data ? REFRESH_MS : false),
    retry: 1,
  });

  if (data && data.events.length > 0) return <Shortlist key={slug} ping={data} />;
  if (isPending)
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <Sk className="mb-2 h-9 w-72 max-w-full rounded-xl" />
        <Sk className="mb-8 h-4 w-56 rounded-full" />
        <EventGridSkeleton count={3} />
      </div>
    );
  return (
    <div className="mx-auto max-w-3xl px-4 py-24 text-center" aria-live="polite">
      {isPending ? (
        <p className="text-base font-bold text-black/70">Opening the shortlist…</p>
      ) : (
        <>
          <h1 className="text-3xl font-extrabold text-black">
            We couldn&apos;t open this shortlist
          </h1>
          <p className="mt-2 text-base text-black/70">
            {error?.message ?? 'Its events are no longer available.'}
          </p>
          <Link
            to="/explore"
            className="mt-6 inline-block rounded-full bg-[#fb6107] px-6 py-3 text-sm font-extrabold text-snow hover:bg-[#e15403]"
          >
            Explore events
          </Link>
        </>
      )}
    </div>
  );
};
