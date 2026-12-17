// Ruler (drawing straightedge) geometry for note apps.
// Pure and platform-free. All angles/distances live in SCREEN space (CSS px):
// the user draws against what they see, and an affine fraction->point map
// keeps screen-straight lines straight in the burned PDF.

import 'dart:math' as math;

import 'types.dart';

/// The drawing straightedge's session state: position, rotation, length, thickness.
class RulerState {
  /// center x, fraction of page width
  double xF;

  /// center y, fraction of page height
  double yF;

  /// rotation in radians, screen space (CSS rotate semantics)
  double angle;

  /// bar length as a fraction of page width
  double lenFrac;

  /// bar thickness in CSS px — ambient (viewport-derived); optional for
  /// callers that don't know it
  double? barHPx;

  /// Defaults sit the ruler a third across, horizontal, half a page wide.
  RulerState(
      {this.xF = 0.3,
      this.yF = 0.35,
      this.angle = 0,
      this.lenFrac = 0.5,
      this.barHPx});
}

/// Endpoints of the ruler's drawing edge (the bar's bottom edge), fractions.
/// Endpoints of the ruler's drawing edge (the bar's bottom edge), fractions.
class RulerEdge {
  /// first endpoint x, fraction of page width
  final double x0;

  /// first endpoint y, fraction of page height
  final double y0;

  /// second endpoint x, fraction of page width
  final double x1;

  /// second endpoint y, fraction of page height
  final double y1;

  /// Constant edges make test fixtures cheap.
  const RulerEdge(
      {required this.x0, required this.y0, required this.x1, required this.y1});
}

/// Legacy bar thickness (CSS px) — the fallback when the viewport is unknown.
const double rulerBarHPx = 34;

/// max perpendicular distance (CSS px) for a stroke to count as "along the edge"
const double rulerTolPx = 10;

/// viewport-scaled thickness thresholds:
/// barH = round(clamp(scale * min(vw, vh), min, max))
const double rulerBarHMinPx = 40;
const double rulerBarHMaxPx = 64;
const double rulerBarHScale = 0.075;

/// default bar length: keep >= this many page px on small screens, clamped
/// between the fracs
const double rulerMinLenPx = 260;
const double rulerDefaultLenFracMin = 0.5;
const double rulerDefaultLenFracMax = 0.6;

/// page-width proxy for defaultLenFrac: stage chrome (rail 112 + padding 24)
/// and render cap
const double rulerPageWChromePx = 136;
const double rulerPageWMaxPx = 1200;

const double _snapStep = math.pi / 4;
const double _snapTolRad = (3 * math.pi) / 180;

/// Snap to 45-degree multiples when the user rotates within 3 degrees of one.
double snapAngle(double angle) {
  final nearest = (angle / _snapStep).roundToDouble() * _snapStep;
  return (angle - nearest).abs() <= _snapTolRad ? nearest : angle;
}

/// Bar thickness (CSS px) from the viewport: [rulerBarHScale] of the smaller
/// dimension, clamped to [rulerBarHMinPx, rulerBarHMaxPx]. min() (not height
/// alone) so phone URL-bar collapse doesn't jitter the bar. 0/negative dims
/// (unmeasured) fall back to the legacy [rulerBarHPx]. Pure — testable.
double rulerBarH(double vw, double vh) {
  if (!(vw > 0) || !(vh > 0)) return rulerBarHPx;
  final raw = rulerBarHScale * math.min(vw, vh);
  return raw.clamp(rulerBarHMinPx, rulerBarHMaxPx).roundToDouble();
}

/// Screen-aware default bar length (fraction of page width): keeps the bar at
/// least [rulerMinLenPx] wide on small screens, clamped to
/// [rulerDefaultLenFracMin, rulerDefaultLenFracMax] — the 0.6 cap is exact at
/// the default xF = 0.3 (left end lands on the page edge). Page width is
/// proxied from the viewport minus stage chrome. Pure — testable.
double defaultLenFrac(double viewportW) {
  final pageW = (viewportW - rulerPageWChromePx).clamp(200.0, rulerPageWMaxPx);
  return (rulerMinLenPx / pageW)
      .clamp(rulerDefaultLenFracMin, rulerDefaultLenFracMax)
      .toDouble();
}

/// The bar's TICKED edge (the drawing edge) in page fractions — the ticked top
/// edge of the ruler, like a physical straightedge. CSS rotate turns the
/// element in screen px, so the perpendicular offset (-half bar height,
/// straight up in element space) rotates the same way.
RulerEdge rulerEdgeLine(RulerState ruler, double cssW, double cssH) {
  final barH = ruler.barHPx ?? rulerBarHPx;
  final cx = ruler.xF * cssW;
  final cy = ruler.yF * cssH;
  final cos = math.cos(ruler.angle);
  final sin = math.sin(ruler.angle);
  final half = (ruler.lenFrac * cssW) / 2;
  final off = -barH / 2;
  final ax = cx - cos * half - sin * off;
  final ay = cy - sin * half + cos * off;
  final bx = cx + cos * half - sin * off;
  final by = cy + sin * half + cos * off;
  return RulerEdge(x0: ax / cssW, y0: ay / cssH, x1: bx / cssW, y1: by / cssH);
}

class RulerTick {
  /// x in element px from the bar's left end
  final double x;

  /// tick length in px, hanging down from the top edge
  final double len;

  /// number label on major ticks
  final String? label;

  /// Constant ticks make test fixtures cheap.
  const RulerTick({required this.x, required this.len, this.label});
}

/// Tick layout along the bar, in element-space px: major ticks every 40 px
/// (numbered 0,1,2...), half-unit ticks every 20 px, minor ticks at +/-10 px
/// inside each unit. Pure — testable.
List<RulerTick> rulerTicks(double lenPx, [double barH = rulerBarHPx]) {
  // tick LENGTHS scale with bar thickness; spacing (40/20/10 px) stays fixed —
  // ticks measure real page pixels, like a physical ruler
  final k = barH / rulerBarHPx;
  final majorLen = (13 * k).roundToDouble();
  final halfLen = (8 * k).roundToDouble();
  final minorLen = (5 * k).roundToDouble();
  final ticks = <RulerTick>[];
  final majors = lenPx ~/ 40;
  for (var i = 0; i <= majors; i++) {
    final x = i * 40.0;
    ticks.add(RulerTick(x: x, len: majorLen, label: '$i'));
    if (i < majors) {
      ticks.add(RulerTick(x: x + 20, len: halfLen));
      for (final minor in [10.0, 30.0]) {
        if (x + minor < lenPx) {
          ticks.add(RulerTick(x: x + minor, len: minorLen));
        }
      }
    }
  }
  return ticks;
}

/// A point projected onto the ruler edge.
class ProjectedPoint {
  /// projected x, fraction of page width
  final double x;

  /// projected y, fraction of page height
  final double y;

  /// perpendicular distance to the edge, CSS px
  final double distPx;

  /// Constant projections make test fixtures cheap.
  const ProjectedPoint(
      {required this.x, required this.y, required this.distPx});
}

/// Project a fraction point onto the edge; returns the projection + distance in CSS px.
ProjectedPoint projectOnEdge(
  StrokePointLike pt,
  RulerEdge edge,
  double cssW,
  double cssH,
) {
  final px = pt.x * cssW;
  final py = pt.y * cssH;
  final ax = edge.x0 * cssW;
  final ay = edge.y0 * cssH;
  final bx = edge.x1 * cssW;
  final by = edge.y1 * cssH;
  final dx = bx - ax;
  final dy = by - ay;
  final len2 = dx * dx + dy * dy;
  var t = len2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0.0;
  t = t.clamp(0.0, 1.0);
  final qx = ax + t * dx;
  final qy = ay + t * dy;
  return ProjectedPoint(
    x: qx / cssW,
    y: qy / cssH,
    distPx: math.sqrt((px - qx) * (px - qx) + (py - qy) * (py - qy)),
  );
}

/// The straight segment a ruler-hugging draft collapses to.
class StraightenedStroke {
  /// start x, fraction of page width
  final double x0;

  /// start y, fraction of page height
  final double y0;

  /// end x, fraction of page width
  final double x1;

  /// end y, fraction of page height
  final double y1;

  /// pressure at the start sample
  final double p0;

  /// pressure at the end sample
  final double p1;

  /// Constant strokes make test fixtures cheap.
  const StraightenedStroke({
    required this.x0,
    required this.y0,
    required this.x1,
    required this.y1,
    required this.p0,
    required this.p1,
  });
}

/// Straighten a draft: when EVERY sample hugs the edge (within tolPx in screen
/// px), return the segment between the first and last sample projected onto the
/// edge, with their pressures preserved. Otherwise null — stroke stays freehand.
StraightenedStroke? straightenStroke(
  RulerEdge? edge,
  List<InkSample> points,
  double tolPx,
  double cssW,
  double cssH,
) {
  if (edge == null || points.length < 2) return null;
  final first = points.first;
  final last = points.last;
  final a = projectOnEdge(first, edge, cssW, cssH);
  final b = projectOnEdge(last, edge, cssW, cssH);
  for (final p in points) {
    if (projectOnEdge(p, edge, cssW, cssH).distPx > tolPx) return null;
  }
  return StraightenedStroke(
    x0: a.x,
    y0: a.y,
    x1: b.x,
    y1: b.y,
    p0: first.p,
    p1: last.p,
  );
}
