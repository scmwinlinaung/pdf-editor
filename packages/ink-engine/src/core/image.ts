// Image element geometry — pure and DOM-free, mirroring ruler.ts: smoke
// tests exercise the exact math CanvasStage and the image overlay share.
// All coords are page fractions (0..1, top-left origin). Height is derived
// from wFrac and the image's natural aspect (h/w — same convention as
// PaperKind aspects), so photos never distort.

import type { NoteImageItem } from './model';
import type { BBox } from './hitTest';

export type ImageCorner = 'nw' | 'ne' | 'sw' | 'se';

/** Insert width as a fraction of page width before height fitting. */
export const IMAGE_DEFAULT_W_FRAC = 0.5;
/** The inserted image never exceeds this fraction of the page height. */
export const IMAGE_MAX_H_FRAC = 0.8;
/** Smallest resizable width (fraction of page width). */
export const IMAGE_MIN_W_FRAC = 0.05;

/** Image height as a fraction of page height (needs the page's h/w aspect). */
export function imageHFrac(item: Pick<NoteImageItem, 'wFrac' | 'aspect'>, pageAspect: number): number {
  return (item.wFrac * item.aspect) / pageAspect;
}

/**
 * Placement for a freshly inserted image: centered, IMAGE_DEFAULT_W_FRAC wide,
 * shrunk if needed to keep the height within IMAGE_MAX_H_FRAC of the page.
 * Pure.
 */
export function insertImageFrac(assetId: string, aspect: number, pageAspect: number): NoteImageItem {
  const wFrac = Math.min(IMAGE_DEFAULT_W_FRAC, (IMAGE_MAX_H_FRAC * pageAspect) / Math.max(aspect, 0.05));
  const hFrac = (wFrac * aspect) / pageAspect;
  return { id: '', assetId, x: (1 - wFrac) / 2, y: (1 - hFrac) / 2, wFrac, aspect };
}

/**
 * Move by (dxFrac, dyFrac), clamped so the image stays on the page. Pure —
 * callers own persistence; this only does the math.
 */
export function moveImageFrac(item: NoteImageItem, dxFrac: number, dyFrac: number, pageAspect: number): NoteImageItem {
  const hFrac = imageHFrac(item, pageAspect);
  const x = Math.min(1 - item.wFrac, Math.max(0, item.x + dxFrac));
  const y = Math.min(1 - hFrac, Math.max(0, item.y + dyFrac));
  return { ...item, x, y };
}

/**
 * Corner-drag resize, aspect-locked: the corner opposite `corner` stays
 * anchored, width follows the pointer's horizontal distance, then clamps to
 * [IMAGE_MIN_W_FRAC, page width] and to the height the anchored side allows
 * (top-anchored: space below; bottom-anchored: space above). Pure.
 */
export function resizeImageCornerFrac(
  item: NoteImageItem,
  corner: ImageCorner,
  pxFrac: number,
  pyFrac: number,
  pageAspect: number,
): NoteImageItem {
  const anchorX = corner === 'nw' || corner === 'sw' ? item.x + item.wFrac : item.x;
  const anchorY = corner === 'nw' || corner === 'ne' ? item.y + imageHFrac(item, pageAspect) : item.y;
  const topAnchored = corner === 'sw' || corner === 'se';

  const hCap = topAnchored ? 1 - anchorY : anchorY;
  const maxW = Math.max(IMAGE_MIN_W_FRAC, Math.min(1, hCap * (pageAspect / item.aspect)));
  const wFrac = Math.min(maxW, Math.max(IMAGE_MIN_W_FRAC, Math.abs(pxFrac - anchorX)));

  const hFrac = (wFrac * item.aspect) / pageAspect;
  const x = corner === 'nw' || corner === 'sw' ? anchorX - wFrac : anchorX;
  const y = topAnchored ? anchorY : anchorY - hFrac;
  return { ...item, x, y, wFrac };
}

/** Bounding box in page fractions (aspect-corrected height). */
export function imageBBox(item: NoteImageItem, pageAspect: number): BBox {
  const hFrac = imageHFrac(item, pageAspect);
  return { x0: item.x, y0: item.y, x1: item.x + item.wFrac, y1: item.y + hFrac };
}
