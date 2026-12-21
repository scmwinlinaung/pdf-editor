// Pure width computation: pressure smoothing + velocity taper.
// Pen strokes get variable width; mouse/touch get a constant 0.5 effective
// pressure so desktop mice and integration tests produce clean lines.

import 'dart:math' as math;

import 'types.dart';

/// Clamp raw pressure to a usable range for pen pointers.
double effectivePressure(double p, String pointerType) {
  if (pointerType != 'pen') return 0.5;
  if (p.isNaN || p.isInfinite || p <= 0) return 0.35;
  return math.max(0.05, math.min(1.0, p));
}

/// Exponential moving average for pressure (kills stylus jitter).
double smoothPressure(double prev, double next, [double alpha = 0.35]) =>
    prev * (1 - alpha) + next * alpha;

/// Inputs for one segment's width computation.
class SegmentWidthOpts {
  /// stroke base width in backing px
  final double baseWidthPx;

  /// EMA-smoothed pressure 0..1
  final double pressure;

  /// px/ms in virtual page space
  final double speedPxPerMs;

  /// previous segment's rendered width (for taper continuity)
  final double prevPx;

  /// which ink — highlighter overrides the width formula
  final InkToolKind kind;

  /// Constant options make test fixtures cheap.
  const SegmentWidthOpts({
    required this.baseWidthPx,
    required this.pressure,
    required this.speedPxPerMs,
    required this.prevPx,
    required this.kind,
  });
}

/// Width of one segment in backing px.
/// - pen: base * pressure response (0.55..1.3) * velocity taper (faster ->
///   thinner, clamped to +/-20%), then EMA-smoothed against the previous width.
/// - highlighter: constant wide flat width (alpha comes from rendering).
double segmentWidthPx(SegmentWidthOpts o) {
  if (o.kind == InkToolKind.highlighter) return o.baseWidthPx * 4.5;
  final pressureResp = 0.55 + 0.75 * o.pressure;
  final taper = math.min(1.2, math.max(0.75, 1.15 - o.speedPxPerMs * 0.02));
  final raw = o.baseWidthPx * pressureResp * taper;
  // smooth so width transitions don't band
  return o.prevPx > 0 ? o.prevPx * 0.7 + raw * 0.3 : raw;
}

/// Minimal per-sample pressure view accepted by [strokeWidthsPx].
class WidthPoint implements StrokePointLike {
  /// pressure 0..1
  @override
  final double p;

  /// unused — widths only read pressure
  @override
  double get x => 0;

  /// unused — widths only read pressure
  @override
  double get y => 0;

  /// unused — widths only read pressure
  @override
  double? get wf => null;

  /// Constant points make test fixtures cheap.
  const WidthPoint(this.p);
}

/// Compute per-sample widths (backing px) over a whole finished point run.
/// Fallback for drafts without live widths: sample pressure is already
/// EMA-smoothed by the engine, so use it directly — a second EMA here dragged
/// short strokes visibly thinner at pen-up.
List<double> strokeWidthsPx(
  List<StrokePointLike> samples,
  double baseWidthPx,
  InkToolKind kind,
) {
  final out = <double>[];
  var prev = 0.0;
  for (final s in samples) {
    final w = segmentWidthPx(SegmentWidthOpts(
      baseWidthPx: baseWidthPx,
      pressure: s.p ?? 0.5,
      speedPxPerMs: 0,
      prevPx: prev,
      kind: kind,
    ));
    out.add(w);
    prev = w;
  }
  return out;
}
