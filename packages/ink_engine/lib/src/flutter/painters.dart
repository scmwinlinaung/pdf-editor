// One CustomPainter per canvas layer (web's six-layer stack). Painters run
// in LOGICAL px — the transform painters use carries dpr 1 and Flutter's
// rasterizer supplies device pixels; widths computed by the engine in
// backing px are divided by [dpr] on the way in, so everything draws
// identically at every zoom/density.

import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/rendering.dart';

import '../model.dart' show NotePage;
import '../underlay_doc.dart';
import 'underlay_cache.dart';
import '../types.dart';
import 'engine.dart';
import 'image_cache.dart';
import 'ink_renderer.dart';
import 'picture_cache.dart';

/// White paper + optional ruled writing lines.
class PaperPainter extends CustomPainter {
  PaperPainter({required this.ruled});

  /// ruled writing lines on plain pages
  final bool ruled;

  @override
  void paint(ui.Canvas canvas, ui.Size size) {
    canvas.drawRect(
      ui.Offset.zero & size,
      ui.Paint()..color = const ui.Color(0xFFFFFFFF),
    );
    if (ruled) drawRuledLines(canvas, size.width, size.height, 1);
  }

  @override
  bool shouldRepaint(PaperPainter oldDelegate) => oldDelegate.ruled != ruled;
}

/// Paper + PDF-underlay raster for underlay pages: when [doc]/[cache] are
/// present and the page carries an underlay, the rendered PDF page paints
/// over the white paper and ruled lines are suppressed (they only belong
/// on plain pages). Peek-then-render like ImageLayerPainter — misses kick
/// async renders and [UnderlayCacheFlutter.version] triggers the repaint.
class UnderlayLayerPainter extends CustomPainter {
  UnderlayLayerPainter({
    required this.page,
    required this.doc,
    required this.cache,
    required this.ruled,
  }) : super(repaint: cache?.version);

  final NotePage page;
  final UnderlayDoc? doc;
  final UnderlayCacheFlutter? cache;

  /// ruled lines only ever apply to plain pages
  final bool ruled;

  @override
  void paint(ui.Canvas canvas, ui.Size size) {
    canvas.drawRect(
      ui.Offset.zero & size,
      ui.Paint()..color = const ui.Color(0xFFFFFFFF),
    );
    final underlay = page.underlay;
    if (underlay == null || doc == null || cache == null) {
      if (ruled) drawRuledLines(canvas, size.width, size.height, 1);
      return;
    }
    final widthPx = size.width.round();
    final bitmap = cache!.peek(underlay.assetId, underlay.pageIndex, widthPx);
    if (bitmap == null) {
      cache!.load(underlay.assetId, underlay.pageIndex, widthPx);
      return; // blank until the raster lands; version bump repaints
    }
    canvas.drawImageRect(
      bitmap,
      ui.Offset.zero & size,
      ui.Offset.zero & size,
      ui.Paint(),
    );
    // NOTE: ruled lines intentionally never draw on underlay pages
  }

  @override
  bool shouldRepaint(UnderlayLayerPainter oldDelegate) =>
      oldDelegate.ruled != ruled ||
      oldDelegate.page.id != page.id ||
      oldDelegate.page.rev != page.rev;
}

/// Placed images, peek-then-decode: the painter draws whatever is resident
/// and kicks async loads; [ImageCacheFlutter.version] triggers the repaint
/// when a bitmap lands.
class ImageLayerPainter extends CustomPainter {
  ImageLayerPainter({required this.page, required this.cache})
      : super(repaint: cache.version);

  final NotePage page;
  final ImageCacheFlutter cache;

  @override
  void paint(ui.Canvas canvas, ui.Size size) {
    final t = CanvasTransform(cssW: size.width, cssH: size.height, dpr: 1);
    for (final item in page.images) {
      final bitmap = cache.peek(item.assetId);
      if (bitmap == null) {
        cache.load(item.assetId); // async; version bump repaints
        continue;
      }
      renderImage(canvas, item, bitmap, t);
    }
  }

  @override
  bool shouldRepaint(ImageLayerPainter oldDelegate) =>
      oldDelegate.page != page || oldDelegate.page.rev != page.rev;
}

/// Committed pen ink + shapes (or highlighter, per [highlightLayer]) drawn
/// from a cached picture, with the eraser's destination-out punches applied
/// on top until the authoritative re-record confirms them.
class CommittedLayerPainter extends CustomPainter {
  CommittedLayerPainter({
    required this.page,
    required this.cache,
    required this.punches,
    required this.engine,
    required this.highlightLayer,
  }) : super(repaint: engine.punch);

  final NotePage page;
  final PictureCache cache;
  final PunchBuffer punches;
  final InkEngineController engine;

  /// true → highlight layer (highlighter strokes only)
  final bool highlightLayer;

  @override
  void paint(ui.Canvas canvas, ui.Size size) {
    punches.clearForRev(page.rev);
    final t = CanvasTransform(cssW: size.width, cssH: size.height, dpr: 1);
    final key = '${highlightLayer ? 'hl' : 'ink'}:${page.id}:${page.rev}:'
        '${size.width}x${size.height}';
    var picture = cache.get(key);
    if (picture == null) {
      final recorder = ui.PictureRecorder();
      final rec = ui.Canvas(recorder);
      if (highlightLayer) {
        renderCommittedHighlight(rec, page.strokes, t);
      } else {
        renderCommittedInk(rec, page.strokes, page.shapes, t);
      }
      picture = recorder.endRecording();
      cache.put(key, picture);
    }
    if (punches.punches.isEmpty) {
      canvas.drawPicture(picture);
      return;
    }
    // destination-out circles — exactly the web eraser's punch behavior.
    // The picture + punches are isolated in a saveLayer: without it the
    // clear op punches through the whole raster surface (paper, page
    // shadow — and on Impeller renders as black fill instead of a hole).
    canvas.saveLayer(ui.Offset.zero & size, ui.Paint());
    canvas.drawPicture(picture);
    final r = math.max(8.0, (eraserRadiusPx / 1000) * size.width) + 1;
    final clearPaint = ui.Paint()..blendMode = ui.BlendMode.clear;
    for (final p in punches.punches) {
      canvas.drawCircle(ui.Offset(fx(p.xF, t), fy(p.yF, t)), r, clearPaint);
    }
    canvas.restore();
  }

  @override
  bool shouldRepaint(CommittedLayerPainter oldDelegate) =>
      oldDelegate.page != page ||
      oldDelegate.page.rev != page.rev ||
      oldDelegate.highlightLayer != highlightLayer;
}

/// The active stroke: segments/dot/straight-preview/prediction/eraser ring,
/// repainted per snapshot — bounded by the active stroke's sample count.
class LiveInkPainter extends CustomPainter {
  LiveInkPainter({required this.engine, required this.dpr})
      : super(repaint: engine.live);

  final InkEngineController engine;

  /// device pixel ratio used by the engine's width math (capped at 2, web
  /// parity) — backing-px widths divide by this to reach logical px
  final double dpr;

  @override
  void paint(ui.Canvas canvas, ui.Size size) {
    final snap = engine.live.value;
    final t = CanvasTransform(cssW: size.width, cssH: size.height, dpr: 1);
    final style = snap.style;
    for (final seg in snap.segments) {
      drawQuadSegment(canvas, seg.p0, seg.control, seg.p1,
          seg.widthBackingPx / dpr, style, t);
    }
    final dot = snap.dot;
    if (dot != null) {
      drawDot(canvas, dot.p, dot.widthBackingPx / dpr, style, t);
    }
    final straight = snap.straight;
    if (straight != null) {
      final paint = _linePaint(style.color,
          alpha: style.kind == InkToolKind.highlighter ? 0.2 : 1)
        ..strokeWidth = math.max(1, straight.widthBackingPx / dpr);
      canvas.drawLine(_off(straight.a, t), _off(straight.b, t), paint);
    }
    final pred = snap.pred;
    if (pred != null) {
      final paint = _linePaint(style.color,
          alpha: style.kind == InkToolKind.highlighter ? 0.2 : 0.5)
        ..strokeWidth = pred.widthBackingPx / dpr;
      canvas.drawLine(_off(pred.a, t), _off(pred.b, t), paint);
    }
    final tip = snap.eraseTip;
    if (tip != null && snap.tool == NoteTool.eraser) {
      final r = math.max(8.0, (eraserRadiusPx / 1000) * size.width);
      canvas.drawCircle(
        _off(tip.p, t),
        r,
        ui.Paint()
          ..style = ui.PaintingStyle.stroke
          ..strokeWidth = 1.5
          ..color = const ui.Color(0xB264738B), // rgba(100,116,139,0.7)
      );
    }
  }

  ui.Offset _off(InkPt p, CanvasTransform t) =>
      ui.Offset(fx(p.x, t), fy(p.y, t));

  ui.Paint _linePaint(String hex, {required double alpha}) => ui.Paint()
    ..style = ui.PaintingStyle.stroke
    ..strokeCap = ui.StrokeCap.round
    ..color = colorFromHex(hex).withAlpha((alpha * 255).round());

  @override
  bool shouldRepaint(LiveInkPainter oldDelegate) => false;
}
