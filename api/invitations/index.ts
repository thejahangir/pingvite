import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getPrisma } from '../_lib/prisma.js';
import { serializeInvitation, slugify } from '../_lib/serializers.js';
import { ORGANIZERS, SEED_INVITATIONS } from '../../src/data/seedData.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const prisma = getPrisma();

  if (req.method === 'GET') {
    if (prisma) {
      try {
        const invitations = await prisma.invitation.findMany({
          orderBy: { createdAt: 'desc' },
        });
        return res
          .status(200)
          .json({ invitations: invitations.map(serializeInvitation), source: 'postgres' });
      } catch (err) {
        console.warn('Postgres invitations fetch failed, falling back:', err);
      }
    }
    return res.status(200).json({ invitations: SEED_INVITATIONS, source: 'fallback' });
  }

  if (req.method === 'POST') {
    const {
      eventId,
      templateId,
      customTitle,
      customMessage,
      eventDateText,
      venueText,
      accentColor,
      rsvpEnabled,
    } = req.body ?? {};

    if (!templateId || !customTitle || !customMessage) {
      return res.status(400).json({ error: 'Missing required invitation fields.' });
    }

    const shareSlug = slugify(customTitle);

    if (prisma) {
      try {
        const organizer = await prisma.user.upsert({
          where: { email: ORGANIZERS[0].email },
          update: {},
          create: {
            id: ORGANIZERS[0].id,
            name: ORGANIZERS[0].name,
            email: ORGANIZERS[0].email,
            passwordHash: '$2a$10$demo.pingvite.organizer.hash.placeholder',
            role: 'organizer',
            isVerified: true,
          },
        });

        const created = await prisma.invitation.create({
          data: {
            eventId: eventId || null,
            organizerId: organizer.id,
            templateId,
            customTitle,
            customMessage,
            eventDateText: eventDateText || '',
            venueText: venueText || '',
            accentColor: accentColor || '#fb6107',
            rsvpEnabled: rsvpEnabled !== false,
            shareSlug,
          },
        });
        return res
          .status(201)
          .json({ invitation: serializeInvitation(created), source: 'postgres' });
      } catch (err) {
        console.error('Postgres invitation save failed:', err);
        return res.status(500).json({ error: 'Database error while saving invitation.' });
      }
    }

    return res.status(201).json({
      invitation: {
        id: `inv-${Date.now()}`,
        eventId: eventId || null,
        organizerId: ORGANIZERS[0].id,
        templateId,
        customTitle,
        customMessage,
        eventDateText: eventDateText || '',
        venueText: venueText || '',
        accentColor: accentColor || '#fb6107',
        rsvpEnabled: rsvpEnabled !== false,
        rsvpCount: 0,
        shareSlug,
        createdAt: new Date().toISOString(),
      },
      source: 'fallback',
    });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
