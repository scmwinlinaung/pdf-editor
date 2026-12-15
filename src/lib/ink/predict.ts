// Pure stroke-trajectory prediction — fakes Apple's predicted touches to cut
// perceived latency for Apple Pencil (web never gets the real thing).
// Linear extrapolation with damping over a short horizon; conservative on
// purpose — a wrong prediction is erased next frame, but it must never
// overshoot a corner badly.

import type { InkSample } from './types';

export interface PredictedPoint {
  x: number;
  y: number;
}

/** Predict where the tip will be `horizonMs` ahead using the last few
 * samples. Returns null when there isn't enough trajectory to extrapolate. */
export function predictPoint(
  samples: InkSample[],
  now: number,
  horizonMs = 32,
): PredictedPoint | null {
  const n = samples.length;
  if (n < 2) return null;
  // use up to the last 4 samples but at least the last 2
  const a = samples[Math.max(0, n - 4)];
  const b = samples[n - 1];
  const dt = b.t - a.t;
  if (dt <= 0) return null;
  // ms since the newest sample — never predict on stale input
  const sinceLast = now - b.t;
  if (sinceLast > 100) return null;
  const vx = (b.x - a.x) / dt; // fraction/ms
  const vy = (b.y - a.y) / dt;
  const speed = Math.hypot(vx, vy);
  if (speed < 1e-5) return null;
  // damping: predict less the faster the stroke moves (fast strokes overshoot)
  const horizon = horizonMs * Math.max(0.35, Math.min(1, 1.6 - speed * 2));
  return { x: b.x + vx * horizon, y: b.y + vy * horizon };
}
