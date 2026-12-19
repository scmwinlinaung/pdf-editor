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

/// User-resizable ruler thresholds (screen-derived — a straightedge that is
/// too thin to grab or too thick for the viewport is unusable):
const double rulerUserBarMinPx = 32;
const double rulerUserBarMaxPx = 96;

/// absolute max is additionally capped at this fraction of min(vw, vh)
const double rulerUserBarMaxScale = 0.15;

/// shortest usable straightedge (~3 major ticks) as CSS px
const double rulerUserMinLenPx = 140;
const double rulerMaxLenFrac = 1;

/// A pointer position as page fractions — the drag handlers' unit.
class FracPoint {
  /// x, fraction of page width
  final double xF;

  /// y, fraction of page height
  final double yF;

  /// Constant points make test fixtures cheap.
  const FracPoint({required this.xF, required this.yF});
}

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

/// Clamp a user-set thickness to the screen-derived range: [32px,
/// min(96, round(0.15 × min(vw, vh)))]. On a 390px phone the max lands ≈59px;
/// on desktop it reaches the 96px cap. Pure — testable.
double rulerBarHClamp(double barHPx, double vw, double vh) {
  const min = rulerUserBarMinPx;
  final screenMax = (rulerUserBarMaxScale * math.min(vw, vh)).roundToDouble();
  final max = math.max(min, math.min(rulerUserBarMaxPx, screenMax));
  return barHPx.clamp(min, max).roundToDouble();
}

/// Minimum bar length as a fraction of the page: [rulerUserMinLenPx] of CSS
/// px, capped at [rulerMaxLenFrac]. [cssW] is the page's CSS width (0 → full
/// range so an unmeasured stage never NaNs). Pure — testable.
double rulerMinLenFrac(double cssW) {
  if (!(cssW > 0)) return rulerMaxLenFrac;
  return (rulerUserMinLenPx / cssW).clamp(0.0, rulerMaxLenFrac).toDouble();
}

/// New bar length when dragging an end handle: twice the pointer's signed
/// distance from the bar CENTER along the bar axis (center stays fixed), in
/// page-width fractions, clamped to [rulerMinLenFrac, rulerMaxLenFrac].
/// Pure — testable.
double resizeLenFrac(
    RulerState ruler, FracPoint pointer, double cssW, double cssH) {
  final dx = pointer.xF * cssW - ruler.xF * cssW;
  final dy = pointer.yF * cssH - ruler.yF * cssH;
  final half = dx * math.cos(ruler.angle) + dy * math.sin(ruler.angle);
  final frac = (half.abs() * 2) / cssW;
  return frac.clamp(rulerMinLenFrac(cssW), rulerMaxLenFrac).toDouble();
}

/// New bar thickness when dragging the top-center grip: twice the pointer's
/// perpendicular distance from the bar's center LINE, clamped through
/// [rulerBarHClamp] against the viewport. Pure — testable.
double resizeBarHPx(RulerState ruler, FracPoint pointer, double cssW,
    double cssH, double vw, double vh) {
  final dx = pointer.xF * cssW - ruler.xF * cssW;
  final dy = pointer.yF * cssH - ruler.yF * cssH;
  final perp = (-math.sin(ruler.angle) * dx + math.cos(ruler.angle) * dy).abs();
  return rulerBarHClamp(perp * 2, vw, vh);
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
