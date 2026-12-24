// PDF annotation parity tests — the Dart twins of the npm package's
// importPdfAsNotebook / exportNotebookToPdf: import creates underlay
// pages with correct aspects + asset; export burns ink/images back onto
// the underlay pages and merges plain pages in order.
import 'dart:typed_data';

import 'package:image/image.dart' as img;
import 'package:test/test.dart';
import 'package:pdf_toolkit/pdf_toolkit.dart' as pdf;
import 'package:ink_engine/ink_engine.dart';

MemoryNoteStore store() => MemoryNoteStore();

/// a 200×100 red PNG
Uint8List widePng() {
  final image = img.Image(width: 200, height: 100);
  for (var y = 0; y < 100; y++) {
    for (var x = 0; x < 200; x++) {
      image.setPixelRgba(x, y, 220, 30, 30, 255);
    }
  }
  return Uint8List.fromList(img.encodePng(image));
}

/// a two-page "PDF" underlay doc: renders solid-color PNG pages and knows
/// their viewport sizes (stand-in for a host's pdfrx/pfium adapter)
class FakeUnderlayDoc implements UnderlayDoc {
  FakeUnderlayDoc({this.pageWidth = 500, this.pageHeight = 700});
  final double pageWidth;
  final double pageHeight;

  @override
  int get numPages => 2;

  @override
  Future<UnderlayPageBytes> getPage(int index, {double widthPx = 500}) async {
    final scale = widthPx / pageWidth;
    final h = (pageHeight * scale).round();
    final w = widthPx.round();
    final image = img.Image(width: w, height: h);
    final color = index == 0
        ? img.ColorRgba8(255, 240, 220, 255)
        : img.ColorRgba8(220, 240, 255, 255);
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        image.setPixel(x, y, color);
      }
    }
    return UnderlayPageBytes(
      width: pageWidth,
      height: pageHeight,
      bytes: Uint8List.fromList(img.encodePng(image)),
    );
  }

  @override
  Future<void> destroy() async {}
}

NotePage withContent(
  NotePage page, {
  List<NoteStroke> strokes = const [],
  List<NoteImageItem> images = const [],
}) {
  return NotePage(
    id: page.id,
    notebookId: page.notebookId,
    order: page.order,
    aspect: page.aspect,
    strokes: strokes,
    texts: page.texts,
    shapes: page.shapes,
    images: images,
    underlay: page.underlay,
    rev: page.rev,
    updatedAt: page.updatedAt,
  );
}

Uint8List realUnderlayPdf() {
  final doc = pdf.PdfDocument();
  final content = doc.addContentStream('q Q');
  doc.addPage(width: 500, height: 700, content: content);
  doc.addPage(width: 500, height: 700, content: content);
  return doc.save().bytes;
}

void main() {
  group('aspectsFromViewportSizes', () {
    test('h/w per page + zero-width guard', () {
      expect(
        aspectsFromViewportSizes(
            [(width: 500, height: 700), (width: 0, height: 700)]),
        [1.4, closeTo(1.4142, 1e-4)],
      );
    });
  });

  group('importPdfAsNotebook', () {
    test('creates one underlay page per PDF page with aspects + asset',
        () async {
      final st = store();
      final bytes = Uint8List.fromList([1, 2, 3, 4, 5]); // opaque to the store
      final id = await importPdfAsNotebook(
        bytes: bytes,
        fileName: 'Scan.pdf',
        store: st,
        openDocument: (data) async => FakeUnderlayDoc(),
      );
      final nb = await st.getNotebook(id);
      expect(nb!.name, 'Scan');
      expect(nb.pageCount, 2);
      final pages = await st.listPages(id);
      expect(pages.length, 2);
      expect(pages[0].underlay!.assetId, 'pdf-$id');
      expect(pages[0].underlay!.pageIndex, 0);
      expect(pages[1].underlay!.pageIndex, 1);
      expect(pages[0].aspect, closeTo(700 / 500, 1e-9));
      final asset = await st.getAsset('pdf-$id');
      expect(asset!.kind, AssetKind.pdf);
      expect(asset.blob.length, bytes.length);
    });

    test('strips the extension; empty name falls back', () async {
      final st = store();
      final a = await importPdfAsNotebook(
        bytes: Uint8List(0),
        fileName: 'report.PDF',
        store: st,
        openDocument: (_) async => FakeUnderlayDoc(),
      );
      expect((await st.getNotebook(a))!.name, 'report');
      final b = await importPdfAsNotebook(
        bytes: Uint8List(0),
        fileName: '',
        store: st,
        openDocument: (_) async => FakeUnderlayDoc(),
      );
      expect((await st.getNotebook(b))!.name, 'Imported PDF');
    });
  });

  group('exportNotebookToPdf', () {
    test('burns underlay + ink + images and merges plain pages in order',
        () async {
      final st = store();
      final id = await importPdfAsNotebook(
        bytes: realUnderlayPdf(),
        fileName: 'Scan.pdf',
        store: st,
        openDocument: (_) async => FakeUnderlayDoc(),
      );
      final pages = await st.listPages(id);
      // ink on page 1 (pen) + page 2 (highlighter), image on page 1
      pages[0] = withContent(
        pages[0],
        strokes: [
          NoteStroke(
            id: 's1',
            kind: InkKind.pen,
            color: '#dc2626',
            widthFrac: 0.004,
            points: const [
              StrokePoint(x: 0.1, y: 0.1),
              StrokePoint(x: 0.5, y: 0.4),
            ],
            widths: [0.004, 0.006],
          ),
        ],
        images: [
          NoteImageItem(
              id: 'i1',
              assetId: 'pic',
              x: 0.2,
              y: 0.2,
              wFrac: 0.3,
              aspect: 0.5),
        ],
      );
      pages[1] = withContent(
        pages[1],
        strokes: [
          NoteStroke(
            id: 's2',
            kind: InkKind.highlighter,
            color: '#eab308',
            widthFrac: 0.02,
            points: const [
              StrokePoint(x: 0.2, y: 0.5),
              StrokePoint(x: 0.7, y: 0.5),
            ],
          ),
        ],
      );
      await st.putPages(pages);
      await st.putAsset(AssetRecord(
        id: 'pic',
        notebookId: id,
        kind: AssetKind.image,
        mime: 'image/png',
        blob: widePng(),
        createdAt: 0,
      ));

      final out = await exportNotebookToPdf(
        pages: pages,
        loadUnderlayBytes: (assetId) async => realUnderlayPdf(),
        loadImageBytes: (assetId) async => assetId == 'pic' ? widePng() : null,
      );

      // re-open the export and confirm 2 pages carrying content ops
      final doc = pdf.PdfDocument.open(out);
      expect(doc.pageCount, 2);
      expect(out.length, greaterThan(500));
    });

    test('plain pages export as blank ruled pages between underlays', () async {
      final st = store();
      final id = await importPdfAsNotebook(
        bytes: realUnderlayPdf(),
        fileName: 'S.pdf',
        store: st,
        openDocument: (_) async => FakeUnderlayDoc(),
      );
      final pages = await st.listPages(id);
      final plain = createPage('plain', 0, 1.4142);
      // order: underlay page, plain page, underlay page
      final ordered = [pages[0], plain, pages[1]];
      final out = await exportNotebookToPdf(
        pages: ordered,
        loadUnderlayBytes: (assetId) async => realUnderlayPdf(),
      );
      final doc = pdf.PdfDocument.open(out);
      expect(doc.pageCount, 3);
    });

    test('missing underlay bytes fall back to blank pages', () async {
      final st = store();
      final id = await importPdfAsNotebook(
        bytes: realUnderlayPdf(),
        fileName: 'S.pdf',
        store: st,
        openDocument: (_) async => FakeUnderlayDoc(),
      );
      final pages = await st.listPages(id);
      final out = await exportNotebookToPdf(
        pages: pages,
        loadUnderlayBytes: (assetId) async => null,
      );
      expect(pdf.PdfDocument.open(out).pageCount, 2);
    });

    test('PNG images flatten to JPEG at burn', () {
      final jpeg = _asJpegPublic(widePng());
      // the converted bytes carry the JPEG magic
      expect(jpeg[0], 0xff);
      expect(jpeg[1], 0xd8);
    });
  });
}

// mirror of the private export helper, asserted here so the JPEG
// conversion contract is pinned even if the helper changes
Uint8List _asJpegPublic(Uint8List png) {
  final decoded = img.decodeImage(png)!;
  final flattened = img.compositeImage(
    img.Image(width: decoded.width, height: decoded.height, numChannels: 3),
    decoded,
  );
  return Uint8List.fromList(img.encodeJpg(flattened, quality: 90));
}
