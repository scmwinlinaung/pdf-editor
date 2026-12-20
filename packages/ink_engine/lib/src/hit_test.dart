// Pure hit-testing for the stroke eraser and tap-to-select.
// All distances are aspect-corrected in a virtual 1000px-wide page space —
// fraction coords are non-isotropic, so raw fraction distance is wrong on
// A4-style pages.

import 'dart:math' as math;

import 'image.dart';
import 'model.dart';

/// Min distance (px) from point (px,py) to segment a→b.
double distToSegmentPx(
  double px,
  double py,
  double ax,
  double ay,
  double bx,
  double by,
) {
  final abx = bx - ax;
  final aby = by - ay;
  final lenSq = abx * abx + aby * aby;
  var t = lenSq == 0 ? 0.0 : ((px - ax) * abx + (py - ay) * aby) / lenSq;
  t = t.clamp(0.0, 1.0);
  final cx = ax + t * abx;
  final cy = ay + t * aby;
  return math.sqrt((px - cx) * (px - cx) + (py - cy) * (py - cy));
}

/// Min distance (virtual px) from a fraction point to a stroke's polyline.
double strokeHitDistance(
    NoteStroke stroke, double xF, double yF, double aspect) {
  const scale = 1000.0;
  final px = xF * scale;
  final py = yF * scale * aspect;
  var min = double.infinity;
  final pts = stroke.points;
  for (var i = 1; i < pts.length; i++) {
    final d = distToSegmentPx(
      px,
      py,
      pts[i - 1].x * scale,
      pts[i - 1].y * scale * aspect,
      pts[i].x * scale,
      pts[i].y * scale * aspect,
    );
    if (d < min) min = d;
  }
  if (pts.length == 1) {
    min = math.sqrt((px - pts[0].x * scale) * (px - pts[0].x * scale) +
        (py - pts[0].y * scale * aspect) * (py - pts[0].y * scale * aspect));
  }
  return min;
}

/// Fraction-space axis-aligned bounding box.
class BBox {
  /// left edge, fraction of page width
  final double x0;

  /// top edge, fraction of page height
  final double y0;

  /// right edge, fraction of page width
  final double x1;

  /// bottom edge, fraction of page height
  final double y1;

  /// Constant boxes make test fixtures cheap.
  const BBox(
      {required this.x0, required this.y0, required this.x1, required this.y1});
}

/// Fraction bbox of a stroke's points, optionally padded by [padFrac].
BBox strokeBBox(NoteStroke stroke, [double padFrac = 0]) {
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
  return BBox(
      x0: x0 - padFrac, y0: y0 - padFrac, x1: x1 + padFrac, y1: y1 + padFrac);
}

/// Topmost stroke whose polyline passes within `tolFrac` of the point.
/// Strokes are searched last-first (array order = paint order).
NoteStroke? findStrokeAt(
  List<NoteStroke> strokes,
  double xF,
  double yF,
  double tolFrac,
  double aspect,
) {
  final tolPx = tolFrac * 1000;
  for (var i = strokes.length - 1; i >= 0; i--) {
    final stroke = strokes[i];

    // cheap bbox reject first
    final bb = strokeBBox(stroke, tolFrac);
    if (xF < bb.x0 || xF > bb.x1 || yF < bb.y0 || yF > bb.y1) continue;
    if (strokeHitDistance(stroke, xF, yF, aspect) <= tolPx) return stroke;
  }
  return null;
}

/// Topmost image whose bbox (padded for touch) contains the point.
/// Images sit below ink, so callers try strokes first.
NoteImageItem? findImageAt(
  List<NoteImageItem> images,
  double xF,
  double yF,
  double pageAspect, [
  double padFrac = 0.01,
]) {
  for (var i = images.length - 1; i >= 0; i--) {
    final bb = imageBBox(images[i], pageAspect);
    if (xF >= bb.x0 - padFrac &&
        xF <= bb.x1 + padFrac &&
        yF >= bb.y0 - padFrac &&
        yF <= bb.y1 + padFrac) {
      return images[i];
    }
  }
  return null;
}
