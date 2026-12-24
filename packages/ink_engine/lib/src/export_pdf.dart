// Notebook → PDF export — the Dart twin of the npm package's
// exportPdf.ts. Ink strokes and placed images are burned onto the pages'
// PDF underlays (via pdf_toolkit's ink burn + organize); pages without a
// PDF underlay come out as blank ruled pages. Pure Dart: bytes-in →
// bytes-out.

import 'dart:typed_data';

import 'package:image/image.dart' as img;
import 'package:pdf_toolkit/pdf_toolkit.dart' as pdf;

import 'model.dart';

const _blankPageWidthPt = 595.28;
const _ruledColorHex = '#dde3ec';
const _ruledWidthPt = 0.5;
const _highlighterOpacity = 0.4;

/// Byte loaders the host supplies: underlay PDF bytes by asset id, placed
/// image bytes by asset id (both return null on miss — that page then
/// exports as blank, mirroring the npm export's behavior).
typedef ByteLoader = Future<Uint8List?> Function(String assetId);

/// Flatten [pages] (ink + images) onto their PDF underlays and return the
/// annotated PDF bytes. Pages are exported in [pages] order; each underlay
/// page burns in one pass and keeps only its own source page. PNG images
/// are flattened onto white and re-encoded as JPEG (the burn embeds JPEGs
/// losslessly).
Future<Uint8List> exportNotebookToPdf({
  required List<NotePage> pages,
  double? paperAspect,
  bool ruled = true,
  ByteLoader? loadUnderlayBytes,
  ByteLoader? loadImageBytes,
}) async {
  final outputs = <Uint8List>[];
  for (final page in pages) {
    final underlay = page.underlay;
    final underlayBytes = underlay == null || loadUnderlayBytes == null
        ? null
        : await loadUnderlayBytes(underlay.assetId);
    if (underlay == null || underlayBytes == null) {
      outputs.add(_blankPage(
        page.aspect > 0
            ? page.aspect
            : (paperAspect ?? paperAspects[PaperKind.a4]!),
        drawRuled: ruled,
      ));
      continue;
    }
    outputs.add(await _burnPage(
      underlayBytes: underlayBytes,
      page: page,
      underlayIndex: underlay.pageIndex,
      loadImageBytes: loadImageBytes,
    ));
  }
  if (outputs.length == 1) return outputs.first;
  final merged = pdf.mergePdfs(outputs.toList());
  return merged.bytes;
}

/// Burn one note page: strokes + images stamp onto [underlayIndex] of the
/// source PDF, then only that page is kept ([organizePdf]).
Future<Uint8List> _burnPage({
  required Uint8List underlayBytes,
  required NotePage page,
  required int underlayIndex,
  ByteLoader? loadImageBytes,
}) async {
  final probe = pdf.PdfDocument.open(underlayBytes);
  final index = underlayIndex.clamp(0, probe.pageCount - 1);
  final box = probe.pageBox(index);
  final pageW = box.width;
  final pageH = box.height;

  final strokes = <pdf.InkStroke>[];
  final images = <pdf.PageImage>[];
  final jpegCache = <String, Uint8List>{};

  // images sit below ink, mirroring the on-screen layer order
  for (final item in page.images) {
    Uint8List? jpeg;
    if (loadImageBytes != null) {
      final loaded = await loadImageBytes(item.assetId);
      if (loaded != null) {
        jpeg = jpegCache.putIfAbsent(item.assetId, () => _asJpeg(loaded));
      }
    }
    if (jpeg == null) continue;
    final w = item.wFrac * pageW;
    final h = w * item.aspect;
    images.add(pdf.PageImage(
      pageIndex: index,
      jpegBytes: jpeg,
      x: item.x * pageW,
      y: pageH - item.y * pageH - h, // Y-flip: fractions are top-left
      width: w,
      height: h,
    ));
  }
  for (var i = 0; i < page.strokes.length; i++) {
    final stroke = page.strokes[i];
    final points = [
      for (final p in stroke.points)
        pdf.InkPoint(p.x * pageW, pageH - p.y * pageH),
    ];
    final widths = [
      for (var j = 0; j < stroke.points.length; j++)
        (j < (stroke.widths?.length ?? 0)
                ? stroke.widths![j]
                : stroke.widthFrac) *
            pageW,
    ];
    strokes.add(pdf.InkStroke(
      pageIndex: index,
      points: points,
      widths: widths,
      colorHex: stroke.color,
      opacity: stroke.kind == InkKind.highlighter ? _highlighterOpacity : 1,
    ));
  }

  final burned = pdf.inkPdf(
    underlayBytes,
    strokes: strokes,
    images: images,
    fileName: 'underlay.pdf',
  );
  // keep ONLY the annotated source page — the underlay PDF may have more
  final extracted = pdf.organizePdf(burned.bytes, [
    (srcIndex: index, rotate: 0),
  ]);
  return extracted.bytes;
}

Uint8List _blankPage(double aspect, {required bool drawRuled}) {
  final w = _blankPageWidthPt;
  final h = w * (aspect > 0 ? aspect : paperAspects[PaperKind.a4]!);
  final doc = pdf.PdfDocument();
  final ops = StringBuffer();
  if (drawRuled) {
    final spacing = w * 0.043;
    for (var y = h - spacing; y > 0; y -= spacing) {
      ops.write(pdf.inkStrokeOps(
        points: [pdf.InkPoint(0, y), pdf.InkPoint(w, y)],
        widths: const [_ruledWidthPt],
        color: _hexToRgb01(_ruledColorHex),
      ));
    }
  }
  final contentRef = doc.addContentStream(ops.toString());
  doc.addPage(width: w, height: h, content: contentRef);
  return doc.save().bytes;
}

/// Decode any image format and re-encode as flattened JPEG (the burn's
/// only supported bitmap). Alpha composites onto white.
Uint8List _asJpeg(Uint8List bytes) {
  if (bytes.length >= 3 &&
      bytes[0] == 0xff &&
      bytes[1] == 0xd8 &&
      bytes[2] == 0xff) {
    return bytes; // already JPEG — DCTDecode passes it through untouched
  }
  final decoded = img.decodeImage(bytes);
  if (decoded == null) {
    throw ArgumentError('Placed image could not be decoded for PDF export');
  }
  final flattened = img.compositeImage(
    img.Image(width: decoded.width, height: decoded.height, numChannels: 3),
    decoded,
  );
  return Uint8List.fromList(img.encodeJpg(flattened, quality: 90));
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
