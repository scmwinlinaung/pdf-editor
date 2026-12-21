// Canvas painting for the notes ink engine (dart:ui port of the web
// renderer). Committed layers are rendered here; the live stroke is painted
// by the live painter using the same helpers, so everything draws
// identically. All geometry is page fractions → backing px via
// CanvasTransform.

import 'dart:ui' as ui;

import 'package:flutter/painting.dart' show TextPainter, TextSpan, TextStyle;

import '../model.dart';
import '../types.dart';

/// Opacity of highlighter ink (web parity: 0.4).
const double highlighterAlpha = 0.4;

/// A fraction-space point (dart:ui-free — painters convert to Offset).
class InkPt {
  final double x;
  final double y;

  const InkPt(this.x, this.y);
}

/// Parse a CSS-ish hex color ('#1f2937', '1f2937', '#FF1f2937') to a
/// [ui.Color]. Falls back to opaque near-black on garbage, mirroring the
/// web renderer's tolerance of legacy colors.
ui.Color colorFromHex(String hex) {
  var h = hex.replaceFirst('#', '').trim();
  if (h.length == 6) h = 'FF$h';
  final v = int.tryParse(h, radix: 16);
  return v != null ? ui.Color(v) : const ui.Color(0xFF1F2937);
}

/// fraction of page width → backing px (x axis)
double fx(double x, CanvasTransform t) => x * t.cssW * t.dpr;

/// fraction of page height → backing px (y axis)
double fy(double y, CanvasTransform t) => y * t.cssH * t.dpr;

/// Width in backing px from a fraction of page width (min 1 device px).
double widthPx(double widthFrac, CanvasTransform t) =>
    (widthFrac * t.cssW * t.dpr).clamp(1.0, double.infinity);

ui.Paint _inkPaint(String color, InkToolKind kind) => ui.Paint()
  ..color = colorFromHex(color).withAlpha(
      ((kind == InkToolKind.highlighter ? highlighterAlpha : 1) * 255).round())
  ..strokeCap = ui.StrokeCap.round
  ..strokeJoin = ui.StrokeJoin.round
  ..style = ui.PaintingStyle.stroke;

/// One live segment: smooth quadratic through control point `c`.
void drawQuadSegment(
  ui.Canvas canvas,
  InkPt p0,
  InkPt c,
  InkPt p1,
  double widthBackingPx,
  InkStyle style,
  CanvasTransform t,
) {
  final paint = _inkPaint(style.color, style.kind)
    ..strokeWidth = widthBackingPx;
  final path = ui.Path()
    ..moveTo(fx(p0.x, t), fy(p0.y, t))
    ..quadraticBezierTo(fx(c.x, t), fy(c.y, t), fx(p1.x, t), fy(p1.y, t));
  canvas.drawPath(path, paint);
}

/// A dot (first touch), painted as a filled circle of the stroke width.
void drawDot(
  ui.Canvas canvas,
  InkPt p,
  double widthBackingPx,
  InkStyle style,
  CanvasTransform t,
) {
  final paint = _inkPaint(style.color, style.kind)
    ..style = ui.PaintingStyle.fill;
  canvas.drawCircle(
      ui.Offset(fx(p.x, t), fy(p.y, t)), widthBackingPx / 2, paint);
}

/// Render a fully committed stroke (with per-point widths when present).
/// Quadratic midpoint segments with round caps/joins — exact parity with
/// both the web renderer and the live stroke, including the highlighter
/// joint double-blend.
void renderStroke(ui.Canvas canvas, NoteStroke stroke, CanvasTransform t) {
  final pts = stroke.points;
  if (pts.isEmpty) return;
  final paint = _inkPaint(stroke.color, stroke.kind);
  final base = widthPx(stroke.widthFrac, t);
  if (pts.length == 1) {
    final w = (stroke.widths != null && stroke.widths!.isNotEmpty)
        ? widthPx(stroke.widths![0], t)
        : base;
    canvas.drawCircle(
      ui.Offset(fx(pts[0].x, t), fy(pts[0].y, t)),
      w / 2,
      paint..style = ui.PaintingStyle.fill,
    );
    return;
  }
  paint.style = ui.PaintingStyle.stroke;
  // Quadratic midpoint chain — the same geometry the live stroke painted
  // (engine _applyMove), so pen-up swaps snapshots without changing the
  // curve. Straight chords here made committed ink read rougher/faded next
  // to wet ink.
  var anchorX = fx(pts[0].x, t);
  var anchorY = fy(pts[0].y, t);
  for (var i = 1; i < pts.length; i++) {
    // widths[] are fractions of page width — convert to backing px
    paint.strokeWidth = (stroke.widths != null && i < stroke.widths!.length)
        ? widthPx(stroke.widths![i], t)
        : base;
    final endX = fx((pts[i - 1].x + pts[i].x) / 2, t);
    final endY = fy((pts[i - 1].y + pts[i].y) / 2, t);
    final path = ui.Path()
      ..moveTo(anchorX, anchorY)
      ..quadraticBezierTo(fx(pts[i - 1].x, t), fy(pts[i - 1].y, t), endX, endY);
    canvas.drawPath(path, paint);
    anchorX = endX;
    anchorY = endY;
  }
  // tail: last midpoint -> raw last point (where the pen actually lifted)
  paint.strokeWidth =
      (stroke.widths != null && pts.length - 1 < stroke.widths!.length)
          ? widthPx(stroke.widths![pts.length - 1], t)
          : base;
  canvas.drawLine(
    ui.Offset(anchorX, anchorY),
    ui.Offset(fx(pts[pts.length - 1].x, t), fy(pts[pts.length - 1].y, t)),
    paint,
  );
}

/// Render a committed shape (seam for the shapes tool — the model and
/// geometry already exist in the pure core).
void renderShape(ui.Canvas canvas, NoteShapeItem shape, CanvasTransform t) {
  final outline = ui.Paint()
    ..color = colorFromHex(shape.color)
    ..strokeWidth = widthPx(shape.widthFrac, t)
    ..strokeCap = ui.StrokeCap.round
    ..strokeJoin = ui.StrokeJoin.round
    ..style = ui.PaintingStyle.stroke;
  final x0 = fx(shape.x0, t);
  final y0 = fy(shape.y0, t);
  final x1 = fx(shape.x1, t);
  final y1 = fy(shape.y1, t);
  if (shape.kind == ShapeKind.line) {
    canvas.drawLine(ui.Offset(x0, y0), ui.Offset(x1, y1), outline);
    return;
  }
  final left = x0 < x1 ? x0 : x1;
  final top = y0 < y1 ? y0 : y1;
  final w = (x1 - x0).abs();
  final h = (y1 - y0).abs();
  if (shape.kind == ShapeKind.rect) {
    final rect = ui.Rect.fromLTWH(left, top, w, h);
    if (shape.fill != null) {
      canvas.drawRect(rect, ui.Paint()..color = colorFromHex(shape.fill!));
    }
    canvas.drawRect(rect, outline);
    return;
  }
  final rect = ui.Rect.fromLTWH(left, top, w, h);
  if (shape.fill != null) {
    canvas.drawOval(rect, ui.Paint()..color = colorFromHex(shape.fill!));
  }
  canvas.drawOval(rect, outline);
}

/// Draw a placed image. Height in backing px is width × stored aspect, so a
/// photo never distorts, even mid-load.
void renderImage(
    ui.Canvas canvas, NoteImageItem item, ui.Image bitmap, CanvasTransform t) {
  final w = fx(item.wFrac, t);
  canvas.drawImageRect(
    bitmap,
    ui.Rect.fromLTWH(0, 0, bitmap.width.toDouble(), bitmap.height.toDouble()),
    ui.Rect.fromLTWH(fx(item.x, t), fy(item.y, t), w, w * item.aspect),
    ui.Paint(),
  );
}

/// Re-render committed pen strokes + shapes onto the ink layer.
void renderCommittedInk(ui.Canvas canvas, List<NoteStroke> strokes,
    List<NoteShapeItem> shapes, CanvasTransform t) {
  for (final stroke in strokes) {
    if (stroke.kind == InkToolKind.pen) renderStroke(canvas, stroke, t);
  }
  for (final shape in shapes) {
    renderShape(canvas, shape, t);
  }
}

/// Re-render committed highlighter strokes onto the highlight layer.
void renderCommittedHighlight(
    ui.Canvas canvas, List<NoteStroke> strokes, CanvasTransform t) {
  for (final stroke in strokes) {
    if (stroke.kind == InkToolKind.highlighter) renderStroke(canvas, stroke, t);
  }
}

/// Ruled writing lines for plain pages — ~9 mm on A4 (0.043 of page width),
/// hairline slate. Callers skip this for underlay (imported PDF) pages.
void drawRuledLines(ui.Canvas canvas, double cssW, double cssH, double dpr) {
  final spacing = cssW * 0.043 * dpr;
  final paint = ui.Paint()
    ..color = const ui.Color(0xFFDDE3EC)
    ..strokeWidth = dpr < 1 ? 1 : dpr
    ..style = ui.PaintingStyle.stroke;
  var y = spacing;
  while (y < cssH * dpr) {
    canvas.drawLine(
      ui.Offset(0, y.roundToDouble() + 0.5),
      ui.Offset(cssW * dpr, y.roundToDouble() + 0.5),
      paint,
    );
    y += spacing;
  }
}

/// Draw committed text boxes (thumbnail parity with the web pageRaster).
/// The text tool's editing overlay lands later; this only paints stored
/// [NoteTextItem]s.
void drawTexts(ui.Canvas canvas, List<NoteTextItem> texts, CanvasTransform t) {
  for (final item in texts) {
    final fontSizePx = (item.fontSizeFrac * t.cssW).clamp(6.0, double.infinity);
    final painter = TextPainter(
      text: TextSpan(
        text: item.text,
        style: TextStyle(
          color: colorFromHex(item.color),
          fontSize: fontSizePx,
          fontFamily: 'sans-serif',
        ),
      ),
      textDirection: ui.TextDirection.ltr,
    )..layout(
        maxWidth: item.wFrac != null ? fx(item.wFrac!, t) : double.infinity);
    painter.paint(canvas, ui.Offset(fx(item.x, t), fy(item.y, t)));
  }
}

/// Record a note page (white paper + strokes + shapes + texts) into a
/// [ui.Picture] for thumbnails — the page rail / notebook covers. Callers
/// convert with `picture.toImage` outside build.
ui.Picture recordPageThumb(NotePage page, {double widthPx = 160}) {
  const dpr = 1.0; // thumbnails — 1:1 backing is enough
  final cssW = widthPx;
  final cssH = widthPx * page.aspect;
  final t = CanvasTransform(cssW: cssW, cssH: cssH, dpr: dpr);
  final recorder = ui.PictureRecorder();
  final canvas = ui.Canvas(recorder);
  canvas.drawRect(
    ui.Rect.fromLTWH(0, 0, cssW * dpr, cssH * dpr),
    ui.Paint()..color = const ui.Color(0xFFFFFFFF),
  );
  for (final s in page.strokes) {
    renderStroke(canvas, s, t);
  }
  for (final shape in page.shapes) {
    renderShape(canvas, shape, t);
  }
  drawTexts(canvas, page.texts, t);
  return recorder.endRecording();
}
