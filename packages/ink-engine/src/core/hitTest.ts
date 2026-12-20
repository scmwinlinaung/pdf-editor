// Pure hit-testing for the stroke eraser and tap-to-select.
// All distances are aspect-corrected in a virtual 1000px-wide page space —
// fraction coords are non-isotropic, so raw fraction distance is wrong on
// A4-style pages.

import type { NoteImageItem, NoteStroke } from './model';
import { imageBBox } from './image';

export function distToSegmentPx(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  let t = lenSq === 0 ? 0 : ((px - ax) * abx + (py - ay) * aby) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * abx;
  const cy = ay + t * aby;
  return Math.hypot(px - cx, py - cy);
}

/** Min distance (virtual px) from a fraction point to a stroke's polyline. */
export function strokeHitDistance(stroke: NoteStroke, xF: number, yF: number, aspect: number): number {
  const scale = 1000;
  const px = xF * scale;
  const py = yF * scale * aspect;
  let min = Infinity;
  const pts = stroke.points;
  for (let i = 1; i < pts.length; i++) {
    const d = distToSegmentPx(
      px,
      py,
      pts[i - 1].x * scale,
      pts[i - 1].y * scale * aspect,
      pts[i].x * scale,
      pts[i].y * scale * aspect,
    );
    if (d < min) min = d;
  }
  if (pts.length === 1) {
    min = Math.hypot(px - pts[0].x * scale, py - pts[0].y * scale * aspect);
  }
  return min;
}

export interface BBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export function strokeBBox(stroke: NoteStroke, padFrac = 0): BBox {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of stroke.points) {
    if (p.x < x0) x0 = p.x;
    if (p.y < y0) y0 = p.y;
    if (p.x > x1) x1 = p.x;
    if (p.y > y1) y1 = p.y;
  }
  return { x0: x0 - padFrac, y0: y0 - padFrac, x1: x1 + padFrac, y1: y1 + padFrac };
}

/** Topmost stroke whose polyline passes within `tolFrac` of the point.
 * Strokes are searched last-first (array order = paint order). */
export function findStrokeAt(
  strokes: NoteStroke[],
  xF: number,
  yF: number,
  tolFrac: number,
  aspect: number,
): NoteStroke | null {
  const tolPx = tolFrac * 1000;
  for (let i = strokes.length - 1; i >= 0; i--) {
    const stroke = strokes[i];
    // cheap bbox reject first
    const bb = strokeBBox(stroke, tolFrac);
    if (xF < bb.x0 || xF > bb.x1 || yF < bb.y0 || yF > bb.y1) continue;
    if (strokeHitDistance(stroke, xF, yF, aspect) <= tolPx) return stroke;
  }
  return null;
}

/** Topmost image whose bbox (padded for touch) contains the point.
 * Images sit below ink, so callers try strokes first. */
export function findImageAt(
  images: NoteImageItem[],
  xF: number,
  yF: number,
  pageAspect: number,
  padFrac = 0.01,
): NoteImageItem | null {
  for (let i = images.length - 1; i >= 0; i--) {
    const bb = imageBBox(images[i], pageAspect);
    if (xF >= bb.x0 - padFrac && xF <= bb.x1 + padFrac && yF >= bb.y0 - padFrac && yF <= bb.y1 + padFrac) {
      return images[i];
    }
  }
  return null;
}
