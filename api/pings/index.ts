import { randomBytes } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { parseIds, parseName } from '../_lib/pings.js';
import { getPrisma } from '../_lib/prisma.js';
import { MAX_PING_EVENTS } from '../../src/types/pingvite.js';

/** Creates a shortlist and returns the code for its link. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const hostName = parseName(req.body?.hostName);
  const eventSlugs = parseIds(req.body?.eventSlugs, MAX_PING_EVENTS);
  if (!hostName) return res.status(400).json({ error: 'Please add your name (up to 40 letters).' });
  if (!eventSlugs?.length) {
    return res.status(400).json({ error: `Pick between 1 and ${MAX_PING_EVENTS} events.` });
  }

  const prisma = getPrisma();
  if (!prisma) return res.status(503).json({ error: 'Sharing is temporarily unavailable.' });

  try {
    const events = await prisma.event.findMany({
      where: { slug: { in: eventSlugs }, status: 'published' },
      select: { id: true },
    });
    if (events.length !== eventSlugs.length) {
      return res.status(400).json({ error: 'One of these events is no longer available.' });
    }
    const ping = await prisma.ping.create({
      data: {
        // Anyone with the link can open it, so it must not be guessable.
        slug: randomBytes(9).toString('base64url'),
        hostName,
        eventIds: events.map((e) => e.id),
      },
    });
    return res.status(201).json({ slug: ping.slug });
  } catch (err) {
    console.error('Creating a ping failed:', err);
    return res.status(500).json({ error: 'We could not create your link. Please try again.' });
  }
}
