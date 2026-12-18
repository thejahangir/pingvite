/** Photos larger than this are refused before any work, to keep phones responsive. */
export const MAX_PICK_BYTES = 15 * 1024 * 1024;
/** Covers fill the hero on large screens; wider adds weight without detail. */
const MAX_WIDTH = 2000;
/** Below this width a cover looks soft in the hero. */
export const SMALL_WIDTH = 1200;
/** Stays well under the server's 4 MB limit. */
const TARGET_BYTES = 1.5 * 1024 * 1024;

export interface PreparedCover {
  blob: Blob;
  width: number;
  height: number;
  /** The original was narrower than SMALL_WIDTH. */
  isSmall: boolean;
}

export class CoverError extends Error {}

const toBlob = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

/**
 * Turns the picked file into a cover ready to upload: upright, at most
 * 2000 px wide, and saved as WebP (or JPEG where WebP cannot be saved).
 */
export async function prepareCover(file: File): Promise<PreparedCover> {
  if (!/^image\/(jpeg|png|webp|avif|gif|heic|heif)$/i.test(file.type) && file.type !== '') {
    throw new CoverError('Please choose a photo (JPG, PNG or WebP).');
  }
  if (file.size > MAX_PICK_BYTES) {
    throw new CoverError('This photo is over 15 MB. Please choose a smaller one.');
  }

  let bitmap: ImageBitmap;
  try {
    // Turns phone photos the right way up, using the orientation saved in the file.
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new CoverError(
      'This photo could not be opened. Try a JPG or PNG (iPhone HEIC photos may need converting).'
    );
  }

  const scale = Math.min(1, MAX_WIDTH / bitmap.width);
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new CoverError('Your browser could not prepare this photo.');
  // Transparent PNGs get a white background rather than black.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  const isSmall = bitmap.width < SMALL_WIDTH;
  bitmap.close();

  let blob: Blob | null = null;
  for (const quality of [0.85, 0.75, 0.6]) {
    blob = await toBlob(canvas, 'image/webp', quality);
    // Some browsers cannot save WebP and hand back a PNG instead.
    if (!blob || blob.type !== 'image/webp') blob = await toBlob(canvas, 'image/jpeg', quality);
    if (blob && blob.size <= TARGET_BYTES) break;
  }
  if (!blob) throw new CoverError('Your browser could not prepare this photo.');
  return { blob, width, height, isSmall };
}

/** Uploads a prepared cover and returns its public address. */
export function uploadCover(blob: Blob, onProgress?: (fraction: number) => void) {
  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/uploads');
    xhr.setRequestHeader('Content-Type', 'application/octet-stream');
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(e.loaded / e.total);
    };
    xhr.onload = () => {
      let data: { url?: string; error?: string } = {};
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        // Handled below.
      }
      if (xhr.status >= 200 && xhr.status < 300 && data.url) resolve(data.url);
      else reject(new CoverError(data.error ?? 'We could not save your photo. Please try again.'));
    };
    xhr.onerror = () =>
      reject(new CoverError('The upload stopped. Check your connection and try again.'));
    xhr.send(blob);
  });
}
