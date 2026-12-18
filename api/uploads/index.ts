import { randomBytes } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  MAX_UPLOAD_BYTES,
  sniffImageType,
  storageConfigured,
  uploadCover,
} from '../_lib/storage.js';

/**
 * Takes one cover photo (the raw bytes, sent as application/octet-stream)
 * and returns { url } for the event's coverImage.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!storageConfigured()) {
    return res.status(503).json({ error: 'Photo uploads are not available right now.' });
  }

  const data: unknown = req.body;
  if (!Buffer.isBuffer(data) || data.length === 0) {
    return res.status(400).json({ error: 'No photo was received. Please try again.' });
  }
  if (data.length > MAX_UPLOAD_BYTES) {
    return res.status(413).json({ error: 'This photo is too large. Please choose a smaller one.' });
  }
  const type = sniffImageType(data);
  if (!type) {
    return res.status(415).json({ error: 'Please upload a JPG, PNG or WebP photo.' });
  }

  try {
    const month = new Date().toISOString().slice(0, 7);
    // Not guessable, and never reused, so the file can be cached for good.
    const url = await uploadCover(data, type, `${month}/${randomBytes(12).toString('base64url')}`);
    return res.status(201).json({ url });
  } catch (err) {
    console.error('Cover upload failed:', err);
    return res.status(502).json({ error: 'We could not save your photo. Please try again.' });
  }
}
