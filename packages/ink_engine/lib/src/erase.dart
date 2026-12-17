// Pixel (segment-level) eraser: touching part of a stroke splits it at the
// eraser circle boundary and keeps the untouched remainder as new strokes —
// the Notability pixel-eraser behavior. Splitting uses line-circle
// intersection so straight segments (rdp-collapsed strokes) split exactly,
// not just at existing sample points. Pure and platform-free.

import 'dart:math' as math;

import 'hit_test.dart';
import 'model.dart';

/// Delta from one erase step: fully removed ids + replacement pieces.
class EraseUpdate {
  /// ids of strokes fully removed (no surviving remainder)
  final List<String> removedIds;

  /// new strokes replacing partially-erased ones
  final List<NoteStroke> added;

  /// Constant deltas make test fixtures cheap.
  const EraseUpdate({required this.removedIds, required this.added});
}

const double _minPieceLenPx = 6; // virtual px — tiny remainders are clutter
const double _scale = 1000;

/// Kept sub-ranges (t in [0,1]) of segment a->b outside the eraser circle.
List<List<double>> _keptRanges(
  double ax,
  double ay,
  double bx,
  double by,
  double cx,
  double cy,
  double r,
) {
  final dx = ax - cx;
  final dy = ay - cy;
  final ex = bx - ax;
  final ey = by - ay;
  final a2 = ex * ex + ey * ey;
  final b2 = 2 * (dx * ex + dy * ey);
  final c2 = dx * dx + dy * dy - r * r;
  if (a2 < 1e-9) {
    return c2 > 0
        ? const [
            [0, 1]
          ]
        : const [];
  }
  final disc = b2 * b2 - 4 * a2 * c2;
  if (disc <= 0) {
    // circle misses the segment line entirely
    return c2 > 0
        ? [
            [0, 1]
          ]
        : const [];
  }
  final sq = math.sqrt(disc);
  final tLo = math.max(0.0, (-b2 - sq) / (2 * a2));
  final tHi = math.min(1.0, (-b2 + sq) / (2 * a2));
  if (tLo >= 1 || tHi <= 0) {
    return const [
      [0, 1]
    ]; // circle beyond both ends
  }
  final out = <List<double>>[];
  if (tLo > 0) out.add([0, tLo]);
  if (tHi < 1) out.add([tHi, 1]);
  return out;
}

class _SeqItem {
  final StrokePoint pt;

  /// segment width for this point (fraction of page width)
  final double w;

  const _SeqItem(this.pt, this.w);
}

double _lenOf(List<_SeqItem> run, double aspect) {
  var len = 0.0;
  for (var i = 1; i < run.length; i++) {
    final dx = (run[i].pt.x - run[i - 1].pt.x) * _scale;
    final dy = (run[i].pt.y - run[i - 1].pt.y) * _scale * aspect;
    len += math.sqrt(dx * dx + dy * dy);
  }
  return len;
}

/// Erase everything within `radiusPx` (virtual page px) of one point.
/// Touched strokes split at the circle boundary; pieces shorter than
/// [_minPieceLenPx] are dropped. Returns the delta to apply to the page.
EraseUpdate eraseAtPoint(
  List<NoteStroke> strokes,
  double xF,
  double yF,
  double radiusPx,
  double aspect,
) {
  final removedIds = <String>[];
  final added = <NoteStroke>[];
  final px = xF * _scale;
  final py = yF * _scale * aspect;
  final radiusFrac = radiusPx / _scale;

  for (final stroke in strokes) {
    // cheap bbox reject, inflated by the eraser radius
    var x0 = double.infinity;
    var y0 = double.infinity;
    var x1 = double.negativeInfinity;
    var y1 = double.negativeInfinity;
    for (final p in stroke.points) {
      if (p.x < x0) x0 = p.x;
      if (p.y < y0) y0 = p.y;
      if (p.x > x1) x1 = p.x;
      if (p.y > y1) y1 = p.y;
    }
    if (xF < x0 - radiusFrac ||
        xF > x1 + radiusFrac ||
        yF < y0 - radiusFrac ||
        yF > y1 + radiusFrac) {
      continue;
    }

    final pts = stroke.points;
    final widths = stroke.widths ?? List.filled(pts.length, stroke.widthFrac);

    StrokePoint interp(StrokePoint a, StrokePoint b, double t, double w) =>
        StrokePoint(
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t,
          p: a.p,
        );

    // single-point stroke: distance test only
    if (pts.length == 1) {
      final dx = px - pts[0].x * _scale;
      final dy = py - pts[0].y * _scale * aspect;
      if (math.sqrt(dx * dx + dy * dy) <= radiusPx) removedIds.add(stroke.id);
      continue;
    }

    // build kept-point runs; a new run starts at every eraser crossing
    final runs = <List<_SeqItem>>[
      [_SeqItem(pts[0], widths[0])]
    ];
    var touched = false;
    for (var i = 1; i < pts.length; i++) {
      final a = pts[i - 1];
      final b = pts[i];
      final hot = distToSegmentPx(
            px,
            py,
            a.x * _scale,
            a.y * _scale * aspect,
            b.x * _scale,
            b.y * _scale * aspect,
          ) <=
          radiusPx;
      if (!hot) {
        runs.last.add(_SeqItem(b, widths[i]));
        continue;
      }
      touched = true;
      final ranges = _keptRanges(
        a.x * _scale,
        a.y * _scale * aspect,
        b.x * _scale,
        b.y * _scale * aspect,
        px,
        py,
        radiusPx,
      );
      for (final range in ranges) {
        final t0 = range[0];
        final t1 = range[1];
        if (t0 > 0) {
          // kept range detached from the segment start -> new run begins here
          runs.add(<_SeqItem>[]);
          runs.last.add(_SeqItem(interp(a, b, t0, widths[i]), widths[i]));
        }
        // t0 == 0 -> the kept head continues the current run (no break)
        runs.last.add(_SeqItem(interp(a, b, t1, widths[i]), widths[i]));
        if (t1 == 1) runs.last.add(_SeqItem(b, widths[i]));
      }
      if (ranges.isEmpty) runs.add(<_SeqItem>[]);
    }
    if (!touched) continue;
    removedIds.add(stroke.id);

    // split runs -> pieces
    for (final run in runs) {
      if (run.length >= 2 && _lenOf(run, aspect) >= _minPieceLenPx) {
        added.add(stroke.copyWith(
          id: newId(),
          points: [for (final s in run) s.pt],
          widths: [for (final s in run) s.w],
        ));
      }
    }
  }

  return EraseUpdate(removedIds: removedIds, added: added);
}

/// One virtual-px segment a→b of a shape outline.
class ShapeSegment {
  /// start x, virtual px
  final double ax;

  /// start y, virtual px
  final double ay;

  /// end x, virtual px
  final double bx;

  /// end y, virtual px
  final double by;

  /// Constant segments make test fixtures cheap.
  const ShapeSegment(this.ax, this.ay, this.bx, this.by);
}

/// Shape outline as virtual-px segments (ellipse sampled along its perimeter).
/// Mirrors renderer geometry so the eraser hits exactly what is drawn.
List<ShapeSegment> shapeSegments(NoteShapeItem shape, double aspect) {
  double x(double f) => f * _scale;
  double y(double f) => f * _scale * aspect;
  if (shape.kind == ShapeKind.line) {
    return [ShapeSegment(x(shape.x0), y(shape.y0), x(shape.x1), y(shape.y1))];
  }
  final left = math.min(shape.x0, shape.x1);
  final right = math.max(shape.x0, shape.x1);
  final top = math.min(shape.y0, shape.y1);
  final bottom = math.max(shape.y0, shape.y1);
  if (shape.kind == ShapeKind.rect) {
    final tl = (x(left), y(top));
    final tr = (x(right), y(top));
    final br = (x(right), y(bottom));
    final bl = (x(left), y(bottom));
    return [
      ShapeSegment(tl.$1, tl.$2, tr.$1, tr.$2),
      ShapeSegment(tr.$1, tr.$2, br.$1, br.$2),
      ShapeSegment(br.$1, br.$2, bl.$1, bl.$2),
      ShapeSegment(bl.$1, bl.$2, tl.$1, tl.$2),
    ];
  }

  // ellipse: parametric perimeter -> polyline
  final cx = x((left + right) / 2);
  final cy = y((top + bottom) / 2);
  final rx = x((right - left).abs() / 2);
  final ry = y((bottom - top).abs() / 2);
  final segs = <ShapeSegment>[];
  const n = 64;
  var prevX = cx + rx;
  var prevY = cy;
  for (var i = 1; i <= n; i++) {
    final a = (i / n) * math.pi * 2;
    final curX = cx + rx * math.cos(a);
    final curY = cy + ry * math.sin(a);
    segs.add(ShapeSegment(prevX, prevY, curX, curY));
    prevX = curX;
    prevY = curY;
  }
  return segs;
}

/// Erase hit-test for shapes: shapes are atomic (no splitting) — the whole
/// shape is removed when the eraser circle touches its outline. Returns the
/// hit shape's id, or null.
String? findShapeAt(
  List<NoteShapeItem> shapes,
  double xF,
  double yF,
  double radiusPx,
  double aspect,
) {
  final px = xF * _scale;
  final py = yF * _scale * aspect;
  for (final shape in shapes) {
    // cheap bbox reject, inflated by the eraser radius
    final x0 = math.min(shape.x0, shape.x1) * _scale;
    final x1 = math.max(shape.x0, shape.x1) * _scale;
    final y0 = math.min(shape.y0, shape.y1) * _scale * aspect;
    final y1 = math.max(shape.y0, shape.y1) * _scale * aspect;
    final pad = radiusPx + 4;
    if (px < x0 - pad || px > x1 + pad || py < y0 - pad || py > y1 + pad) {
      continue;
    }

    // eraser radius plus half the drawn width — widthFrac is a fraction of page width
    final reach = radiusPx + (shape.widthFrac * _scale) / 2;
    for (final seg in shapeSegments(shape, aspect)) {
      if (distToSegmentPx(px, py, seg.ax, seg.ay, seg.bx, seg.by) <= reach) {
        return shape.id;
      }
    }
  }
  return null;
}
