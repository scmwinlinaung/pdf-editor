/// Editor-state history — the undo/redo primitive for hosts building an
/// annotation UI on top of this package. The website's PdfEditor keeps the
/// same shape of state (an immutable items list; every insert/move/resize/
/// property edit/remove is one [apply]), so a Flutter host gets the exact
/// editor behavior the site has.
library;

import 'colors.dart';
import 'content.dart';
import 'document.dart';
import 'fonts.dart';
import 'objects.dart';
import 'operations.dart' show ToolOutput;
import 'stamps.dart' show kStampLineHeight, wrapText;

/// Standard-14 PDF font families supported for Edit Text burns & overrides.
enum TextFontFamily { helvetica, times, courier }

/// Edit Text overlay item — mirrors `EditorTextItem` from
/// `@winlinaung/pdf-toolkit`'s `annotate.ts`.
///
/// Position is stored in page fractions (`0..1`, top-left origin) so edits
/// stay layout-independent across screen sizes and zoom levels.
class TextEditItem {
  const TextEditItem({
    required this.id,
    required this.pageIndex,
    required this.xFrac,
    required this.yFrac,
    required this.text,
    required this.fontSizeFrac,
    this.color = '#000000',
    this.fontFamily = TextFontFamily.helvetica,
    this.bold = false,
    this.italic = false,
    this.backgroundColor,
    this.wFrac,
    this.origText,
    this.origFontSizeFrac,
    this.origColor,
    this.origFontFamily,
    this.origBold,
    this.origItalic,
  });

  final String id;
  final int pageIndex;
  final double xFrac;
  final double yFrac;
  final String text;
  final double fontSizeFrac;
  final String color;
  final TextFontFamily fontFamily;
  final bool bold;
  final bool italic;

  /// Optional opaque backdrop rectangle (e.g. `#ffffff`) drawn behind the text
  /// to cover existing glyphs before burning replacement text.
  final String? backgroundColor;

  /// Optional box width as a fraction of page width — text wraps inside.
  final double? wFrac;

  /// Original text of the span being edited. When neither text nor visual
  /// properties changed from the original span, [shouldSkipTextEdit] returns
  /// true so the PDF's untouched original font program remains intact.
  final String? origText;
  final double? origFontSizeFrac;
  final String? origColor;
  final TextFontFamily? origFontFamily;
  final bool? origBold;
  final bool? origItalic;

  TextEditItem copyWith({
    int? pageIndex,
    double? xFrac,
    double? yFrac,
    String? text,
    double? fontSizeFrac,
    String? color,
    TextFontFamily? fontFamily,
    bool? bold,
    bool? italic,
    String? backgroundColor,
    double? wFrac,
    String? origText,
    double? origFontSizeFrac,
    String? origColor,
    TextFontFamily? origFontFamily,
    bool? origBold,
    bool? origItalic,
  }) =>
      TextEditItem(
        id: id,
        pageIndex: pageIndex ?? this.pageIndex,
        xFrac: xFrac ?? this.xFrac,
        yFrac: yFrac ?? this.yFrac,
        text: text ?? this.text,
        fontSizeFrac: fontSizeFrac ?? this.fontSizeFrac,
        color: color ?? this.color,
        fontFamily: fontFamily ?? this.fontFamily,
        bold: bold ?? this.bold,
        italic: italic ?? this.italic,
        backgroundColor: backgroundColor ?? this.backgroundColor,
        wFrac: wFrac ?? this.wFrac,
        origText: origText ?? this.origText,
        origFontSizeFrac: origFontSizeFrac ?? this.origFontSizeFrac,
        origColor: origColor ?? this.origColor,
        origFontFamily: origFontFamily ?? this.origFontFamily,
        origBold: origBold ?? this.origBold,
        origItalic: origItalic ?? this.origItalic,
      );
}

/// Standard-14 `/BaseFont` name for a [TextFontFamily] + weight/slant pair.
String standardFontNameFor(
  TextFontFamily family, {
  bool bold = false,
  bool italic = false,
}) =>
    switch ((family, bold, italic)) {
      (TextFontFamily.helvetica, false, false) => 'Helvetica',
      (TextFontFamily.helvetica, true, false) => 'Helvetica-Bold',
      (TextFontFamily.helvetica, false, true) => 'Helvetica-Oblique',
      (TextFontFamily.helvetica, true, true) => 'Helvetica-BoldOblique',
      (TextFontFamily.times, false, false) => 'Times-Roman',
      (TextFontFamily.times, true, false) => 'Times-Bold',
      (TextFontFamily.times, false, true) => 'Times-Italic',
      (TextFontFamily.times, true, true) => 'Times-BoldItalic',
      (TextFontFamily.courier, false, false) => 'Courier',
      (TextFontFamily.courier, true, false) => 'Courier-Bold',
      (TextFontFamily.courier, false, true) => 'Courier-Oblique',
      (TextFontFamily.courier, true, true) => 'Courier-BoldOblique',
    };

/// Returns true when [item] was opened for inline editing of an existing span
/// (`origText != null`) and neither text nor style changed — skipping the burn
/// preserves the PDF's untouched original embedded font program.
bool shouldSkipTextEdit(TextEditItem item) {
  if (item.origText == null) return false;
  if (item.text != item.origText) return false;
  if (item.origFontSizeFrac != null &&
      (item.fontSizeFrac - item.origFontSizeFrac!).abs() > 1e-4) {
    return false;
  }
  if (item.origColor != null &&
      item.color.toLowerCase() != item.origColor!.toLowerCase()) {
    return false;
  }
  if (item.origFontFamily != null && item.fontFamily != item.origFontFamily) {
    return false;
  }
  if (item.origBold != null && item.bold != item.origBold) return false;
  if (item.origItalic != null && item.italic != item.origItalic) return false;
  return true;
}

/// Burn Edit Text items onto [input], honoring font family/bold/italic
/// overrides, opaque background cover rects, word wrap, and untouched-span
/// skipping → `<base>-edited.pdf`.
ToolOutput burnTextEdits(
  List<int> input,
  List<TextEditItem> items, {
  String fileName = 'document.pdf',
}) {
  final doc = PdfDocument.open(input);
  final fontRefs = <String, PdfRef>{};

  PdfRef fontRefFor(String baseFont) => fontRefs.putIfAbsent(
        baseFont,
        () => doc.newObject(PdfDict({
          '/Type': const PdfName('Font'),
          '/Subtype': const PdfName('Type1'),
          '/BaseFont': PdfName(baseFont),
          '/Encoding': const PdfName('WinAnsiEncoding'),
        })),
      );

  final opsByPage = <int, StringBuffer>{};
  final resByPage = <int, Map<String, Map<String, PdfValue>>>{};

  for (final item in items) {
    if (item.pageIndex < 0 || item.pageIndex >= doc.pageCount) continue;
    if (shouldSkipTextEdit(item)) continue;
    if (item.text.isEmpty && item.backgroundColor == null) continue;

    final box = doc.pageBox(item.pageIndex);
    final pageW = box.width;
    final pageH = box.height;
    final fontSize = item.fontSizeFrac * pageW;
    final x = item.xFrac * pageW;
    final topY = pageH - item.yFrac * pageH;
    final baseFont = standardFontNameFor(
      item.fontFamily,
      bold: item.bold,
      italic: item.italic,
    );
    final fontKey = '/TkE_${baseFont.replaceAll('-', '_')}';

    final ops = opsByPage.putIfAbsent(item.pageIndex, StringBuffer.new);
    final res = resByPage.putIfAbsent(
      item.pageIndex,
      () => {'/Font': <String, PdfValue>{}},
    );
    res['/Font']![fontKey] = fontRefFor(baseFont);

    final lines = item.wFrac != null && item.wFrac! > 0
        ? wrapText(item.text, size: fontSize, maxWidth: item.wFrac! * pageW)
        : item.text.split('\n');
    final lineHeight = fontSize * kStampLineHeight;

    if (item.backgroundColor != null) {
      final bg = hexToRgb01(item.backgroundColor!);
      final maxLineW = lines.fold<double>(
        0,
        (m, l) => m > widthOfTextAtSize(l, fontSize)
            ? m
            : widthOfTextAtSize(l, fontSize),
      );
      final boxW = item.wFrac != null && item.wFrac! > 0
          ? item.wFrac! * pageW
          : (maxLineW + fontSize * 0.3);
      final boxH = lines.length * lineHeight + fontSize * 0.25;
      ops.write(rectStampOps(
        x: x - fontSize * 0.08,
        y: topY - boxH + fontSize * 0.18,
        width: boxW,
        height: boxH,
        fill: bg,
      ));
    }

    if (item.text.isNotEmpty) {
      final fg = hexToRgb01(item.color);
      final baselineOffset = fontSize * 0.85;
      for (var i = 0; i < lines.length; i++) {
        final y = topY - baselineOffset - i * lineHeight;
        ops.write(textStampOps(
          x: x,
          y: y,
          fontSize: fontSize,
          encodedText: encodeWinAnsi(lines[i]),
          color: fg,
          fontName: fontKey,
        ));
      }
    }
  }

  opsByPage.forEach((pageIndex, buf) {
    doc.stampPageContent(
      pageIndex,
      buf.toString(),
      resByPage[pageIndex] ?? const {},
    );
  });

  final base = fileName.toLowerCase().endsWith('.pdf')
      ? fileName.substring(0, fileName.length - 4)
      : fileName;
  return doc.save('$base-edited.pdf');
}

/// Undo/redo over immutable state snapshots. [T] is a whole editor state —
/// for stamps, `List<StampItem>` (copy the list on every edit; the items
/// themselves are immutable [StampItem]s).
///
/// ```dart
/// final history = AnnotationHistory(<StampItem>[]);
/// history.apply([...history.current, newStamp]); // insert
/// history.apply(history.current.map((s) => s.id == id ? s.copyWith(rotDeg: 30) : s).toList());
/// history.undo(); // back one step
/// history.redo();
/// ```
class AnnotationHistory<T> {
  AnnotationHistory(T initial)
      : _current = initial,
        _undo = [],
        _redo = [];

  /// Undo depth cap — the oldest steps fall off (memory bound for long
  /// sessions; the website's editor behaves the same way).
  static const int maxDepth = 100;

  T _current;
  final List<T> _undo;
  final List<T> _redo;

  /// The present state.
  T get current => _current;

  bool get canUndo => _undo.isNotEmpty;
  bool get canRedo => _redo.isNotEmpty;

  /// Commit [next] as the new state. A fresh apply discards the redo stack
  /// (standard editor semantics: after undo + edit you cannot redo).
  void apply(T next) {
    _undo.add(_current);
    if (_undo.length > maxDepth) _undo.removeAt(0);
    _redo.clear();
    _current = next;
  }

  /// Step back. Returns false when there is nothing to undo.
  bool undo() {
    if (_undo.isEmpty) return false;
    _redo.add(_current);
    _current = _undo.removeLast();
    return true;
  }

  /// Step forward. Returns false when there is nothing to redo.
  bool redo() {
    if (_redo.isEmpty) return false;
    _undo.add(_current);
    _current = _redo.removeLast();
    return true;
  }
}
