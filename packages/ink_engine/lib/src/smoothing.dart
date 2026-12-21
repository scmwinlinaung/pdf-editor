// Pure stroke geometry: decimation, simplification, smoothing, flattening.
// All math is aspect-corrected — fraction coordinates are non-isotropic on
// A4-style pages, so distances compare in a virtual pixel space.

import 'dart:math' as math;

import 'types.dart';

/// Remove samples closer than `minDistPx` (in a virtual 1000px-wide page
/// space) to the previous sample. Keeps the first sample always.
List<InkSample> decimate(
    List<InkSample> samples, double minDistPx, double aspect) {
  if (samples.isEmpty) return const [];
  final out = <InkSample>[samples.first];
  const scale = 1000.0;
  for (var i = 1; i < samples.length; i++) {
    final last = out.last;
    final dx = (samples[i].x - last.x) * scale;
    final dy = (samples[i].y - last.y) * scale * aspect;
    if (math.sqrt(dx * dx + dy * dy) >= minDistPx) out.add(samples[i]);
  }
  return out;
}

/// Ramer–Douglas–Peucker simplification on fraction points (aspect-corrected),
/// used at commit to cut sample counts before storing. Never drops endpoints.
List<StrokePointLike> rdpSimplify(
  List<StrokePointLike> points,
  double epsilonPx,
  double aspect,
) {
  if (points.length <= 2) return List.of(points);
  const scale = 1000.0;
  double pxX(int i) => points[i].x * scale;
  double pxY(int i) => points[i].y * scale * aspect;
  final keep = List<bool>.filled(points.length, false);
  keep[0] = true;
  keep[points.length - 1] = true;
  final stack = <(int, int)>[(0, points.length - 1)];
  while (stack.isNotEmpty) {
    final (lo, hi) = stack.removeLast();
    if (hi - lo < 2) continue;
    final a = (pxX(lo), pxY(lo));
    final b = (pxX(hi), pxY(hi));
    // ignore unused first/last bindings
    var maxDist = -1.0;
    var maxIdx = -1;
    for (var i = lo + 1; i < hi; i++) {
      final c = (pxX(i), pxY(i));
      final d = _pointToSegment(c.$1, c.$2, a.$1, a.$2, b.$1, b.$2);
      if (d > maxDist) {
        maxDist = d;
        maxIdx = i;
      }
    }
    if (maxDist > epsilonPx && maxIdx > 0) {
      keep[maxIdx] = true;
      stack
        ..add((lo, maxIdx))
        ..add((maxIdx, hi));
    }
  }
  return [
    for (var i = 0; i < points.length; i++)
      if (keep[i]) points[i]
  ];
}

double _pointToSegment(
  double cx,
  double cy,
  double ax,
  double ay,
  double bx,
  double by,
) {
  final abx = bx - ax;
  final aby = by - ay;
  final lenSq = abx * abx + aby * aby;
  var t = lenSq == 0 ? 0.0 : ((cx - ax) * abx + (cy - ay) * aby) / lenSq;
  t = t.clamp(0.0, 1.0);
  final qx = ax + t * abx;
  final qy = ay + t * aby;
  return math.sqrt((cx - qx) * (cx - qx) + (cy - qy) * (cy - qy));
}

/// A smoothed fraction point (pressure defaulted where the input lacked it).
class SmoothPoint implements StrokePointLike {
  /// fraction of page width (0..1)
  @override
  final double x;

  /// fraction of page height (0..1)
  @override
  final double y;

  /// pressure 0..1
  @override
  final double p;

  /// live width fraction interpolated alongside pressure (null when the
  /// input stroke carried none — see [InkSample.wf])
  @override
  final double? wf;

  /// Constant points make test fixtures cheap.
  const SmoothPoint(this.x, this.y, this.p, [this.wf]);
}

/// One Chaikin corner-cutting pass (keeps endpoints). Iterations: 1 is
/// plenty for pen input that has already been decimated.
List<SmoothPoint> chaikinSmooth(List<StrokePointLike> points, int iterations) {
  var pts = [
    for (final p in points) SmoothPoint(p.x, p.y, p.p ?? 0.5, p.wf),
  ];
  for (var it = 0; it < iterations; it++) {
    if (pts.length < 3) break;
    final next = <SmoothPoint>[pts.first];
    for (var i = 0; i < pts.length - 1; i++) {
      final a = pts[i];
      final b = pts[i + 1];
      final wf1 = a.wf != null && b.wf != null
          ? a.wf! * 0.75 + b.wf! * 0.25
          : (a.wf ?? b.wf);
      final wf2 = a.wf != null && b.wf != null
          ? a.wf! * 0.25 + b.wf! * 0.75
          : (a.wf ?? b.wf);
      next.add(SmoothPoint(a.x * 0.75 + b.x * 0.25, a.y * 0.75 + b.y * 0.25,
          a.p * 0.75 + b.p * 0.25, wf1));
      next.add(SmoothPoint(a.x * 0.25 + b.x * 0.75, a.y * 0.25 + b.y * 0.75,
          a.p * 0.25 + b.p * 0.75, wf2));
    }
    next.add(pts.last);
    pts = next;
  }
  return pts;
}

/// Quadratic mid-point flattening: control = raw point i, end = midpoint
/// (i, i+1). The classic smooth-polyline technique.
/// One quadratic segment of the flattened stroke polyline.
class QuadSeg {
  /// control point (fractions)
  final double cx;
  final double cy;

  /// end point (fractions)
  final double x;
  final double y;

  /// Constant segments make test fixtures cheap.
  const QuadSeg(
      {required this.cx, required this.cy, required this.x, required this.y});
}

/// Flatten fraction points into quadratic segments; needs ≥ 2 points.
List<QuadSeg> buildQuadSegments(List<StrokePointLike> points) {
  if (points.length < 2) return const [];
  final segs = <QuadSeg>[];
  for (var i = 1; i < points.length - 1; i++) {
    segs.add(QuadSeg(
      cx: points[i].x,
      cy: points[i].y,
      x: (points[i].x + points[i + 1].x) / 2,
      y: (points[i].y + points[i + 1].y) / 2,
    ));
  }

  // final segment: control = last-1 raw point, end = last raw point
  final n = points.length;
  segs.add(QuadSeg(
    cx: points[n - 2].x,
    cy: points[n - 2].y,
    x: points[n - 1].x,
    y: points[n - 1].y,
  ));
  return segs;
}

/// Total stroke length in virtual px (aspect-corrected).
double strokeLengthPx(List<StrokePointLike> points, double aspect) {
  var len = 0.0;
  const scale = 1000.0;
  for (var i = 1; i < points.length; i++) {
    final dx = (points[i].x - points[i - 1].x) * scale;
    final dy = (points[i].y - points[i - 1].y) * scale * aspect;
    len += math.sqrt(dx * dx + dy * dy);
  }
  return len;
}
