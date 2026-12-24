/// Content-stream op builders that mirror what @cantoo/pdf-lib's drawText /
/// drawImage emit, so stamps render identically to the website's engines.
library;

import 'dart:math' as math;

import 'writer.dart';

/// Escape a raw string for a PDF literal string operator.
String escapePdfString(String raw) {
  final out = StringBuffer();
  for (final c in raw.codeUnits) {
    switch (c) {
      case 0x28:
        out.write(r'\(');
      case 0x29:
        out.write(r'\)');
      case 0x5C:
        out.write(r'\\');
      case 0x0D:
        out.write(r'\r');
      default:
        out.writeCharCode(c);
    }
  }
  return out.toString();
}

/// `BT … Tj ET` block for a text stamp: rotation about the (x, y) baseline
/// anchor (Tm = [cos, sin, −sin, cos, x, y]), fill color, optional ExtGState
/// fill opacity — the same ops pdf-lib's drawText produces.
String textStampOps({
  required double x,
  required double y,
  required double fontSize,
  required String encodedText,
  required ({double r, double g, double b}) color,
  String fontName = '/TkF1',
  String? gsName,
  double angleDeg = 0,
}) {
  final b = StringBuffer();
  b.write('q\n');
  if (gsName != null) b.write('$gsName gs\n');
  b.write('${pdfNum(color.r)} ${pdfNum(color.g)} ${pdfNum(color.b)} rg\n');
  b.write('BT\n');
  b.write('$fontName ${pdfNum(fontSize)} Tf\n');
  final cos = angleDeg == 0 ? '1' : pdfNum(_cosDeg(angleDeg));
  final sin = angleDeg == 0 ? '0' : pdfNum(_sinDeg(angleDeg));
  final negSin = angleDeg == 0 ? '0' : pdfNum(-_sinDeg(angleDeg));
  b.write('$cos $sin $negSin $cos ${pdfNum(x)} ${pdfNum(y)} Tm\n');
  b.write('(${escapePdfString(encodedText)}) Tj\n');
  b.write('ET\n');
  b.write('Q\n');
  return b.toString();
}

/// `q … cm … Do Q` block for drawing an image XObject scaled into
/// [width]×[height] at (x, y) — what pdf-lib's drawImage emits.
String imageDrawOps({
  required double x,
  required double y,
  required double width,
  required double height,
  String imageName = '/TkIm1',
}) {
  return 'q\n${pdfNum(width)} 0 0 ${pdfNum(height)} ${pdfNum(x)} ${pdfNum(y)} cm\n'
      '$imageName Do\nQ\n';
}

/// `q … cm … re … S|f Q` block for a rectangle rotated about its bottom-left
/// corner (x, y) — the pivot convention pdf-lib's drawRectangle(rotate:) uses.
/// [angleDeg] is CCW-positive, like [textStampOps]' matrix, so a stamp's
/// border rects and text lines share one angle. Exactly one paint operator is
/// emitted: `f` (fill only), `S` (stroke only), or `B` (both).
String rectStampOps({
  required double x,
  required double y,
  required double width,
  required double height,
  ({double r, double g, double b})? stroke,
  double strokeWidth = 0,
  ({double r, double g, double b})? fill,
  String? gsName,
  double angleDeg = 0,
}) {
  if (stroke == null && fill == null) {
    throw ArgumentError('A rectangle needs a stroke, a fill, or both');
  }
  final b = StringBuffer();
  b.write('q\n');
  if (gsName != null) b.write('$gsName gs\n');
  if (fill != null) {
    b.write('${pdfNum(fill.r)} ${pdfNum(fill.g)} ${pdfNum(fill.b)} rg\n');
  }
  if (stroke != null) {
    b.write('${pdfNum(stroke.r)} ${pdfNum(stroke.g)} ${pdfNum(stroke.b)} RG\n');
    b.write('${pdfNum(strokeWidth)} w\n');
  }
  final cos = angleDeg == 0 ? '1' : pdfNum(_cosDeg(angleDeg));
  final sin = angleDeg == 0 ? '0' : pdfNum(_sinDeg(angleDeg));
  final negSin = angleDeg == 0 ? '0' : pdfNum(-_sinDeg(angleDeg));
  b.write('$cos $sin $negSin $cos ${pdfNum(x)} ${pdfNum(y)} cm\n');
  b.write('0 0 ${pdfNum(width)} ${pdfNum(height)} re\n');
  b.write(switch ((fill, stroke)) {
    (null, _) => 'S\n',
    (_, null) => 'f\n',
    (_, _) => 'B\n',
  });
  b.write('Q\n');
  return b.toString();
}

double _cosDeg(double degrees) => cosDeg(degrees);
double _sinDeg(double degrees) => sinDeg(degrees);

/// Cosine of an angle in degrees, with exact values at the multiples of 90 —
/// shared by the text and rect op builders so their rotation matrices agree.
double cosDeg(double degrees) {
  if (degrees % 360 == 0) return 1;
  if (degrees % 360 == 180) return -1;
  if (degrees % 360 == 90 || degrees % 360 == 270) return 0;
  return _round(math.cos(_rad(degrees)));
}

/// Sine of an angle in degrees, with exact values at the multiples of 90.
double sinDeg(double degrees) {
  if (degrees % 360 == 0 || degrees % 360 == 180) return 0;
  if (degrees % 360 == 90) return 1;
  if (degrees % 360 == 270) return -1;
  return _round(math.sin(_rad(degrees)));
}

double _rad(double degrees) => degrees * math.pi / 180;

double _round(double v) => (v * 1e9).roundToDouble() / 1e9;

/// One point of an ink stroke, in page-space points (bottom-left origin).
class InkPoint {
  final double x;
  final double y;
  const InkPoint(this.x, this.y);
}

/// `q … RG … w … 1 J … m/l … S Q` blocks for a freehand ink stroke — the
/// Dart twin of the TypeScript export's burnStroke: one stroked subpath per
/// segment so per-point widths survive (a single path has one width), a
/// filled circle for single-point taps, round caps throughout. Optionally
/// applies an ExtGState fill+stroke opacity (highlighter).
String inkStrokeOps({
  required List<InkPoint> points,
  required List<double> widths,
  required ({double r, double g, double b}) color,
  String? gsName,
}) {
  if (points.isEmpty) {
    throw ArgumentError('An ink stroke needs at least one point');
  }
  if (points.length == 1) {
    // tap → dot: a filled circle (two beziers), nominal width drives size
    final w = widths.isNotEmpty ? widths.first : 2.0;
    final r = w / 2;
    final x = points.first.x;
    final y = points.first.y;
    final k = r * 0.5523; // cubic circle constant
    final b = StringBuffer();
    b.write('q\n');
    if (gsName != null) b.write('$gsName gs\n');
    b.write('${pdfNum(color.r)} ${pdfNum(color.g)} ${pdfNum(color.b)} rg\n');
    b.write('${pdfNum(x - r)} ${pdfNum(y)} m\n');
    b.write(
        '${pdfNum(x - r)} ${pdfNum(y + k)} ${pdfNum(x)} ${pdfNum(y + k)} ${pdfNum(x)} ${pdfNum(y + r)} c\n');
    b.write(
        '${pdfNum(x + k)} ${pdfNum(y + r)} ${pdfNum(x + r)} ${pdfNum(y + k)} ${pdfNum(x + r)} ${pdfNum(y)} c\n');
    b.write(
        '${pdfNum(x + r)} ${pdfNum(y - k)} ${pdfNum(x)} ${pdfNum(y - k)} ${pdfNum(x)} ${pdfNum(y - r)} c\n');
    b.write(
        '${pdfNum(x - k)} ${pdfNum(y - r)} ${pdfNum(x - r)} ${pdfNum(y - k)} ${pdfNum(x - r)} ${pdfNum(y)} c\n');
    b.write('f\n');
    b.write('Q\n');
    return b.toString();
  }
  final b = StringBuffer();
  b.write('q\n');
  if (gsName != null) b.write('$gsName gs\n');
  b.write('1 J\n1 j\n');
  for (var i = 1; i < points.length; i++) {
    final a = points[i - 1];
    final z = points[i];
    final w = widths.length > i - 1 ? widths[i - 1] : widths.last;
    b.write('${pdfNum(color.r)} ${pdfNum(color.g)} ${pdfNum(color.b)} RG\n');
    b.write('${pdfNum(w)} w\n');
    b.write('${pdfNum(a.x)} ${pdfNum(a.y)} m\n');
    b.write('${pdfNum(z.x)} ${pdfNum(z.y)} l\n');
    b.write('S\n');
  }
  b.write('Q\n');
  return b.toString();
}
