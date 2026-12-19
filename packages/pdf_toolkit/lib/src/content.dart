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

double _cosDeg(double degrees) {
  if (degrees % 360 == 0) return 1;
  if (degrees % 360 == 180) return -1;
  if (degrees % 360 == 90 || degrees % 360 == 270) return 0;
  return _round(math.cos(_rad(degrees)));
}

double _sinDeg(double degrees) {
  if (degrees % 360 == 0 || degrees % 360 == 180) return 0;
  if (degrees % 360 == 90) return 1;
  if (degrees % 360 == 270) return -1;
  return _round(math.sin(_rad(degrees)));
}

double _rad(double degrees) => degrees * math.pi / 180;

double _round(double v) => (v * 1e9).roundToDouble() / 1e9;
