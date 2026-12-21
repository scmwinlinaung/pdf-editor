// Pure width computation: pressure smoothing + velocity taper.
// Pen strokes get variable width; mouse/touch get a constant 0.5 effective
// pressure so desktop mice and Playwright-driven tests produce clean lines
// (Chromium reports 0.5 while a mouse button is down; Safari may report 0).

/** Clamp raw pressure to a usable range for pen pointers. */
export function effectivePressure(p: number, pointerType: string): number {
  if (pointerType !== 'pen') return 0.5;
  if (!Number.isFinite(p) || p <= 0) return 0.35;
  return Math.min(1, Math.max(0.05, p));
}

/** Exponential moving average for pressure (kills Pencil jitter). */
export function smoothPressure(prev: number, next: number, alpha = 0.35): number {
  return prev * (1 - alpha) + next * alpha;
}

export interface SegmentWidthOpts {
  baseWidthPx: number;
  pressure: number;
  /** px/ms in virtual page space */
  speedPxPerMs: number;
  /** previous segment's rendered width (for taper continuity) */
  prevPx: number;
  kind: 'pen' | 'highlighter';
}

/**
 * Width of one segment in backing px.
 * - pen: base * pressure response (0.55..1.3) * velocity taper (faster →
 *   thinner, clamped to ±20%), then EMA-smoothed against the previous width.
 * - highlighter: constant wide flat width (alpha comes from rendering).
 */
export function segmentWidthPx(o: SegmentWidthOpts): number {
  if (o.kind === 'highlighter') return o.baseWidthPx * 4.5;
  const pressureResp = 0.55 + 0.75 * o.pressure;
  const taper = Math.min(1.2, Math.max(0.75, 1.15 - o.speedPxPerMs * 0.02));
  const raw = o.baseWidthPx * pressureResp * taper;
  // smooth so width transitions don't band
  return o.prevPx > 0 ? o.prevPx * 0.7 + raw * 0.3 : raw;
}

export interface WidthPoint {
  p: number;
}

/** Compute per-sample widths (backing px) over a whole finished point run.
 * Fallback for drafts without live widths (buffered-gesture commits): sample
 * pressure is already EMA-smoothed by the engine, so use it directly — a
 * second EMA here dragged short strokes visibly thinner at pen-up. */
export function strokeWidthsPx(
  samples: WidthPoint[],
  baseWidthPx: number,
  kind: 'pen' | 'highlighter',
): number[] {
  const out: number[] = [];
  let prev = 0;
  for (let i = 0; i < samples.length; i++) {
    const w = segmentWidthPx({
      baseWidthPx,
      pressure: samples[i].p,
      speedPxPerMs: 0,
      prevPx: prev,
      kind,
    });
    out.push(w);
    prev = w;
  }
  return out;
}
