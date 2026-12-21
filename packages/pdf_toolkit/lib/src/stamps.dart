/// Rubber stamps — the Dart twin of the website's EditorStampItem: bordered
/// uppercase text marks (presets like APPROVED/PAID or custom text) with
/// rotation, opacity, and optional borders/fill. The geometry contract is
/// identical to `@winlinaung/pdf-toolkit`'s `annotate.ts`, so a stamp placed
/// on pdfeditor.asia burns identically here.
library;

import 'colors.dart';
import 'content.dart';
import 'document.dart';
import 'errors.dart';
import 'fonts.dart';
import 'objects.dart';
import 'operations.dart' show ToolOutput;

/// Border style around the stamp box.
enum StampBorder { none, single, double }

/// Rubber stamp — bordered text mark. First item type with rotation +
/// opacity. [rotDeg] is CLOCKWISE-positive (CSS convention; the burn negates
/// it, PDF rotation is CCW-positive). Box height is never stored —
/// [stampLayout] derives it from the wrapped line count, shared by any UI
/// overlay and the burn so they always agree.
class StampItem {
  const StampItem({
    required this.id,
    required this.pageIndex,
    required this.xFrac,
    required this.yFrac,
    required this.wFrac,
    required this.text,
    required this.fontSizeFrac,
    this.color = '#dc2626',
    this.rotDeg = 0,
    this.opacity = 1,
    this.border = StampBorder.none,
    this.bgColor,
  });

  /// Host-side identifier (selection, drag state) — opaque to this package.
  final String id;

  /// 0-based page index.
  final int pageIndex;

  /// Top-left anchor of the UNROTATED box, fraction of page width/height.
  final double xFrac;
  final double yFrac;

  /// Box width as a fraction of page width — text wraps inside.
  final double wFrac;
  final String text;

  /// Font size as a fraction of page width.
  final double fontSizeFrac;

  /// Hex (#rrggbb); used for both the text and the border.
  final String color;

  /// Rotation degrees, clockwise-positive, −45..45 on the website.
  final double rotDeg;

  /// 0..1, applied to text, border, and optional fill.
  final double opacity;
  final StampBorder border;

  /// Optional translucent fill behind the text (hex) — no UI on the website.
  final String? bgColor;

  StampItem copyWith({
    int? pageIndex,
    double? xFrac,
    double? yFrac,
    double? wFrac,
    String? text,
    double? fontSizeFrac,
    String? color,
    double? rotDeg,
    double? opacity,
    StampBorder? border,
    String? bgColor,
  }) =>
      StampItem(
        id: id,
        pageIndex: pageIndex ?? this.pageIndex,
        xFrac: xFrac ?? this.xFrac,
        yFrac: yFrac ?? this.yFrac,
        wFrac: wFrac ?? this.wFrac,
        text: text ?? this.text,
        fontSizeFrac: fontSizeFrac ?? this.fontSizeFrac,
        color: color ?? this.color,
        rotDeg: rotDeg ?? this.rotDeg,
        opacity: opacity ?? this.opacity,
        border: border ?? this.border,
        bgColor: bgColor ?? this.bgColor,
      );
}

/// Stamp geometry constants — shared by [stampLayout] (overlay + burn). All
/// scale with font size so a resized stamp keeps its proportions.
const double kStampPadX = 0.6; // horizontal padding, × fontSize
const double kStampPadY = 0.45; // vertical padding, × fontSize
const double kStampLineHeight = 1.25; // matches the text-item burn lineHeight
const double kStampBorderW = 0.055; // border width, × fontSize (min 0.75pt)
const double kStampDoubleInset = 0.14; // 'double' inner rect inset, × fontSize

/// Wrapped lines + derived box geometry for one stamp. All `*W` values are
/// fractions of PAGE WIDTH (callers multiply by pageW or the display width).
class StampLayout {
  const StampLayout({
    required this.lines,
    required this.innerWW,
    required this.padXW,
    required this.padYW,
    required this.lineHeightW,
    required this.textWW,
    required this.boxHW,
    required this.boxHFracH,
  });

  final List<String> lines;
  final double innerWW;
  final double padXW;
  final double padYW;
  final double lineHeightW;

  /// Widest wrapped line — UIs use it to prefit the box width.
  final double textWW;

  /// Box height as a fraction of PAGE WIDTH.
  final double boxHW;

  /// Box height as a fraction of PAGE HEIGHT — the UI % height and the burn
  /// pt height (boxHW × pageW == boxHFracH × pageH).
  final double boxHFracH;
}

/// Greedy word-wrap to fit [maxWidth] pt (Helvetica-Bold, the stamp font).
/// Mirrors the website's `wrapText` so lines break at the same words.
List<String> wrapText(
  String text, {
  required double size,
  required double maxWidth,
}) {
  final out = <String>[];
  for (final raw in text.split('\n')) {
    var line = '';
    for (final word in raw.split(' ')) {
      final test = line.isEmpty ? word : '$line $word';
      if (boldWidthOfTextAtSize(test, size) <= maxWidth || line.isEmpty) {
        line = test;
      } else {
        out.add(line);
        line = word;
      }
    }
    out.add(line);
  }
  return out;
}

/// Pure stamp geometry: wrap [item.text] inside the box, derive padding and
/// box height. Shared by the burn ([stampPdf]) and any host UI overlay so
/// they always agree. Widths are linear in size, so measuring at
/// fs×1000 and dividing by 1000 keeps the wrap scale-free.
StampLayout stampLayout(StampItem item, {required double pageAspect}) {
  final fs = item.fontSizeFrac;
  const k = 1000;
  final padXW = kStampPadX * fs;
  final innerWW = item.wFrac - 2 * padXW < 0.05 ? 0.05 : item.wFrac - 2 * padXW;
  final lines = wrapText(item.text, size: fs * k, maxWidth: innerWW * k);
  final lineHeightW = kStampLineHeight * fs;
  final padYW = kStampPadY * fs;
  var textWW = 0.0;
  for (final l in lines) {
    final w = boldWidthOfTextAtSize(l, fs * k) / k;
    if (w > textWW) textWW = w;
  }
  final boxHW = lines.length * lineHeightW + 2 * padYW;
  return StampLayout(
    lines: lines,
    innerWW: innerWW,
    padXW: padXW,
    padYW: padYW,
    lineHeightW: lineHeightW,
    textWW: textWW,
    boxHW: boxHW,
    boxHFracH: boxHW * pageAspect,
  );
}

/// Content-stream ops for one stamp burned onto one page — border rects and
/// text lines all anchored at the SAME pivot (the box's bottom-left corner)
/// with manually rotated text offsets, so border and text can not shear
/// apart at any rotation. [fontName] must be a Helvetica-Bold resource; pass
/// [gsName] when the ExtGState carries the stamp opacity.
String stampBurnOps({
  required StampItem item,
  required double pageW,
  required double pageH,
  String fontName = '/TkB1',
  String? gsName,
}) {
  final layout = stampLayout(item, pageAspect: pageW / pageH);
  final fsPt = item.fontSizeFrac * pageW;
  final boxWpt = item.wFrac * pageW;
  final boxHpt = layout.boxHW * pageW;
  // rotDeg is CW-positive; PDF rotation is CCW-positive, so negate.
  final deg = -item.rotDeg;
  final cos = cosDeg(deg);
  final sin = sinDeg(deg);
  // Shared pivot — deliberately not clamped (clamping the rect alone would
  // tear it from the text; the website's DOM shows the same overflow).
  final ax = item.xFrac * pageW;
  final ay = pageH - item.yFrac * pageH - boxHpt;
  final c = hexToRgb01(item.color);
  final bw = fsPt * kStampBorderW < 0.75 ? 0.75 : fsPt * kStampBorderW;

  final out = StringBuffer();
  if (item.bgColor != null) {
    final bg = hexToRgb01(item.bgColor!);
    out.write(rectStampOps(
      x: ax,
      y: ay,
      width: boxWpt,
      height: boxHpt,
      fill: bg,
      gsName: gsName,
      angleDeg: deg,
    ));
  }
  // 'none' burns no border — the website's DOM overlay renders no CSS border
  // for 'none' either (WYSIWYG; the TS burn used to emit this unconditionally).
  if (item.border != StampBorder.none) {
    out.write(rectStampOps(
      x: ax,
      y: ay,
      width: boxWpt,
      height: boxHpt,
      stroke: c,
      strokeWidth: bw,
      gsName: gsName,
      angleDeg: deg,
    ));
  }
  if (item.border == StampBorder.double) {
    final inset = fsPt * kStampDoubleInset;
    final bw2 = bw * 0.6 < 0.5 ? 0.5 : bw * 0.6;
    out.write(rectStampOps(
      x: ax + inset,
      y: ay + inset,
      width: boxWpt - 2 * inset < 1 ? 1 : boxWpt - 2 * inset,
      height: boxHpt - 2 * inset < 1 ? 1 : boxHpt - 2 * inset,
      stroke: c,
      strokeWidth: bw2,
      gsName: gsName,
      angleDeg: deg,
    ));
  }
  final innerWpt = layout.innerWW * pageW;
  final padXpt = layout.padXW * pageW;
  final padYpt = layout.padYW * pageW;
  final lineHeightPt = layout.lineHeightW * pageW;
  for (var i = 0; i < layout.lines.length; i++) {
    final line = layout.lines[i];
    final lineW = boldWidthOfTextAtSize(line, fsPt);
    final dx = padXpt + (innerWpt - lineW) / 2; // local offset, unrotated frame
    final dy = boxHpt - padYpt - fsPt - i * lineHeightPt; // baseline height
    out.write(textStampOps(
      x: ax + dx * cos - dy * sin, // rotate the offset manually so the text
      y: ay + dx * sin + dy * cos, // shares the border's pivot
      fontSize: fsPt,
      encodedText: encodeWinAnsi(line),
      color: c,
      fontName: fontName,
      gsName: gsName,
      angleDeg: deg,
    ));
  }
  return out.toString();
}

/// Burn [items] onto the document → `base-stamped.pdf`.
///
/// Text renders in Helvetica-Bold (standard-14, zero embed), so every item's
/// text must be WinAnsi-encodable — [UnsupportedFeatureException] otherwise
/// (the website falls back to an embedded NotoSans-Bold; that needs font
/// embedding, which the Dart writer does not do yet). [pageIndex] is 0-based;
/// out-of-range indices throw [ArgumentError].
ToolOutput stampPdf(
  List<int> input,
  List<StampItem> items, {
  String fileName = 'document.pdf',
}) {
  if (items.isEmpty) throw ArgumentError('Add at least one stamp');
  for (final item in items) {
    if (!isWinAnsi(item.text)) {
      throw const UnsupportedFeatureException(
          'Only WinAnsi (CP1252) stamp text is supported in v1 — accented Latin, symbols and CJK are not yet supported.');
    }
  }
  final doc = PdfDocument.open(input);
  for (final item in items) {
    if (item.pageIndex < 0 || item.pageIndex >= doc.pageCount) {
      throw ArgumentError('pageIndex ${item.pageIndex} is out of range '
          '(document has ${doc.pageCount} pages)');
    }
  }

  const fontName = '/TkB1';
  const gsName = '/TkGS2';
  final fontRef = doc.newObject(PdfDict({
    '/Type': const PdfName('Font'),
    '/Subtype': const PdfName('Type1'),
    '/BaseFont': const PdfName('Helvetica-Bold'),
    '/Encoding': const PdfName('WinAnsiEncoding'),
  }));

  for (final item in items) {
    final box = doc.pageBox(item.pageIndex);
    final opacity =
        item.opacity < 0 ? 0.0 : (item.opacity > 1 ? 1.0 : item.opacity);
    final hasGs = opacity < 1;
    doc.stampPageContent(
      item.pageIndex,
      stampBurnOps(
        item: item,
        pageW: box.width,
        pageH: box.height,
        fontName: fontName,
        gsName: hasGs ? gsName : null,
      ),
      hasGs
          ? {
              '/Font': {
                fontName: fontRef,
              },
              '/ExtGState': {
                gsName: PdfDict({
                  '/Type': const PdfName('ExtGState'),
                  '/ca': PdfNum(opacity),
                  '/CA': PdfNum(opacity),
                }),
              },
            }
          : {
              '/Font': {
                fontName: fontRef,
              },
            },
    );
  }
  return doc.save('${_baseName(fileName)}-stamped.pdf');
}

String _baseName(String fileName) => fileName.toLowerCase().endsWith('.pdf')
    ? fileName.substring(0, fileName.length - 4)
    : fileName;
