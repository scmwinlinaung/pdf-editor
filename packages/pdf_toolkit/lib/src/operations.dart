/// The document operations, ported 1:1 from the website's TS engines:
/// merge, split, organize (reorder + rotate), JPEG-to-PDF, page numbers, and
/// text watermarks. Output names mirror the engines' OutputFile names.
library;

import 'dart:math' as math;
import 'dart:typed_data';

import 'colors.dart';
import 'content.dart';
import 'document.dart';
import 'errors.dart';
import 'fonts.dart';
import 'image.dart';
import 'objects.dart';
import 'page_ranges.dart';

/// Result of an operation: a file name + bytes (mirrors the TS `OutputFile`).
typedef ToolOutput = ({String name, Uint8List bytes});

/// Result of an operation producing multiple files.
typedef ToolOutputs = List<ToolOutput>;

const _kTkFont = '/TkF1';
const _kTkGs = '/TkGS1';
const _kTkImage = '/TkIm1';

PdfRef _helveticaFont(PdfDocument doc) => doc.newObject(PdfDict({
      '/Type': const PdfName('Font'),
      '/Subtype': const PdfName('Type1'),
      '/BaseFont': const PdfName('Helvetica'),
      '/Encoding': const PdfName('WinAnsiEncoding'),
    }));

String _baseName(String fileName) => fileName.toLowerCase().endsWith('.pdf')
    ? fileName.substring(0, fileName.length - 4)
    : fileName;

/// Merge every page of every input, in order → `merged.pdf`.
///
/// Throws [ArgumentError] when [inputs] is empty, [PdfEncryptedException] on
/// encrypted inputs, [PdfStructureException] on unreadable ones.
ToolOutput mergePdfs(List<List<int>> inputs) {
  if (inputs.isEmpty) throw ArgumentError('Provide at least one PDF');
  final doc = PdfDocument();
  for (final bytes in inputs) {
    doc.appendDocument(bytes);
  }
  return doc.save('merged.pdf');
}

/// Split modes.
enum SplitMode { ranges, every }

/// Split [input]: `ranges` extracts the given pages (in the order given) into
/// one `base-extracted.pdf`; `every` produces `base-page-001.pdf` per page.
/// [fileName] only feeds the output names, like the TS engine's `file.name`.
ToolOutputs splitPdf(
  List<int> input, {
  required SplitMode mode,
  String ranges = '',
  String fileName = 'document.pdf',
}) {
  final base = _baseName(fileName);
  if (mode == SplitMode.ranges) {
    final parsed = parsePageRanges(ranges, PdfDocument.open(input).pageCount);
    if (parsed.hasError) throw ArgumentError(parsed.error);
    final doc = PdfDocument();
    for (final p in parsed.pages) {
      doc.appendPage(input, p);
    }
    return [doc.save('$base-extracted.pdf')];
  }
  final pageCount = PdfDocument.open(input).pageCount;
  final outputs = <ToolOutput>[];
  for (var i = 0; i < pageCount; i++) {
    final doc = PdfDocument();
    doc.appendPage(input, i);
    outputs
        .add(doc.save('$base-page-${(i + 1).toString().padLeft(3, '0')}.pdf'));
  }
  return outputs;
}

/// One entry in an organized page order: [srcIndex] in the original document
/// plus an additional [rotate] (0/90/180/270).
typedef OrganizedPage = ({int srcIndex, int rotate});

/// Reorder and rotate pages → `base-organized.pdf`.
ToolOutput organizePdf(
  List<int> input,
  List<OrganizedPage> pages, {
  String fileName = 'document.pdf',
}) {
  if (pages.isEmpty) throw ArgumentError('Keep at least one page');
  final doc = PdfDocument();
  for (final p in pages) {
    doc.appendPage(input, p.srcIndex, rotateDelta: p.rotate);
  }
  return doc.save('${_baseName(fileName)}-organized.pdf');
}

/// Page size presets for [jpgToPdf].
enum ImagePageSize { a4, letter, fit }

/// Build a PDF from JPEG images → `images.pdf`.
///
/// v1 embeds JPEGs only (DCTDecode, pixels untouched). PNG input throws
/// [UnsupportedFeatureException]; other invalid images throw
/// [PdfStructureException]. `fit` sizes each page to the image at CSS-96-DPI;
/// `a4`/`letter` pick portrait/landscape per image and scale-fit centered
/// with the [margin] clamped to a quarter of the smaller side.
ToolOutput jpgToPdf(
  List<List<int>> images, {
  ImagePageSize pageSize = ImagePageSize.a4,
  double margin = 0,
}) {
  if (images.isEmpty) throw ArgumentError('Provide at least one image');
  final doc = PdfDocument();
  const pageSizes = {
    ImagePageSize.a4: (595.28, 841.89),
    ImagePageSize.letter: (612.0, 792.0),
  };
  const pxToPt = 72 / 96;

  for (final bytes in images) {
    final data = Uint8List.fromList(bytes);
    if (data.length >= 4 && data[0] == 0x89 && data[1] == 0x50) {
      throw const UnsupportedFeatureException(
          'PNG images are not supported yet — convert to JPG first.');
    }
    final info = parseJpeg(data);
    if (pageSize == ImagePageSize.fit) {
      final w = info.width * pxToPt;
      final h = info.height * pxToPt;
      final content =
          doc.addContentStream(imageDrawOps(x: 0, y: 0, width: w, height: h));
      doc.addPage(
        width: w,
        height: h,
        content: content,
        resources: {
          '/XObject': PdfDict({_kTkImage: doc.addImage(data)})
        },
      );
    } else {
      final (pw, ph) = pageSizes[pageSize]!;
      final landscape = info.width > info.height;
      final pageW = landscape ? math.max(pw, ph) : math.min(pw, ph);
      final pageH = landscape ? math.min(pw, ph) : math.max(pw, ph);
      final m = margin < math.min(pageW, pageH) / 4
          ? margin
          : math.min(pageW, pageH) / 4;
      final availW = pageW - m * 2;
      final availH = pageH - m * 2;
      final scale = math.min(availW / info.width, availH / info.height);
      final drawW = info.width * scale;
      final drawH = info.height * scale;
      final content = doc.addContentStream(imageDrawOps(
        x: (pageW - drawW) / 2,
        y: (pageH - drawH) / 2,
        width: drawW,
        height: drawH,
      ));
      doc.addPage(
        width: pageW,
        height: pageH,
        content: content,
        resources: {
          '/XObject': PdfDict({_kTkImage: doc.addImage(data)})
        },
      );
    }
  }
  return doc.save('images.pdf');
}

/// Page-number placement (9 positions on the page-number grid).
typedef PageNumberPosition = String;

/// Stamp page numbers → `base-numbered.pdf`.
///
/// [format] supports `{n}` (page number) and `{N}` (total). [position] is one
/// of the six `top-left|top-center|top-right|bottom-left|bottom-center|
/// bottom-right` slots. [startPage] is the 1-based first numbered page;
/// [startNumber] the value shown there; [pages] a range expression ('' = all
/// pages from [startPage]).
ToolOutput addPageNumbers(
  List<int> input, {
  String format = '{n}',
  PageNumberPosition position = 'bottom-center',
  double margin = 30,
  double fontSize = 12,
  int startPage = 1,
  int startNumber = 1,
  String pages = '',
  String color = '#334155',
  String fileName = 'document.pdf',
}) {
  const positions = {
    'top-left', 'top-center', 'top-right', //
    'bottom-left', 'bottom-center', 'bottom-right',
  };
  if (!positions.contains(position)) {
    throw ArgumentError('"$position" is not a valid position');
  }
  final doc = PdfDocument.open(input);
  final pageCount = doc.pageCount;
  final startIndex = startPage < 1 ? 0 : startPage - 1;
  final parsed = parsePageRanges(pages.isEmpty ? 'all' : pages, pageCount);
  if (parsed.hasError) throw ArgumentError(parsed.error);
  final targets = parsed.pages.where((p) => p >= startIndex).toList();
  if (targets.isEmpty) {
    throw ArgumentError('No pages match the chosen start page and range');
  }

  final c = hexToRgb01(color);
  final fontRef = _helveticaFont(doc);

  for (final idx in targets) {
    final n = idx - startIndex + startNumber;
    final text = format.replaceAll('{n}', '$n').replaceAll('{N}', '$pageCount');
    final box = doc.pageBox(idx);
    final textW = widthOfTextAtSize(text, fontSize);
    final textH = heightAtSize(fontSize);
    final x = position.endsWith('left')
        ? margin
        : position.endsWith('right')
            ? box.width - textW - margin
            : (box.width - textW) / 2;
    final y = position.startsWith('top') ? box.height - textH - margin : margin;
    doc.stampPageContent(
        idx,
        textStampOps(
          x: x,
          y: y,
          fontSize: fontSize,
          encodedText: encodeWinAnsi(text),
          color: c,
          fontName: _kTkFont,
        ),
        {
          '/Font': {_kTkFont: fontRef},
        });
  }
  return doc.save('${_baseName(fileName)}-numbered.pdf');
}

/// Watermark placement (9-grid, baseline anchor).
typedef WatermarkPosition = String;

/// 9-grid placement in PDF points (bottom-left origin, baseline anchor) —
/// shared by the website's burn engine and preview so they always agree.
({double x, double y}) calcWatermarkPosition(
  WatermarkPosition position,
  double pageW,
  double pageH,
  double textW,
  double textH, [
  double margin = 40,
]) {
  final x = position.endsWith('left')
      ? margin
      : position.endsWith('right')
          ? pageW - textW - margin
          : (pageW - textW) / 2;
  final y = position.startsWith('top')
      ? pageH - textH - margin
      : position.startsWith('bottom')
          ? margin
          : (pageH - textH) / 2;
  return (x: x, y: y);
}

/// Stamp a text watermark → `base-watermarked.pdf`.
///
/// v1 draws with Helvetica, so text must be WinAnsi-encodable
/// ([UnsupportedFeatureException] otherwise). [angle] is degrees CCW; [pages]
/// is a range expression ('' = all).
ToolOutput watermarkPdf(
  List<int> input, {
  required String text,
  WatermarkPosition position = 'center',
  double angle = 0,
  double fontSize = 48,
  double opacity = 0.2,
  String color = '#dc2626',
  String pages = '',
  String fileName = 'document.pdf',
}) {
  final trimmed = text.trim();
  if (trimmed.isEmpty) throw ArgumentError('Type the watermark text first');
  if (!isWinAnsi(trimmed)) {
    throw const UnsupportedFeatureException(
        'Only WinAnsi (CP1252) text is supported in v1 — accented Latin, symbols and CJK are not yet supported.');
  }
  final doc = PdfDocument.open(input);
  final pageCount = doc.pageCount;
  final parsed = parsePageRanges(pages.isEmpty ? 'all' : pages, pageCount);
  if (parsed.hasError) throw ArgumentError(parsed.error);

  final c = hexToRgb01(color);
  final fontRef = _helveticaFont(doc);
  final textW = widthOfTextAtSize(trimmed, fontSize);
  final textH = heightAtSize(fontSize);

  String? gsName;
  Map<String, Map<String, PdfValue>>? resources;
  if (opacity < 1) {
    gsName = _kTkGs;
    resources = {
      '/Font': {_kTkFont: fontRef},
      '/ExtGState': {
        _kTkGs: PdfDict({
          '/Type': const PdfName('ExtGState'),
          '/ca': PdfNum(opacity),
        }),
      },
    };
  }

  for (final idx in parsed.pages) {
    final box = doc.pageBox(idx);
    final pos =
        calcWatermarkPosition(position, box.width, box.height, textW, textH);
    doc.stampPageContent(
      idx,
      textStampOps(
        x: pos.x,
        y: pos.y,
        fontSize: fontSize,
        encodedText: encodeWinAnsi(trimmed),
        color: c,
        fontName: _kTkFont,
        gsName: gsName,
        angleDeg: angle,
      ),
      resources ??
          {
            '/Font': {_kTkFont: fontRef}
          },
    );
  }
  return doc.save('${_baseName(fileName)}-watermarked.pdf');
}
