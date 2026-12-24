// Underlay rendering tests — PDF-underlay pages paint the host-rendered
// raster over the paper (and suppress ruled lines), while plain pages stay
// ruled. Uses a fake UnderlayDoc that renders a solid-color page.
import 'dart:ui' as ui;

import 'package:flutter_test/flutter_test.dart';
import 'package:ink_engine/ink_engine.dart';
import 'package:ink_engine/ink_engine_flutter.dart';

class FakeUnderlayDoc implements UnderlayDoc {
  FakeUnderlayDoc({this.color = const ui.Color(0xFFFFE0B2)});
  final ui.Color color;

  @override
  int get numPages => 2;

  @override
  Future<UnderlayPageBytes> getPage(int index, {double widthPx = 400}) async {
    final recorder = ui.PictureRecorder();
    final canvas = ui.Canvas(recorder);
    canvas.drawRect(
      ui.Offset.zero & ui.Size(widthPx, widthPx * 1.4),
      ui.Paint()..color = color,
    );
    final img = await recorder.endRecording().toImage(
          widthPx.round(),
          (widthPx * 1.4).round(),
        );
    final data = await img.toByteData(format: ui.ImageByteFormat.png);
    img.dispose();
    return UnderlayPageBytes(
      width: 500,
      height: 700,
      bytes: data!.buffer.asUint8List(),
    );
  }

  @override
  Future<void> destroy() async {}
}

void main() {
  test('underlay page paints the host raster and suppresses ruled lines',
      () async {
    final doc = FakeUnderlayDoc(color: const ui.Color(0xFFFFE0B2));
    final cache = UnderlayCacheFlutter(doc: doc);
    final underlay = const NoteUnderlay(assetId: 'pdf-1', pageIndex: 0);
    final page = NotePage(
      id: 'p1',
      notebookId: 'nb1',
      order: 0,
      aspect: 700 / 500,
      strokes: const [],
      texts: const [],
      shapes: const [],
      underlay: underlay,
      rev: 1,
      updatedAt: 0,
    );

    const size = ui.Size(200, 280);
    // first paint kicks the async render
    final painter1 = UnderlayLayerPainter(
      page: page,
      doc: doc,
      cache: cache,
      ruled: true,
    );
    final recorder = ui.PictureRecorder();
    painter1.paint(ui.Canvas(recorder), size);
    await recorder.endRecording().toImage(1, 1);
    await Future<void>.delayed(const Duration(milliseconds: 300));
    // second paint draws the cached raster — fill the whole stage
    final rec2 = ui.PictureRecorder();
    final canvas2 = ui.Canvas(rec2);
    painter1.paint(canvas2, size);
    final img = await rec2.endRecording().toImage(
          size.width.round(),
          size.height.round(),
        );
    final data = await img.toByteData(format: ui.ImageByteFormat.rawRgba);
    final pixels = data!.buffer.asUint32List();
    // ignore: avoid_print
    print('samples: center=${pixels[pixels.length ~/ 2].toRadixString(16)} '
        'first=${pixels[0].toRadixString(16)} mid=${pixels[pixels.length ~/ 2].toRadixString(16)}');
    final center = pixels[(pixels.length ~/ 2) + (size.width ~/ 2)];
    // rawRgba byte order (little-endian): >>0=R, >>8=G, >>16=B
    expect((center >> 0) & 0xff, 255);
    expect((center >> 8) & 0xff, 224);
    expect((center >> 16) & 0xff, 178);
  });

  test('plain pages keep white paper + ruled lines (no underlay)', () async {
    final doc = FakeUnderlayDoc();
    final cache = UnderlayCacheFlutter(doc: doc);
    final page = NotePage(
      id: 'p2',
      notebookId: 'nb1',
      order: 0,
      aspect: 1.4142,
      strokes: const [],
      texts: const [],
      shapes: const [],
      rev: 1,
      updatedAt: 0,
    );
    const size = ui.Size(200, 280);
    final painter = UnderlayLayerPainter(
      page: page,
      doc: doc,
      cache: cache,
      ruled: true,
    );
    final rec = ui.PictureRecorder();
    painter.paint(ui.Canvas(rec), size);
    final img = await rec.endRecording().toImage(
          size.width.round(),
          size.height.round(),
        );
    final data = await img.toByteData(format: ui.ImageByteFormat.rawRgba);
    final pixels = data!.buffer.asUint32List();
    // plain page → white paper (no fake color bleed)
    final center = pixels[(pixels.length ~/ 2) + (size.width ~/ 2)];
    expect((center >> 0) & 0xff, 255);
    expect((center >> 8) & 0xff, 255);
    expect((center >> 16) & 0xff, 255);
  });
}
