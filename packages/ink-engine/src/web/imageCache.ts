// Decode + cache placed images. Assets live in the IndexedDB assets store;
// decoded bitmaps are cached per assetId so panning pages doesn't re-decode.
// The version counter lets render effects re-run when a pending decode lands.

import { getAsset } from './noteStore';

export interface LoadedImage {
  /** ImageBitmap where supported, HTMLImageElement fallback (old Safari) */
  bitmap: ImageBitmap | HTMLImageElement;
  width: number;
  height: number;
}

const MAX_ENTRIES = 32;
const cache = new Map<string, LoadedImage>();
const inflight = new Map<string, Promise<LoadedImage | null>>();
let cacheVersion = 0;

/** Bumps on every cache fill — render effects key on it to repaint late arrivals. */
export function imageCacheVersion(): number {
  return cacheVersion;
}

export function imageCacheHas(assetId: string): boolean {
  return cache.has(assetId);
}

/** Synchronous cache peek for render loops — null means "not decoded yet". */
export function peekImageAsset(assetId: string): LoadedImage | null {
  return cache.get(assetId) ?? null;
}

/** Decode a blob without DOM assumptions beyond canvas/Image basics. */
export async function decodeImageBlob(blob: Blob): Promise<LoadedImage | null> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob);
      return { bitmap, width: bitmap.width, height: bitmap.height };
    } catch {
      // unsupported mime for ImageBitmap — fall through to <img>
    }
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.decoding = 'async';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('image-decode-failed'));
      img.src = url;
    });
    return { bitmap: img, width: img.naturalWidth, height: img.naturalHeight };
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Decoded image for an asset id, cached; concurrent calls share one load.
 * Null when the asset is missing or undecodable (callers just skip drawing
 * that frame). */
export function loadImageAsset(assetId: string): Promise<LoadedImage | null> {
  const hit = cache.get(assetId);
  if (hit) {
    // re-insert to refresh LRU order
    cache.delete(assetId);
    cache.set(assetId, hit);
    return Promise.resolve(hit);
  }
  let flight = inflight.get(assetId);
  if (!flight) {
    flight = decodeFromStore(assetId).finally(() => inflight.delete(assetId));
    inflight.set(assetId, flight);
  }
  return flight;
}

async function decodeFromStore(assetId: string): Promise<LoadedImage | null> {
  const rec = await getAsset(assetId);
  if (!rec) return null;
  const decoded = await decodeImageBlob(rec.blob);
  if (!decoded) return null;
  cache.set(assetId, decoded);
  while (cache.size > MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
  cacheVersion += 1;
  return decoded;
}

/** Test hook — drop every cached decode. */
export function clearImageCache(): void {
  cache.clear();
  cacheVersion += 1;
}
