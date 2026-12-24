import 'dart:typed_data';
import 'package:image/image.dart' as img;
import 'package:ink_engine/ink_engine.dart';

/// a two-page fake PDF renderer: solid-color PNG pages, 500×700 viewports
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
