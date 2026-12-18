/**
 * Supabase Storage, used for photos that hosts upload.
 * Needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (server only: never VITE_).
 */
export const COVER_BUCKET = 'event-covers';
/** Larger than any cover the browser prepares; stops anything else. */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

const IMAGE_TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
} as const;
export type ImageType = keyof typeof IMAGE_TYPES;

function config() {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? { url, key } : null;
}

export const storageConfigured = () => config() !== null;

function headers(key: string, extra: Record<string, string> = {}) {
  return {
    apikey: key,
    // Older keys are JWTs and go in Authorization too; newer sb_secret_ keys need only apikey.
    ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}),
    ...extra,
  };
}

/** Reads the first bytes, so a renamed file of another kind is refused. */
export function sniffImageType(data: Buffer): ImageType | null {
  if (data.length < 12) return null;
  if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return 'image/jpeg';
  if (data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return 'image/png';
  }
  if (data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WEBP') {
    return 'image/webp';
  }
  return null;
}

/** Creates the public bucket the first time a photo is uploaded. */
async function createBucket(url: string, key: string) {
  const res = await fetch(`${url}/storage/v1/bucket`, {
    method: 'POST',
    headers: headers(key, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      id: COVER_BUCKET,
      name: COVER_BUCKET,
      public: true,
      file_size_limit: MAX_UPLOAD_BYTES,
      allowed_mime_types: Object.keys(IMAGE_TYPES),
    }),
  });
  // Another upload may have created it at the same moment.
  if (!res.ok && res.status !== 409 && !(await res.text()).includes('already exists')) {
    throw new Error(`Creating the storage bucket failed (${res.status})`);
  }
}

/** Stores a photo and returns its public address. */
export async function uploadCover(data: Buffer, type: ImageType, name: string) {
  const cfg = config();
  if (!cfg) throw new Error('Storage is not configured');
  const objectPath = `${name}.${IMAGE_TYPES[type]}`;

  const put = () =>
    fetch(`${cfg.url}/storage/v1/object/${COVER_BUCKET}/${objectPath}`, {
      method: 'POST',
      headers: headers(cfg.key, {
        'Content-Type': type,
        // Names are never reused, so browsers and the CDN may keep a copy for a year.
        'Cache-Control': 'max-age=31536000',
        'x-upsert': 'false',
      }),
      body: new Uint8Array(data),
    });

  let res = await put();
  if (!res.ok) {
    const detail = await res.text();
    if (!/bucket not found/i.test(detail)) {
      throw new Error(`Upload failed (${res.status}): ${detail.slice(0, 200)}`);
    }
    await createBucket(cfg.url, cfg.key);
    res = await put();
    if (!res.ok)
      throw new Error(`Upload failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  }
  return `${cfg.url}/storage/v1/object/public/${COVER_BUCKET}/${objectPath}`;
}
