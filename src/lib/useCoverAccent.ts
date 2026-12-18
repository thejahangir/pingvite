import { useEffect, useState } from 'react';

/** Colours picked from an event's cover photo. */
export interface CoverAccent {
  /** Pale wash for backgrounds behind black text. */
  tint: string;
  /** Deep shade that reads on white, for icons and borders. */
  accent: string;
  /** In-between shade for thin lines. */
  soft: string;
  /** The same three for dark mode: a deep wash, and a light shade that reads on it. */
  dark: { tint: string; accent: string; soft: string };
}

const cache = new Map<string, CoverAccent | null>();

/** Asks image services for a thumbnail, so sampling costs a few kilobytes. */
function smallVersion(url: string): string {
  if (!url.includes('images.unsplash.com')) return url;
  const u = new URL(url);
  u.searchParams.set('w', '48');
  u.searchParams.set('q', '40');
  return u.toString();
}

function toHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  return [h, s, l];
}

/** The most common lively hue in the photo, ignoring greys, near-black and near-white. */
function pickAccent(data: Uint8ClampedArray): CoverAccent | null {
  const buckets = new Array(24).fill(0).map(() => ({ weight: 0, sat: 0 }));
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 200) continue;
    const [h, s, l] = toHsl(data[i], data[i + 1], data[i + 2]);
    if (s < 0.2 || l < 0.12 || l > 0.9) continue;
    const bucket = buckets[Math.floor(h / 15) % 24];
    const weight = s * (1 - Math.abs(l - 0.5));
    bucket.weight += weight;
    bucket.sat += s * weight;
  }
  let best = -1;
  buckets.forEach((b, i) => {
    if (best < 0 || b.weight > buckets[best].weight) best = i;
  });
  if (best < 0 || buckets[best].weight < 2) return null;
  const hue = Math.round(best * 15 + 7.5);
  const sat = Math.round(
    Math.min(0.75, Math.max(0.4, buckets[best].sat / buckets[best].weight)) * 100
  );
  return {
    tint: `hsl(${hue} ${Math.min(sat, 60)}% 95%)`,
    accent: `hsl(${hue} ${sat}% 30%)`,
    soft: `hsl(${hue} ${Math.min(sat, 55)}% 82%)`,
    dark: {
      tint: `hsl(${hue} ${Math.min(sat, 45)}% 13%)`,
      accent: `hsl(${hue} ${sat}% 70%)`,
      soft: `hsl(${hue} ${Math.min(sat, 40)}% 30%)`,
    },
  };
}

/** Samples the cover photo once and returns its colours, or null while loading or if it fails. */
export function useCoverAccent(url: string | undefined): CoverAccent | null {
  const [accent, setAccent] = useState<CoverAccent | null>(() => (url && cache.get(url)) || null);

  useEffect(() => {
    if (!url) return;
    if (cache.has(url)) {
      setAccent(cache.get(url) ?? null);
      return;
    }
    setAccent(null);
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => {
      let result: CoverAccent | null = null;
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 32;
        canvas.height = 32;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(img, 0, 0, 32, 32);
          result = pickAccent(ctx.getImageData(0, 0, 32, 32).data);
        }
      } catch {
        // A photo from a server that blocks reading keeps the standard colours.
      }
      cache.set(url, result);
      if (!cancelled) setAccent(result);
    };
    img.onerror = () => {
      cache.set(url, null);
    };
    img.src = smallVersion(url);
    return () => {
      cancelled = true;
    };
  }, [url]);

  return accent;
}
