import type { PingDTO } from '../types/pingvite';

async function request<T>(path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/pings${path}`, {
      method: body ? 'POST' : 'GET',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('We could not reach Pingvite. Check your connection and try again.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error ?? 'Something went wrong. Please try again.');
  return data as T;
}

export const createPing = (input: { hostName: string; eventSlugs: string[] }) =>
  request<{ slug: string }>('', input).then((data) => data.slug);

export const fetchPing = (slug: string) =>
  request<{ ping: PingDTO }>(`/${slug}`).then((data) => data.ping);

export const votePing = (
  slug: string,
  vote: { voterKey: string; name: string; eventIds: string[] }
) => request<{ ping: PingDTO }>(`/${slug}`, vote).then((data) => data.ping);

function read(key: string): string {
  try {
    return localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Remembering is a convenience; voting works without it.
  }
}

const NAME_KEY = 'pingvite_ping_name_v1';
export const readName = () => read(NAME_KEY);
export const rememberName = (name: string) => write(NAME_KEY, name);

/** This browser's own vote on a shortlist, and the key that lets it change that vote. */
interface OwnVote {
  voterKey: string;
  eventIds: string[];
}
const voteKey = (slug: string) => `pingvite_vote_${slug}`;

export function readOwnVote(slug: string): OwnVote | null {
  try {
    return JSON.parse(read(voteKey(slug)) || 'null');
  } catch {
    return null;
  }
}
export const rememberOwnVote = (slug: string, vote: OwnVote) =>
  write(voteKey(slug), JSON.stringify(vote));

export function createVoterKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export const getPingUrl = (slug: string) => `${window.location.origin}/ping/${slug}`;
