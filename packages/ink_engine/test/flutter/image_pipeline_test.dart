// Image pipeline tests — verbatim passthrough within the limit, downsample
// past it (with format retention), and the three user-facing rejections.
// Source images are generated at runtime by dart:ui; no hand-written bytes.

import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter_test/flutter_test.dart';
import 'package:ink_engine/ink_engine_flutter.dart';

Future<Uint8List> _png(int w, int h) async {
  final recorder = ui.PictureRecorder();
  final canvas = ui.Canvas(recorder);
  canvas.drawRect(
    ui.Offset.zero & ui.Size(w.toDouble(), h.toDouble()),
    ui.Paint()..color = const ui.Color(0xFF3366CC),
  );
  canvas.drawCircle(
    ui.Offset(w / 2, h / 2),
    h / 3,
    ui.Paint()..color = const ui.Color(0xFFFF6644),
  );
  final img = await recorder.endRecording().toImage(w, h);
  final data = await img.toByteData(format: ui.ImageByteFormat.png);
  img.dispose();
  return data!.buffer.asUint8List();
}

void main() {
  test('small images store their original bytes verbatim', () async {
    final src = await _png(100, 60);
    final out = await prepareImageBytes(src, mime: 'image/png');
    expect(out.bytes, same(src)); // no re-encode, same list identity
    expect(out.mime, 'image/png');
    expect(out.width, 100);
    expect(out.height, 60);
    expect(out.aspect, closeTo(100 / 60, 1e-9));
  });

  test('empty mime is sniffed from magic bytes', () async {
    final src = await _png(40, 40);
    final out = await prepareImageBytes(src);
    expect(out.mime, 'image/png');
  });

  test('oversized images downsample to the longest-edge cap', () async {
    final src = await _png(2100, 10);
    final out = await prepareImageBytes(src, mime: 'image/png');
    expect(out.width, 2048);
    expect(out.height, 10); // 10 * 2048/2100 ≈ 9.75 → 10
    expect(out.mime, 'image/png'); // PNG keeps alpha — format retained
    // the output itself is a valid encoded image with the right dims
    final buffer = await ui.ImmutableBuffer.fromUint8List(out.bytes);
    final descriptor = await ui.ImageDescriptor.encoded(buffer);
    buffer.dispose();
    expect(descriptor.width, 2048);
    expect(descriptor.height, 10);
  });

  test('oversized non-PNG sources re-encode as JPEG q90', () async {
    final src = await _png(2100, 10);
    // source bytes are PNG but reported as jpeg → the jpeg path runs
    final out = await prepareImageBytes(src, mime: 'image/jpeg');
    expect(out.mime, 'image/jpeg');
    expect(out.width, 2048);
    // SOI marker — a real JPEG came out the other end
    expect(out.bytes[0], 0xFF);
    expect(out.bytes[1], 0xD8);
  });

  test('oversize rejects nothing at exactly the cap', () async {
    final src = await _png(2048, 8); // longest edge == limit → verbatim
    final out = await prepareImageBytes(src, mime: 'image/png');
    expect(out.bytes, same(src));
    expect(out.width, 2048);
  });

  test('over 25 MB rejects before decoding', () async {
    final big = Uint8List(25 * 1024 * 1024 + 1);
    expect(
      () => prepareImageBytes(big, mime: 'image/png'),
      throwsA(
        isA<ImagePrepException>().having(
            (e) => e.message, 'message', 'Image is too large (max 25 MB).'),
      ),
    );
  });

  test('non-image mime rejects', () async {
    expect(
      () => prepareImageBytes(Uint8List.fromList([1, 2, 3]),
          mime: 'application/pdf'),
      throwsA(
        isA<ImagePrepException>().having(
            (e) => e.message, 'message', 'Please choose an image file.'),
      ),
    );
  });

  test('undecodable bytes reject with the friendly message', () async {
    expect(
      () => prepareImageBytes(
          Uint8List.fromList([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])),
      throwsA(
        isA<ImagePrepException>().having(
          (e) => e.message,
          'message',
          'That image could not be read — try a JPG or PNG.',
        ),
      ),
    );
  });
}
