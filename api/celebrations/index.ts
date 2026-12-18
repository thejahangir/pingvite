import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  hashToken,
  InputError,
  loadView,
  newManageToken,
  newSlug,
  parseCelebration,
} from '../_lib/celebrations.js';
import { getPrisma } from '../_lib/prisma.js';

/**
 * Creates a celebration. Returns its link and the host's secret key;
 * the key is not stored, only its hash, so it cannot be shown again.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const prisma = getPrisma();
  if (!prisma) return res.status(503).json({ error: 'Invitations are temporarily unavailable.' });

  let data;
  try {
    data = parseCelebration(req.body);
  } catch (err) {
    if (err instanceof InputError) return res.status(400).json({ error: err.message });
    throw err;
  }

  try {
    const manageToken = newManageToken();
    const created = await prisma.celebration.create({
      data: {
        ...data,
        design: { ...data.design },
        slug: newSlug(data.title),
        manageTokenHash: hashToken(manageToken),
      },
    });
    const view = await loadView(prisma, created, { host: true });
    return res.status(201).json({ ...view, manageToken });
  } catch (err) {
    console.error('Creating a celebration failed:', err);
    return res
      .status(500)
      .json({ error: 'We could not create your invitation. Please try again.' });
  }
}
