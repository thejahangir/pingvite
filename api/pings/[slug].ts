import type { VercelRequest, VercelResponse } from '@vercel/node';
import { loadPing, MAX_VOTERS, parseIds, parseName } from '../_lib/pings.js';
import { getPrisma } from '../_lib/prisma.js';
import { MAX_PING_EVENTS } from '../../src/types/pingvite.js';

/** Reads a shared shortlist, or saves one friend's vote on it. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const slug = typeof req.query.slug === 'string' ? req.query.slug : '';
  const prisma = getPrisma();
  if (!prisma) return res.status(503).json({ error: 'Voting is temporarily unavailable.' });

  try {
    const ping = await prisma.ping.findUnique({ where: { slug } });
    if (!ping) return res.status(404).json({ error: 'We could not find this shortlist.' });

    if (req.method === 'POST') {
      const name = parseName(req.body?.name);
      const eventIds = parseIds(req.body?.eventIds, MAX_PING_EVENTS);
      const voterKey = req.body?.voterKey;
      if (!name) return res.status(400).json({ error: 'Please add your name (up to 40 letters).' });
      if (
        !eventIds ||
        !eventIds.every((id) => ping.eventIds.includes(id)) ||
        typeof voterKey !== 'string' ||
        !/^[\w-]{16,64}$/.test(voterKey)
      ) {
        return res.status(400).json({ error: 'We could not read that vote. Please try again.' });
      }

      const id = { pingId_voterKey: { pingId: ping.id, voterKey } };
      const hasVoted = await prisma.pingVote.findUnique({ where: id });
      if (
        !hasVoted &&
        (await prisma.pingVote.count({ where: { pingId: ping.id } })) >= MAX_VOTERS
      ) {
        return res.status(409).json({ error: `This shortlist already has ${MAX_VOTERS} votes.` });
      }
      await prisma.pingVote.upsert({
        where: id,
        update: { name, eventIds },
        create: { pingId: ping.id, voterKey, name, eventIds },
      });
    }

    return res.status(200).json({ ping: await loadPing(prisma, slug) });
  } catch (err) {
    console.error('Ping request failed:', err);
    return res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
}
