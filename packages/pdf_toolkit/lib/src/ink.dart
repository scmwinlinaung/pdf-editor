// Ink annotation burn — draws freehand strokes and JPEG images onto the
// pages of an existing PDF, the Dart twin of the TypeScript export's ink
// burn (packages/ink-engine/src/pdf/exportPdf.ts burnStroke/burnImage).
// Pure and sync: bytes in → bytes out, like stampPdf.

import 'dart:convert';
import 'dart:typed_data';

import 'content.dart';
export 'content.dart' show InkPoint, inkStrokeOps;
import 'document.dart';
import 'objects.dart';
import 'operations.dart' show ToolOutput;

/// A freehand ink stroke in page-space points (bottom-left origin, like
/// every other burn coordinate in this package). [widths] are per-segment
/// stroke widths in points (`widths[i]` draws segment i→i+1; a single point
/// becomes a filled dot). [colorHex] is `#rrggbb`. [opacity] < 1 (e.g. 0.4
/// for highlighter) applies an ExtGState to the stroke.
class InkStroke {
  final int pageIndex;
  final List<InkPoint> points;
  final List<double> widths;
  final String colorHex;
  final double opacity;
  InkStroke({
    required this.pageIndex,
    required points,
    required this.colorHex,
    this.opacity = 1,
    required widths,
  })  : points = List<InkPoint>.unmodifiable(points),
        widths = List<double>.unmodifiable(widths.map((w) => w.toDouble()));
}

/// A JPEG image drawn at an exact rect on an existing page (points,
/// bottom-left origin). PNG sources must be converted to JPEG before burn —
/// this package embeds JPEGs losslessly (DCTDecode) without decoding them.
class PageImage {
  final int pageIndex;
  final Uint8List jpegBytes;
  final double x;
  final double y;
  final double width;
  final double height;
  const PageImage({
    required this.pageIndex,
    required this.jpegBytes,
    required this.x,
    required this.y,
    required this.width,
    required this.height,
  });
}

({double r, double g, double b}) _hexToRgb01(String hex) {
  final m = RegExp('^#?([0-9a-fA-F]{6})\$').firstMatch(hex.trim());
  if (m == null) throw ArgumentError('colorHex must be #rrggbb, got: $hex');
  final n = int.parse(m.group(1)!, radix: 16);
  return (
    r: ((n >> 16) & 255) / 255,
    g: ((n >> 8) & 255) / 255,
    b: (n & 255) / 255,
  );
}

/// Burn ink strokes and JPEG images onto the pages of an existing PDF.
/// Each page's whole annotation set is appended as ONE extra content stream
/// ([PdfDocument.stampPageContent]); images ride the page's /XObject
/// resources (`/TkImN`). Returns `<base>-annotated.pdf`.
ToolOutput inkPdf(
  List<int> input, {
  required List<InkStroke> strokes,
  required List<PageImage> images,
  String fileName = 'document.pdf',
}) {
  final doc = PdfDocument.open(input);
  final ops = <int, StringBuffer>{};
  final resources = <int, Map<String, Map<String, PdfValue>>>{};
  void write(int pageIndex, String opsText,
      Map<String, Map<String, PdfValue>> pageResources) {
    ops.putIfAbsent(pageIndex, () => StringBuffer()).write(opsText);
    final slot = resources.putIfAbsent(pageIndex, () => {});
    pageResources.forEach((tree, entries) {
      slot.putIfAbsent(tree, () => {}).addAll(entries);
    });
  }

  // images first (they sit below ink, mirroring the on-screen layer order);
  // identical bytes embed once and share their XObject name
  final nameByBytes = <String, String>{};
  var imageSeq = 0;
  for (final image in images) {
    final key = base64Url.encode(image.jpegBytes);
    final name = nameByBytes.putIfAbsent(key, () => '/TkIm${++imageSeq}');
    final ref = doc.addImage(image.jpegBytes);
    write(
      image.pageIndex,
      imageDrawOps(
        x: image.x,
        y: image.y,
        width: image.width,
        height: image.height,
        imageName: name,
      ),
      {
        '/XObject': {name: ref},
      },
    );
  }
  // translucent strokes share one per-page ExtGState (/TkInkGS, ca 0.4)
  final gsPages = <int, PdfRef?>{};
  for (final stroke in strokes) {
    final needsGs = stroke.opacity < 1;
    PdfRef? gsRef;
    if (needsGs) {
      final created = gsPages.putIfAbsent(
        stroke.pageIndex,
        () => doc.newObject(
          PdfDict({
            '/Type': const PdfName('ExtGState'),
            '/ca': PdfNum(0.4),
            '/CA': PdfNum(0.4),
          }),
        ),
      );
      gsRef = created;
    }
    write(
      stroke.pageIndex,
      inkStrokeOps(
        points: stroke.points,
        widths: stroke.widths,
        color: _hexToRgb01(stroke.colorHex),
        gsName: needsGs ? '/TkInkGS' : null,
      ),
      needsGs
          ? {
              '/ExtGState': {'/TkInkGS': gsRef!},
            }
          : const {},
    );
  }
  for (final entry in ops.entries) {
    doc.stampPageContent(
      entry.key,
      entry.value.toString(),
      resources[entry.key] ?? const {},
    );
  }
  final saved = doc.save();
  final base =
      fileName.replaceFirst(RegExp(r'\.pdf$', caseSensitive: false), '');
  return (name: '$base-annotated.pdf', bytes: saved.bytes);
}
