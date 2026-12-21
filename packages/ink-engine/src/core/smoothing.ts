// Pure stroke geometry: decimation, simplification, smoothing, flattening.
// All math is aspect-corrected — fraction coordinates are non-isotropic on
// A4-style pages, so distances compare in a virtual pixel space.

import type { InkSample, StrokePointLike } from './types';

/** Perceptual page aspect (h/w) used to weight y distances. */
export type AspectProvider = number;

/** Remove samples closer than `minDistPx` (in a virtual 1000px-wide page
 * space) to the previous sample. Keeps the first sample always. */
export function decimate(samples: InkSample[], minDistPx: number, aspect: number): InkSample[] {
  if (samples.length === 0) return [];
  const out: InkSample[] = [samples[0]];
  const scale = 1000;
  for (let i = 1; i < samples.length; i++) {
    const last = out[out.length - 1];
    const dx = (samples[i].x - last.x) * scale;
    const dy = (samples[i].y - last.y) * scale * aspect;
    if (Math.hypot(dx, dy) >= minDistPx) out.push(samples[i]);
  }
  return out;
}

/** Ramer–Douglas–Peucker simplification on fraction points (aspect-corrected),
 * used at commit to cut sample counts before storing. Never drops endpoints. */
export function rdpSimplify(
  points: StrokePointLike[],
  epsilonPx: number,
  aspect: number,
): StrokePointLike[] {
  if (points.length <= 2) return points.slice();
  const scale = 1000;
  const px = (p: StrokePointLike) => ({ x: p.x * scale, y: p.y * scale * aspect, ref: p });
  const first = px(points[0]);
  const last = px(points[points.length - 1]);
  const keep = new Array<boolean>(points.length).fill(false);
  keep[0] = true;
  keep[points.length - 1] = true;
  const stack: Array<[number, number]> = [[0, points.length - 1]];
  while (stack.length > 0) {
    const [lo, hi] = stack.pop()!;
    if (hi - lo < 2) continue;
    const a = px(points[lo]);
    const b = px(points[hi]);
    let maxDist = -1;
    let maxIdx = -1;
    for (let i = lo + 1; i < hi; i++) {
      const c = px(points[i]);
      const d = pointToSegment(c, a, b);
      if (d > maxDist) {
        maxDist = d;
        maxIdx = i;
      }
    }
    if (maxDist > epsilonPx && maxIdx > 0) {
      keep[maxIdx] = true;
      stack.push([lo, maxIdx], [maxIdx, hi]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

function pointToSegment(
  c: { x: number; y: number },
  a: { x: number; y: number },
  b: { x: number; y: number },
): number {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const lenSq = abx * abx + aby * aby;
  let t = lenSq === 0 ? 0 : ((c.x - a.x) * abx + (c.y - a.y) * aby) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const cx = a.x + t * abx;
  const cy = a.y + t * aby;
  return Math.hypot(c.x - cx, c.y - cy);
}

export interface SmoothPoint {
  x: number;
  y: number;
  p: number;
  /** live width fraction interpolated alongside pressure (undefined when
   * the input stroke carried none — see InkSample.wf) */
  wf?: number;
}

/** One Chaikin corner-cutting pass (keeps endpoints). Iterations: 1 is
 * plenty for pen input that has already been decimated. */
export function chaikinSmooth(points: StrokePointLike[], iterations: number): SmoothPoint[] {
  let pts: SmoothPoint[] = points.map((p) => ({ x: p.x, y: p.y, p: p.p ?? 0.5, wf: p.wf }));
  for (let it = 0; it < iterations; it++) {
    if (pts.length < 3) break;
    const next: SmoothPoint[] = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const wf1 = a.wf != null && b.wf != null ? a.wf * 0.75 + b.wf * 0.25 : a.wf ?? b.wf;
      const wf2 = a.wf != null && b.wf != null ? a.wf * 0.25 + b.wf * 0.75 : a.wf ?? b.wf;
      next.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25, p: a.p * 0.75 + b.p * 0.25, wf: wf1 });
      next.push({ x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75, p: a.p * 0.25 + b.p * 0.75, wf: wf2 });
    }
    next.push(pts[pts.length - 1]);
    pts = next;
  }
  return pts;
}

/** Quadratic mid-point flattening: control = raw point i, end = midpoint
 * (i, i+1). The classic smooth-polyline canvas technique. */
export interface QuadSeg {
  /** control point (fractions) */
  cx: number;
  cy: number;
  /** end point (fractions) */
  x: number;
  y: number;
}

export function buildQuadSegments(points: Array<{ x: number; y: number }>): QuadSeg[] {
  if (points.length < 2) return [];
  const segs: QuadSeg[] = [];
  for (let i = 1; i < points.length - 1; i++) {
    segs.push({
      cx: points[i].x,
      cy: points[i].y,
      x: (points[i].x + points[i + 1].x) / 2,
      y: (points[i].y + points[i + 1].y) / 2,
    });
  }
  // final segment: control = last-1 raw point, end = last raw point
  const n = points.length;
  segs.push({ cx: points[n - 2].x, cy: points[n - 2].y, x: points[n - 1].x, y: points[n - 1].y });
  return segs;
}

/** Total stroke length in virtual px (aspect-corrected). */
export function strokeLengthPx(points: Array<{ x: number; y: number }>, aspect: number): number {
  let len = 0;
  const scale = 1000;
  for (let i = 1; i < points.length; i++) {
    const dx = (points[i].x - points[i - 1].x) * scale;
    const dy = (points[i].y - points[i - 1].y) * scale * aspect;
    len += Math.hypot(dx, dy);
  }
  return len;
}
