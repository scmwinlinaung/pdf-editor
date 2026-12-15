// Pixel (segment-level) eraser: touching part of a stroke splits it at the
// eraser circle boundary and keeps the untouched remainder as new strokes —
// the Notability pixel-eraser behavior. Splitting uses line–circle
// intersection so straight segments (rdp-collapsed strokes) split exactly,
// not just at existing sample points. Pure and DOM-free (smoke-tested).

import type { NoteStroke, StrokePoint } from '../notes/model';
import { newId } from '../notes/model';
import { distToSegmentPx } from './hitTest';

export interface EraseUpdate {
  /** ids of strokes fully removed (no surviving remainder) */
  removedIds: string[];
  /** new strokes replacing partially-erased ones */
  added: NoteStroke[];
}

const MIN_PIECE_LEN_PX = 6; // virtual px — tiny remainders are clutter
const SCALE = 1000;

/** Kept sub-ranges (t ∈ [0,1]) of segment a→b outside the eraser circle. */
function keptRanges(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  r: number,
): Array<[number, number]> {
  const dx = ax - cx;
  const dy = ay - cy;
  const ex = bx - ax;
  const ey = by - ay;
  const a2 = ex * ex + ey * ey;
  const b2 = 2 * (dx * ex + dy * ey);
  const c2 = dx * dx + dy * dy - r * r;
  if (a2 < 1e-9) return c2 > 0 ? [[0, 1]] : [];
  const disc = b2 * b2 - 4 * a2 * c2;
  if (disc <= 0) {
    // circle misses the segment line entirely
    return c2 > 0 ? [[0, 1]] : [];
  }
  const sq = Math.sqrt(disc);
  const tLo = Math.max(0, (-b2 - sq) / (2 * a2));
  const tHi = Math.min(1, (-b2 + sq) / (2 * a2));
  if (tLo >= 1 || tHi <= 0) return [[0, 1]]; // circle beyond both ends
  const out: Array<[number, number]> = [];
  if (tLo > 0) out.push([0, tLo]);
  if (tHi < 1) out.push([tHi, 1]);
  return out;
}

interface SeqItem {
  pt: StrokePoint;
  /** segment width for this point (fraction of page width) */
  w: number;
}

const BREAK = Symbol('break');

function strokeLengthPx(points: Array<{ x: number; y: number }>, aspect: number): number {
  let len = 0;
  for (let i = 1; i < points.length; i++) {
    const dx = (points[i].x - points[i - 1].x) * SCALE;
    const dy = (points[i].y - points[i - 1].y) * SCALE * aspect;
    len += Math.hypot(dx, dy);
  }
  return len;
}

/**
 * Erase everything within `radiusPx` (virtual page px) of one point.
 * Touched strokes split at the circle boundary; pieces shorter than
 * MIN_PIECE_LEN_PX are dropped. Returns the delta to apply to the page.
 */
export function eraseAtPoint(
  strokes: NoteStroke[],
  xF: number,
  yF: number,
  radiusPx: number,
  aspect: number,
): EraseUpdate {
  const removedIds: string[] = [];
  const added: NoteStroke[] = [];
  const px = xF * SCALE;
  const py = yF * SCALE * aspect;
  const radiusFrac = radiusPx / SCALE;

  for (const stroke of strokes) {
    // cheap bbox reject, inflated by the eraser radius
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
    if (xF < x0 - radiusFrac || xF > x1 + radiusFrac || yF < y0 - radiusFrac || yF > y1 + radiusFrac) {
      continue;
    }

    const pts = stroke.points;
    const widths = stroke.widths ?? pts.map(() => stroke.widthFrac);
    const interp = (a: StrokePoint, b: StrokePoint, t: number, w: number): SeqItem => ({
      pt: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, p: a.p },
      w,
    });

    // single-point stroke: distance test only
    if (pts.length === 1) {
      const d = Math.hypot(px - pts[0].x * SCALE, py - pts[0].y * SCALE * aspect);
      if (d <= radiusPx) removedIds.push(stroke.id);
      continue;
    }

    // build the kept-point sequence with BREAK markers at eraser crossings
    const seq: Array<SeqItem | typeof BREAK> = [{ pt: pts[0], w: widths[0] }];
    let touched = false;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const hot =
        distToSegmentPx(px, py, a.x * SCALE, a.y * SCALE * aspect, b.x * SCALE, b.y * SCALE * aspect) <= radiusPx;
      if (!hot) {
        seq.push({ pt: b, w: widths[i] });
        continue;
      }
      touched = true;
      const ranges = keptRanges(
        a.x * SCALE,
        a.y * SCALE * aspect,
        b.x * SCALE,
        b.y * SCALE * aspect,
        px,
        py,
        radiusPx,
      );
      for (const [t0, t1] of ranges) {
        if (t0 > 0) {
          // kept range detached from the segment start → new run begins here
          seq.push(BREAK);
          seq.push(interp(a, b, t0, widths[i]));
        }
        // t0 === 0 → the kept head continues the current run (no break)
        seq.push(interp(a, b, t1, widths[i]));
        if (t1 === 1) seq.push({ pt: b, w: widths[i] });
      }
      if (ranges.length === 0) seq.push(BREAK);
    }
    if (!touched) continue;
    removedIds.push(stroke.id);

    // split at breaks → pieces
    let run: SeqItem[] = [];
    const items: Array<SeqItem | typeof BREAK> = [...seq, BREAK];
    for (const item of items) {
      if (item === BREAK) {
        if (run.length >= 2 && strokeLengthPx(run.map((s) => s.pt), aspect) >= MIN_PIECE_LEN_PX) {
          added.push({
            ...stroke,
            id: newId(),
            points: run.map((s) => s.pt),
            widths: run.map((s) => s.w),
          });
        }
        run = [];
      } else {
        run.push(item);
      }
    }
  }

  return { removedIds, added };
}
