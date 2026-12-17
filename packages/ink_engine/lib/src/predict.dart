// Pure stroke-trajectory prediction — fakes predicted touches to cut
// perceived latency for stylus input (platforms never get the real thing).
// Linear extrapolation with damping over a short horizon; conservative on
// purpose — a wrong prediction is erased next frame, but it must never
// overshoot a corner badly.

import 'dart:math' as math;

import 'types.dart';

/// An extrapolated tip position (page fractions).
class PredictedPoint {
  /// fraction of page width (0..1)
  final double x;

  /// fraction of page height (0..1)
  final double y;

  /// Constant points make test fixtures cheap.
  const PredictedPoint(this.x, this.y);
}

/// Predict where the tip will be `horizonMs` ahead using the last few
/// samples. Returns null when there isn't enough trajectory to extrapolate.
PredictedPoint? predictPoint(
  List<InkSample> samples,
  double now, {
  double horizonMs = 32,
}) {
  final n = samples.length;
  if (n < 2) return null;

  // use up to the last 4 samples but at least the last 2
  final a = samples[math.max(0, n - 4)];
  final b = samples[n - 1];
  final dt = b.t - a.t;
  if (dt <= 0) return null;

  // ms since the newest sample — never predict on stale input
  final sinceLast = now - b.t;
  if (sinceLast > 100) return null;
  final vx = (b.x - a.x) / dt; // fraction/ms
  final vy = (b.y - a.y) / dt;
  final speed = math.sqrt(vx * vx + vy * vy);
  if (speed < 1e-5) return null;

  // damping: predict less the faster the stroke moves (fast strokes overshoot)
  final horizon = horizonMs * math.max(0.35, math.min(1.0, 1.6 - speed * 2));
  return PredictedPoint(b.x + vx * horizon, b.y + vy * horizon);
}
