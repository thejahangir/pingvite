import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getPrisma } from '../_lib/prisma.js';
import { serializeEvent } from '../_lib/serializers.js';
import { SEED_EVENTS } from '../../src/data/seedData.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const slug = typeof req.query.slug === 'string' ? req.query.slug : '';
  if (!slug) {
    return res.status(400).json({ error: 'Event slug is required' });
  }

  const prisma = getPrisma();
  if (prisma) {
    try {
      const event = await prisma.event.findUnique({
        where: { slug },
        include: {
          category: true,
          organizer: true,
          ticketTiers: { orderBy: { price: 'asc' } },
        },
      });
      if (event) {
        return res.status(200).json({ event: serializeEvent(event), source: 'postgres' });
      }
    } catch (err) {
      console.warn('Postgres event lookup failed, falling back:', err);
    }
  }

  const fallback = SEED_EVENTS.find((e) => e.slug === slug);
  if (!fallback) {
    return res.status(404).json({ error: 'Event not found' });
  }
  return res.status(200).json({ event: fallback, source: 'fallback' });
}
