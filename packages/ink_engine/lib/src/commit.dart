// Commit pipeline: raw engine samples -> stored NoteStroke.
// Pure and platform-free so tests exercise the exact math used at commit.

import 'dart:math' as math;

import 'model.dart';
import 'smoothing.dart';
import 'types.dart';
import 'width.dart';

/// Rendering context at draw time — the commit pipeline's unit system.
class CommitCtx {
  /// live css width of the page (px)
  final double cssW;

  /// device pixel ratio used while drawing
  final double dpr;

  /// page aspect (h/w) for distance weighting
  final double aspect;

  /// Constant contexts make test fixtures cheap.
  const CommitCtx(
      {required this.cssW, required this.dpr, required this.aspect});
}

/// Convert a StrokeDraft into a persisted NoteStroke:
/// RDP-simplify (~0.6 virtual px) -> one Chaikin pass -> per-point widths
/// (fraction of page width) aligned 1:1 with the smoothed points.
/// Drafts drawn live carry per-sample widths (InkSample.wf); reusing them
/// keeps pen-up pixel-identical to the wet stroke — re-deriving widths from
/// pressure alone produced visibly thinner strokes on short pen-downs.
NoteStroke buildStrokeFromDraft(StrokeDraft draft, CommitCtx ctx,
    {String? id}) {
  final simplified = rdpSimplify(draft.points, 0.6, ctx.aspect);
  final smoothed = chaikinSmooth(simplified, 1);
  final points = [
    for (final p in smoothed) StrokePoint(x: p.x, y: p.y, p: p.p),
  ];
  final backing = ctx.cssW * ctx.dpr;
  final basePx = math.max(1.0, draft.style.widthFrac * backing);
  final live = (smoothed.length > 1 ? smoothed[1] : smoothed.first).wf != null;
  final widths = live
      ? [
          for (final s in smoothed) s.wf ?? draft.style.widthFrac,
        ]
      : [
          for (final w in strokeWidthsPx(smoothed, basePx, draft.style.kind))
            w / backing,
        ];
  return NoteStroke(
    id: id ?? newId(),
    kind: draft.style.kind,
    color: draft.style.color,
    widthFrac: draft.style.widthFrac,
    points: points,
    widths: widths,
    t0: draft.t0Ms,
    t1: draft.t1Ms,
  );
}
