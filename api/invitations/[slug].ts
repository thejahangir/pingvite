import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getPrisma } from '../_lib/prisma.js';
import { serializeInvitation } from '../_lib/serializers.js';
import { SEED_INVITATIONS } from '../../src/data/seedData.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const slug = typeof req.query.slug === 'string' ? req.query.slug : '';
  if (!slug) {
    return res.status(400).json({ error: 'Invitation slug is required' });
  }

  const prisma = getPrisma();

  if (req.method === 'GET') {
    if (prisma) {
      try {
        const inv = await prisma.invitation.findUnique({ where: { shareSlug: slug } });
        if (inv) {
          return res.status(200).json({ invitation: serializeInvitation(inv), source: 'postgres' });
        }
      } catch (err) {
        console.warn('Postgres invitation lookup failed:', err);
      }
    }
    const found = SEED_INVITATIONS.find((i) => i.shareSlug === slug);
    if (!found) return res.status(404).json({ error: 'Invitation not found' });
    return res.status(200).json({ invitation: found, source: 'fallback' });
  }

  if (req.method === 'POST') {
    // RSVP increment
    if (prisma) {
      try {
        const updated = await prisma.invitation.update({
          where: { shareSlug: slug },
          data: { rsvpCount: { increment: 1 } },
        });
        return res.status(200).json({ invitation: serializeInvitation(updated), source: 'postgres' });
      } catch (err) {
        console.warn('Postgres RSVP increment failed:', err);
      }
    }
    const found = SEED_INVITATIONS.find((i) => i.shareSlug === slug);
    if (found) {
      return res.status(200).json({
        invitation: { ...found, rsvpCount: found.rsvpCount + 1 },
        source: 'fallback',
      });
    }
    return res.status(404).json({ error: 'Invitation not found' });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
