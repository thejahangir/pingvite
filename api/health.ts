import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getPrisma } from './_lib/prisma.js';

export default async function handler(_req: VercelRequest, res: VercelResponse) {
  const prisma = getPrisma();
  if (!prisma) {
    return res.status(200).json({ ok: true, mode: 'fallback', database: 'unconfigured' });
  }
  try {
    await prisma.$queryRaw`SELECT 1`;
    return res.status(200).json({ ok: true, mode: 'postgres', database: 'connected' });
  } catch (err) {
    return res.status(200).json({
      ok: true,
      mode: 'fallback',
      database: 'unreachable',
      detail: err instanceof Error ? err.message : 'Unknown error',
    });
  }
}
