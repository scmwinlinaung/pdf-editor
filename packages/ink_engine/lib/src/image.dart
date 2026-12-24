// Image element geometry — pure and DOM-free, mirroring ruler.dart: smoke
// tests exercise the exact math the canvas stage and the image overlay share.
// All coords are page fractions (0..1, top-left origin). Height is derived
// from wFrac and the image's natural aspect (h/w — same convention as page
// aspects), so photos never distort.

import 'dart:math' as math;

import 'hit_test.dart';
import 'model.dart';

/// Which resize handle is being dragged.
enum ImageCorner { nw, ne, sw, se }

/// Insert width as a fraction of page width before height fitting.
const double imageDefaultWFrac = 0.5;

/// The inserted image never exceeds this fraction of the page height.
const double imageMaxHFrac = 0.8;

/// Smallest resizable width (fraction of page width).
const double imageMinWFrac = 0.05;

/// Image height as a fraction of page height (needs the page's h/w aspect).
double imageHFrac(NoteImageItem item, double pageAspect) =>
    (item.wFrac * item.aspect) / pageAspect;

/// Placement for a freshly inserted image: centered, [imageDefaultWFrac]
/// wide, shrunk if needed to keep the height within [imageMaxHFrac] of the
/// page. Pure — callers assign the real id and own persistence.
NoteImageItem insertImageFrac(
    String assetId, double aspect, double pageAspect) {
  final wFrac = math.min(
      imageDefaultWFrac, (imageMaxHFrac * pageAspect) / math.max(aspect, 0.05));
  final hFrac = (wFrac * aspect) / pageAspect;
  return NoteImageItem(
    id: '',
    assetId: assetId,
    x: (1 - wFrac) / 2,
    y: (1 - hFrac) / 2,
    wFrac: wFrac,
    aspect: aspect,
  );
}

/// Move by (dxFrac, dyFrac), clamped so the image stays on the page. Pure —
/// callers own persistence; this only does the math.
NoteImageItem moveImageFrac(
    NoteImageItem item, double dxFrac, double dyFrac, double pageAspect) {
  final hFrac = imageHFrac(item, pageAspect);
  final x = math.min(1 - item.wFrac, math.max(0.0, item.x + dxFrac));
  final y = math.min(1 - hFrac, math.max(0.0, item.y + dyFrac));
  return NoteImageItem(
    id: item.id,
    assetId: item.assetId,
    x: x,
    y: y,
    wFrac: item.wFrac,
    aspect: item.aspect,
  );
}

/// Corner-drag resize, aspect-locked: the corner opposite [corner] stays
/// anchored, width follows the pointer's horizontal distance, then clamps to
/// [imageMinWFrac, page width] and to the height the anchored side allows
/// (top-anchored: space below; bottom-anchored: space above). Pure.
NoteImageItem resizeImageCornerFrac(NoteImageItem item, ImageCorner corner,
    double pxFrac, double pyFrac, double pageAspect) {
  final west = corner == ImageCorner.nw || corner == ImageCorner.sw;
  final anchorX = west ? item.x + item.wFrac : item.x;
  final topAnchored = corner == ImageCorner.sw || corner == ImageCorner.se;
  final anchorY = topAnchored ? item.y : item.y + imageHFrac(item, pageAspect);

  final hCap = topAnchored ? 1 - anchorY : anchorY;
  final maxW =
      math.max(imageMinWFrac, math.min(1.0, hCap * (pageAspect / item.aspect)));
  final wFrac =
      math.min(maxW, math.max(imageMinWFrac, (pxFrac - anchorX).abs()));

  final hFrac = (wFrac * item.aspect) / pageAspect;
  final x = west ? anchorX - wFrac : anchorX;
  final y = topAnchored ? anchorY : anchorY - hFrac;
  return NoteImageItem(
    id: item.id,
    assetId: item.assetId,
    x: x,
    y: y,
    wFrac: wFrac,
    aspect: item.aspect,
  );
}

/// Bounding box in page fractions (aspect-corrected height).
BBox imageBBox(NoteImageItem item, double pageAspect) {
  final hFrac = imageHFrac(item, pageAspect);
  return BBox(
      x0: item.x, y0: item.y, x1: item.x + item.wFrac, y1: item.y + hFrac);
}
