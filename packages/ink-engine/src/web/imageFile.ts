// Turn a picked File into the blob we actually store: decoded, downsampled
// to a sane maximum, re-encoded. Phone photos arrive 12 MP+/4 MB+ — storing
// them raw bloats IndexedDB, backups, and PDF export for no visible gain.

import { decodeImageBlob, type LoadedImage } from './imageCache';

export interface PreparedImage {
  blob: Blob;
  mime: string;
  width: number;
  height: number;
  /** natural h/w of the decoded bitmap — the convention every consumer
   * (imageHFrac, renderer drawImage, PDF burn) applies. Stored on the item
   * for aspect-locked resize. */
  aspect: number;
}

/** Longest stored edge, in px — 2048 keeps A4 prints crisp. */
export const IMAGE_MAX_DIM_PX = 2048;
/** Reject absurd picks before decoding them. */
export const IMAGE_MAX_INPUT_BYTES = 25 * 1024 * 1024;

/** Re-encode a decoded bitmap at ≤ IMAGE_MAX_DIM_PX. PNG keeps alpha
 * (screenshots), everything else lands as JPEG 0.9 (photos). */
async function encodeScaled(img: LoadedImage, srcMime: string): Promise<PreparedImage> {
  const scale = Math.min(1, IMAGE_MAX_DIM_PX / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const keepPng = srcMime === 'image/png' || srcMime === 'image/webp';
  const mime = keepPng ? 'image/png' : 'image/jpeg';
  const blob = await drawToBlob(img.bitmap, w, h, mime);
  return { blob, mime, width: w, height: h, aspect: h / w };
}

async function drawToBlob(
  bitmap: CanvasImageSource,
  w: number,
  h: number,
  mime: string,
): Promise<Blob> {
  let canvas: OffscreenCanvas | HTMLCanvasElement;
  if (typeof OffscreenCanvas === 'function') {
    canvas = new OffscreenCanvas(w, h);
  } else {
    canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!ctx) throw new Error('canvas-2d-unavailable');
  ctx.drawImage(bitmap, 0, 0, w, h);
  if ('convertToBlob' in canvas) {
    return canvas.convertToBlob({ type: mime, quality: 0.9 });
  }
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('encode-failed'))),
      mime,
      0.9,
    );
  });
}

/** Validate + downsample a picked image file. Throws with a short reason
 * suitable for surfacing directly to the user. */
export async function prepareImageFile(file: File): Promise<PreparedImage> {
  if (file.size > IMAGE_MAX_INPUT_BYTES) throw new Error('Image is too large (max 25 MB).');
  if (file.type && !file.type.startsWith('image/')) throw new Error('Please choose an image file.');
  const decoded = await decodeImageBlob(file);
  if (!decoded) throw new Error('That image could not be read — try a JPG or PNG.');
  return encodeScaled(decoded, file.type);
}
