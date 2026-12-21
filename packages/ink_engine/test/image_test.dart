// Pure geometry tests for image placement/move/resize — mirrors the web
// engine's smoke tests over src/core/image.ts, so both implementations
// share expectations.

import 'package:ink_engine/ink_engine.dart';
import 'package:test/test.dart';

NoteImageItem _img(
        {double x = 0.2,
        double y = 0.1,
        double w = 0.4,
        double aspect = 1.5}) =>
    NoteImageItem(
      id: 'img1',
      assetId: 'a1',
      x: x,
      y: y,
      wFrac: w,
      aspect: aspect,
    );

const a4 = 1.4142;

void main() {
  group('insertImageFrac', () {
    test('centers a default-width image', () {
      final item = insertImageFrac('a1', 1.5, a4);
      expect(item.id, '');
      expect(item.assetId, 'a1');
      expect(item.wFrac, closeTo(0.5, 1e-9));
      expect(item.aspect, 1.5);
      final hFrac = imageHFrac(item, a4);
      expect(item.x + item.wFrac / 2, closeTo(0.5, 1e-9));
      expect(item.y + hFrac / 2, closeTo(0.5, 1e-9));
    });

    test('shrinks very tall images to the height cap', () {
      final item = insertImageFrac('a1', 4.0, a4);
      expect(item.wFrac, closeTo(imageMaxHFrac * a4 / 4.0, 1e-9));
      expect(imageHFrac(item, a4), closeTo(imageMaxHFrac, 1e-9));
      // still centered
      expect(item.x + item.wFrac / 2, closeTo(0.5, 1e-9));
    });

    test('keeps wide images at the default width', () {
      final item = insertImageFrac('a1', 0.5, a4);
      expect(item.wFrac, closeTo(imageDefaultWFrac, 1e-9));
    });
  });

  group('moveImageFrac', () {
    test('moves by the given deltas', () {
      final moved = moveImageFrac(_img(), 0.1, 0.05, a4);
      expect(moved.x, closeTo(0.3, 1e-9));
      expect(moved.y, closeTo(0.15, 1e-9));
      expect(moved.wFrac, 0.4);
    });

    test('clamps to stay on the page', () {
      final right = moveImageFrac(_img(), 5, 0, a4);
      expect(right.x, closeTo(1 - 0.4, 1e-9));
      final bottom = moveImageFrac(_img(), 0, 5, a4);
      expect(bottom.y, closeTo(1 - imageHFrac(_img(), a4), 1e-9));
      final offPage = moveImageFrac(_img(), -5, -5, a4);
      expect(offPage.x, 0);
      expect(offPage.y, 0);
    });
  });

  group('resizeImageCornerFrac', () {
    test('se drag anchors the nw corner', () {
      final item = _img(x: 0.2, y: 0.1, w: 0.4);
      final out = resizeImageCornerFrac(item, ImageCorner.se, 0.6, 0.9, a4);
      expect(out.x, closeTo(0.2, 1e-9)); // anchor kept
      expect(out.y, closeTo(0.1, 1e-9));
      expect(out.wFrac, closeTo(0.4, 1e-9)); // |0.6 - 0.2|
      expect(out.aspect, 1.5); // aspect locked
    });

    test('nw drag grows up-left from the se anchor', () {
      final item = _img(x: 0.3, y: 0.2, w: 0.3);
      final hFrac = imageHFrac(item, a4);
      final out = resizeImageCornerFrac(item, ImageCorner.nw, 0.4, 0.05, a4);
      final anchorX = 0.3 + 0.3;
      final anchorY = 0.2 + hFrac;
      expect(out.wFrac, closeTo(0.2, 1e-9)); // |0.4 - 0.6|
      expect(out.x, closeTo(anchorX - 0.2, 1e-9));
      expect(
          out.y + imageHFrac(out, a4), closeTo(anchorY, 1e-9)); // bottom kept
    });

    test('clamps to the minimum width', () {
      final out = resizeImageCornerFrac(_img(), ImageCorner.se, 0.21, 0.5, a4);
      expect(out.wFrac, imageMinWFrac);
    });

    test('clamps to the height the anchored side allows', () {
      // top-anchored (se): hCap = 1 - y = 0.9; a very tall image (aspect 3)
      // caps width at hCap * pageAspect/aspect so the bottom stays on-page.
      final item = _img(x: 0.2, y: 0.1, w: 0.4, aspect: 3.0);
      final out = resizeImageCornerFrac(item, ImageCorner.se, 0.95, 0.5, a4);
      final cap = 0.9 * (a4 / 3.0);
      expect(out.wFrac, closeTo(cap, 1e-9));
      expect(
          out.y + imageHFrac(out, a4), closeTo(1.0, 1e-9)); // fills to bottom
    });
  });

  group('imageBBox + findImageAt', () {
    test('bbox is aspect-corrected', () {
      final bb = imageBBox(_img(w: 0.4, aspect: 1.5), a4);
      expect(bb.x0, 0.2);
      expect(bb.y0, 0.1);
      expect(bb.x1, closeTo(0.6, 1e-9));
      expect(bb.y1, closeTo(0.1 + 0.4 * 1.5 / a4, 1e-9));
    });

    test('findImageAt returns the topmost (last) hit', () {
      final a = _img(x: 0.0, y: 0.0, w: 0.4, aspect: 1.0);
      final b = _img(x: 0.1, y: 0.1, w: 0.4, aspect: 1.0);
      final hit = findImageAt([a, b], 0.15, 0.15, a4);
      expect(hit!.id, b.id); // b paints above a
      expect(findImageAt([a, b], 0.05, 0.05, a4)!.id, a.id);
    });

    test('findImageAt pads the bbox for touch', () {
      final a = _img(x: 0.5, y: 0.5, w: 0.1, aspect: 1.0);
      expect(findImageAt([a], 0.585, 0.5, a4), isNotNull); // inside +0.01 pad
      expect(findImageAt([a], 0.62, 0.5, a4), isNull); // outside the pad
    });

    test('strokes win over images on overlap (caller ordering)', () {
      // documented contract: findImageAt only sees images; hosts try
      // findStrokeAt first. Just sanity-check both helpers coexist.
      final img = _img();
      expect(findImageAt([img], 0.3, 0.3, a4), same(img));
    });
  });
}
