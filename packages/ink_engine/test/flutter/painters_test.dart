// Picture cache + punch buffer behavior (the committed-layer painting
// machinery). The BlendMode.clear punch op itself is a framework guarantee
// — here we verify the caching/invalidation logic the eraser depends on.

import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:ink_engine/ink_engine.dart';
import 'package:ink_engine/ink_engine_flutter.dart';
import 'package:test/test.dart';

ui.Picture _picture() {
  final recorder = ui.PictureRecorder();
  final canvas = ui.Canvas(recorder);
  canvas.drawRect(
      const ui.Rect.fromLTRB(0, 0, 10, 10), ui.Paint()..color = const ui.Color(0xFF000000));
  return recorder.endRecording();
}

/// A real 1×1 PNG produced at runtime by dart:ui — hand-written header
/// bytes rot; the decoder gets exactly what the encoder makes.
Future<Uint8List> _png1x1() async {
  final recorder = ui.PictureRecorder();
  final canvas = ui.Canvas(recorder);
  canvas.drawRect(
    const ui.Rect.fromLTRB(0, 0, 1, 1),
    ui.Paint()..color = const ui.Color(0xFF000000),
  );
  final img = await recorder.endRecording().toImage(1, 1);
  final data = await img.toByteData(format: ui.ImageByteFormat.png);
  img.dispose();
  return data!.buffer.asUint8List();
}

void main() {
  group('PictureCache', () {
    test('put/get round-trips and rotates beyond capacity', () {
      final cache = PictureCache(capacity: 2);
      final a = _picture(), b = _picture(), c = _picture();
      cache.put('a', a);
      cache.put('b', b);
      expect(cache.get('a'), a);
      expect(cache.get('b'), b);
      cache.put('c', c); // evicts 'a'
      expect(cache.get('a'), isNull);
      expect(cache.get('b'), b);
      expect(cache.get('c'), c);
      cache.clear();
    });

    test('re-putting a key replaces it', () {
      final cache = PictureCache();
      final a1 = _picture(), a2 = _picture();
      cache.put('a', a1);
      cache.put('a', a2);
      expect(cache.get('a'), a2);
      cache.clear();
    });
  });

  group('PunchBuffer', () {
    test('accumulates punches and clears on rev change', () {
      final buffer = PunchBuffer();
      buffer.add(const ErasePunch(0.1, 0.2, 1));
      buffer.add(const ErasePunch(0.3, 0.4, 2));
      expect(buffer.punches.length, 2);
      buffer.clearForRev(5); // same rev — punches survive
      expect(buffer.punches.length, 2);
      buffer.clearForRev(6); // new rev — the fresh picture already has holes
      expect(buffer.punches, isEmpty);
    });
  });

  group('ImageCacheFlutter', () {
    test('load dedups concurrent fetches and bumps version', () async {
      final blob = await _png1x1();
      var calls = 0;
      final cache = ImageCacheFlutter(getAsset: (id) async {
        calls++;
        return AssetRecord(
          id: id,
          notebookId: 'n1',
          kind: AssetKind.image,
          mime: 'image/png',
          blob: blob,
          createdAt: 0,
        );
      });
      final results = await Future.wait([
        cache.load('a'),
        cache.load('a'),
        cache.load('a'),
      ]);
      expect(calls, 1); // inflight dedup
      expect(results.every((r) => r != null), true);
      expect(cache.version.value, 1);
      expect(cache.peek('a'), isNotNull);
      cache.dispose();
    });

    test('missing assets return null without caching', () async {
      final cache = ImageCacheFlutter(getAsset: (_) async => null);
      expect(await cache.load('x'), isNull);
      expect(cache.peek('x'), isNull);
      expect(cache.version.value, 0);
      cache.dispose();
    });
  });
}
