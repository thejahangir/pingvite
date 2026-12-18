import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  InputError,
  isHost,
  loadView,
  MAX_RSVPS,
  parseCelebration,
  parseRsvp,
} from '../_lib/celebrations.js';
import { getPrisma } from '../_lib/prisma.js';

/**
 * GET: the invitation, with the guest list for the host (X-Manage-Token).
 * POST: a guest's reply, which they can change later with the same guestKey.
 * PATCH: the host edits the details, or cancels with { status: "cancelled" }.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!['GET', 'POST', 'PATCH'].includes(req.method ?? '')) {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const slug = typeof req.query.slug === 'string' ? req.query.slug : '';
  const prisma = getPrisma();
  if (!prisma) return res.status(503).json({ error: 'Invitations are temporarily unavailable.' });

  try {
    const celebration = await prisma.celebration.findUnique({ where: { slug } });
    if (!celebration) return res.status(404).json({ error: 'We could not find this invitation.' });
    const host = isHost(celebration, req.headers['x-manage-token']);

    if (req.method === 'GET') {
      res.setHeader('Cache-Control', 'no-store');
      return res
        .status(200)
        .json(await loadView(prisma, celebration, { host, guestKey: req.query.guestKey }));
    }

    if (req.method === 'PATCH') {
      if (!host)
        return res.status(403).json({ error: 'Only the host can change this invitation.' });
      if (req.body?.status === 'cancelled' || req.body?.status === 'active') {
        const updated = await prisma.celebration.update({
          where: { id: celebration.id },
          data: { status: req.body.status },
        });
        return res.status(200).json(await loadView(prisma, updated, { host: true }));
      }
      const data = parseCelebration(req.body);
      const updated = await prisma.celebration.update({
        where: { id: celebration.id },
        data: { ...data, design: { ...data.design } },
      });
      return res.status(200).json(await loadView(prisma, updated, { host: true }));
    }

    // POST: a reply
    if (celebration.status === 'cancelled') {
      return res.status(409).json({ error: 'This celebration has been cancelled.' });
    }
    const rsvp = parseRsvp(req.body, celebration.plusOnes);
    const key = {
      celebrationId_guestKey: { celebrationId: celebration.id, guestKey: rsvp.guestKey },
    };
    const existing = await prisma.celebrationRsvp.findUnique({ where: key });
    if (
      !existing &&
      (await prisma.celebrationRsvp.count({ where: { celebrationId: celebration.id } })) >=
        MAX_RSVPS
    ) {
      return res.status(409).json({ error: 'This invitation is not taking more replies.' });
    }
    const { guestKey, ...answer } = rsvp;
    await prisma.celebrationRsvp.upsert({
      where: key,
      create: { celebrationId: celebration.id, guestKey, ...answer },
      update: answer,
    });
    return res.status(200).json(await loadView(prisma, celebration, { host, guestKey }));
  } catch (err) {
    if (err instanceof InputError) return res.status(400).json({ error: err.message });
    console.error('Celebration request failed:', err);
    return res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
}
