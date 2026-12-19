// Pure mapping from @cantoo/pdf-lib extractContents() image assets to the
// editor's fraction coordinate space (top-left origin). No DOM — Node-testable
// (scripts/smoke.mjs). Preview object URLs are assigned by the caller.

export interface ImageSpan {
  xFrac: number;
  yFrac: number;
  wFrac: number;
  hFrac: number;
  /** object URL of a preview thumbnail — set by the browser caller */
  previewUrl?: string;
  mime: 'image/jpeg' | 'image/png';
}

/** Structural subset of extractContents()' image asset. */
export interface PdfImageAsset {
  /** lower-left x of the drawn image, PDF user space */
  x: number;
  /** lower-left y of the drawn image, PDF user space */
  y: number;
  width: number;
  height: number;
  /** drawn size in page user space */
  drawWidth: number;
  drawHeight: number;
  mimeType: 'image/jpeg' | 'image/png';
}

const SLACK = 0.02;

/**
 * Map an extracted image asset to a span in page fractions (top-left origin).
 * Returns null for degenerate or fully off-page assets.
 *
 * extractContents() reads x/y from the CTM translation only, so generators
 * that paint with a flipped Y (`cm w 0 0 -h x y+h`) report a lower-left y one
 * image-height too high. Repair heuristic: if the reported box pokes above
 * the top edge while the mirrored box fits, treat the reported y as the TOP.
 */
export function toImageSpan(asset: PdfImageAsset, viewW: number, viewH: number): ImageSpan | null {
  if (!(viewW > 0) || !(viewH > 0)) return null;
  if (asset.drawWidth < 1 || asset.drawHeight < 1) return null;
  if (asset.width < 1 || asset.height < 1) return null;

  let y = asset.y;
  if (y + asset.drawHeight > viewH * (1 + SLACK) && y - asset.drawHeight >= -viewH * SLACK) {
    y -= asset.drawHeight;
  }

  const xFrac = asset.x / viewW;
  const yFrac = 1 - (y + asset.drawHeight) / viewH;
  const wFrac = asset.drawWidth / viewW;
  const hFrac = asset.drawHeight / viewH;

  // discard boxes entirely off the page (with slack)
  if (xFrac > 1 + SLACK || yFrac > 1 + SLACK) return null;
  if (xFrac + wFrac < -SLACK || yFrac + hFrac < -SLACK) return null;

  const clamp = (v: number) => Math.min(Math.max(v, -SLACK), 1 + SLACK);
  return {
    xFrac: clamp(xFrac),
    yFrac: clamp(yFrac),
    wFrac: clamp(xFrac + wFrac) - clamp(xFrac),
    hFrac: clamp(yFrac + hFrac) - clamp(yFrac),
    mime: asset.mimeType,
  };
}
