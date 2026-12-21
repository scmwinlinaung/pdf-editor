/// Helvetica metrics + WinAnsi (CP1252) encoding, ported from the website's
/// `core/fonts.ts` so widths and vertical metrics match pdfeditor.asia's
/// engines byte-for-byte (same @cantoo/pdf-lib AFM data).
library;

import 'font_widths.g.dart';

/// CP1252 code for a unicode code point, or -1 when unencodable. Identity for
/// ASCII + Latin-1, the 27 CP1252 specials otherwise.
int winAnsiCode(int cp) {
  if ((cp >= 0x20 && cp <= 0x7e) || (cp >= 0xa0 && cp <= 0xff)) return cp;
  return kWinAnsiSpecials[cp] ?? -1;
}

/// Can every character of [text] be encoded in WinAnsi? (Newlines and tabs
/// count as encodable — line handling strips them, as on the website.)
bool isWinAnsi(String text) {
  for (final ch in text.runes) {
    if (winAnsiCode(ch) != -1) continue;
    if (ch == 0x0A || ch == 0x0D || ch == 0x09) continue;
    return false;
  }
  return true;
}

/// Encode [text] to WinAnsi bytes as a latin-1 string (each unit ≤ 255).
/// Unencodable characters become '?' — callers are expected to have checked
/// [isWinAnsi] first (matching pdf-lib's silent-'?' behavior).
String encodeWinAnsi(String text) {
  final out = StringBuffer();
  for (final ch in text.runes) {
    if (ch == 0x0A || ch == 0x0D || ch == 0x09) {
      continue; // line handling strips these
    }
    final code = winAnsiCode(ch);
    out.writeCharCode(code != -1 ? code : 0x3F); // '?'
  }
  return out.toString();
}

/// Helvetica advance width of the WinAnsi-encoded [text] at [size] (points).
/// Mirrors pdf-lib's `widthOfTextAtSize` for standard fonts, including the
/// AFM kerning it adds for every adjacent glyph pair.
double widthOfTextAtSize(String text, double size) =>
    _widthOf(text, size, kHelveticaWidths, kHelveticaKerning);

/// Helvetica-Bold advance width of the WinAnsi-encoded [text] at [size]
/// (points) — the stamp font, matching the website's Helvetica-Bold path.
double boldWidthOfTextAtSize(String text, double size) =>
    _widthOf(text, size, kHelveticaBoldWidths, kHelveticaBoldKerning);

double _widthOf(
  String text,
  double size,
  List<int> widths,
  Map<int, int> kerning,
) {
  final codes = encodeWinAnsi(text).codeUnits;
  var total = 0;
  for (var i = 0; i < codes.length; i++) {
    final left = codes[i];
    final right = i + 1 < codes.length ? codes[i + 1] : null;
    total += left < widths.length ? widths[left] : 0;
    if (right != null) {
      total += kerning[(left << 8) | right] ?? 0;
    }
  }
  return total / 1000 * size;
}

/// pdf-lib's `heightAtSize` for Helvetica:
/// (max(ascender, bbox.yMax) − min(descender, bbox.yMin)) / 1000 × size.
double heightAtSize(double size) {
  final yBottom = kHelveticaDescender < kHelveticaBBoxYMin
      ? kHelveticaDescender
      : kHelveticaBBoxYMin;
  final yTop = kHelveticaAscender > kHelveticaBBoxYMax
      ? kHelveticaAscender
      : kHelveticaBBoxYMax;
  return (yTop - yBottom) / 1000 * size;
}

/// `heightAtSize` for Helvetica-Bold.
double boldHeightAtSize(double size) {
  final yBottom = kHelveticaBoldDescender < kHelveticaBoldBBoxYMin
      ? kHelveticaBoldDescender
      : kHelveticaBoldBBoxYMin;
  final yTop = kHelveticaBoldAscender > kHelveticaBoldBBoxYMax
      ? kHelveticaBoldAscender
      : kHelveticaBoldBBoxYMax;
  return (yTop - yBottom) / 1000 * size;
}
