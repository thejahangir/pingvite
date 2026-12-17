import type { PrismaClient } from '@prisma/client';
import type { PingDTO } from '../../src/types/pingvite.js';
import { serializeEvent } from './serializers.js';

export const MAX_VOTERS = 50;
const MAX_NAME = 40;

/** Returns a tidy name, or null if it is missing or too long. */
export function parseName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const name = value.trim().replace(/\s+/g, ' ');
  return name && name.length <= MAX_NAME ? name : null;
}

/** Returns the distinct strings in a list, or null if it is malformed or too long. */
export function parseIds(value: unknown, max: number): string[] | null {
  if (!Array.isArray(value) || value.length > max) return null;
  if (!value.every((id) => typeof id === 'string' && id.length > 0 && id.length <= 200))
    return null;
  return [...new Set(value as string[])];
}

/** Voter keys are deliberately left out: they let someone change that vote. */
export async function loadPing(prisma: PrismaClient, slug: string): Promise<PingDTO | null> {
  const ping = await prisma.ping.findUnique({
    where: { slug },
    include: { votes: { orderBy: { createdAt: 'asc' } } },
  });
  if (!ping) return null;

  const events = await prisma.event.findMany({
    where: { id: { in: ping.eventIds }, status: 'published' },
    include: { category: true, organizer: true, ticketTiers: { orderBy: { price: 'asc' } } },
    orderBy: { startTime: 'asc' },
  });
  return {
    slug: ping.slug,
    hostName: ping.hostName,
    events: events.map(serializeEvent),
    votes: ping.votes.map((vote) => ({ name: vote.name, eventIds: vote.eventIds })),
  };
}
