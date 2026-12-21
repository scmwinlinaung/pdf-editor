// Commit pipeline: raw engine samples → stored NoteStroke.
// Pure and DOM-free so smoke tests exercise the exact math used at commit.

import type { StrokeDraft } from './types';
import { rdpSimplify, chaikinSmooth } from './smoothing';
import { strokeWidthsPx } from './width';
import { newId, type NoteStroke, type StrokePoint } from './model';

export interface CommitCtx {
  /** live css width of the page (px) */
  cssW: number;
  /** device pixel ratio used while drawing */
  dpr: number;
  /** page aspect (h/w) for distance weighting */
  aspect: number;
}

/** Convert a StrokeDraft into a persisted NoteStroke:
 * RDP-simplify (≈0.6 virtual px) → one Chaikin pass → per-point widths
 * (fraction of page width) aligned 1:1 with the smoothed points.
 * Drafts drawn live carry per-sample widths (InkSample.wf); reusing them
 * keeps pen-up pixel-identical to the wet stroke — re-deriving widths from
 * pressure alone produced visibly thinner strokes on short pen-downs. */
export function buildStrokeFromDraft(draft: StrokeDraft, ctx: CommitCtx, id = newId()): NoteStroke {
  const simplified = rdpSimplify(draft.points, 0.6, ctx.aspect);
  const smoothed = chaikinSmooth(simplified, 1);
  const points: StrokePoint[] = smoothed.map((p) => ({ x: p.x, y: p.y, p: p.p }));
  const backing = ctx.cssW * ctx.dpr;
  const basePx = Math.max(1, draft.style.widthFrac * backing);
  const live = (smoothed[1] ?? smoothed[0]).wf != null;
  // wf is already a fraction of page width; the fallback derives backing px
  const widths = live
    ? smoothed.map((s) => s.wf ?? draft.style.widthFrac)
    : strokeWidthsPx(smoothed, basePx, draft.style.kind).map((w) => w / backing);
  return {
    id,
    kind: draft.style.kind,
    color: draft.style.color,
    widthFrac: draft.style.widthFrac,
    points,
    widths,
    ...(draft.t0Ms !== undefined ? { t0: draft.t0Ms } : {}),
    ...(draft.t1Ms !== undefined ? { t1: draft.t1Ms } : {}),
  };
}
