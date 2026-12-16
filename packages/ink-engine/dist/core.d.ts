import { g as StrokePointLike, I as InkSample, S as StrokeDraft } from './ruler-CMTzAwIU.js';
export { C as CanvasTransform, D as DEFAULT_RULER, E as EraseUpdate, a as InkStyle, b as InkToolKind, N as NoteTool, R as RULER_BAR_H_PX, c as RULER_TOL_PX, d as RulerEdge, e as RulerState, f as RulerTick, h as eraseAtPoint, i as findShapeAt, p as projectOnEdge, r as rulerEdgeLine, j as rulerTicks, s as shapeSegments, k as snapAngle, l as straightenStroke } from './ruler-CMTzAwIU.js';
import { f as NoteStroke } from './store-BY7mkCgr.js';
export { A as AssetKind, a as AssetRecord, I as InkKind, N as NOTE_SCHEMA_VERSION, b as NoteNotebook, c as NotePage, d as NoteShapeItem, e as NoteStore, g as NoteTextItem, h as NoteUnderlay, P as PAPER_ASPECTS, i as PageSaver, j as PaperKind, S as ShapeKind, k as StrokePoint, l as SyncMetaRecord, m as clonePage, n as createNotebook, o as createPage, p as createPageSaver, q as migrateNotebook, r as migratePage, s as newId } from './store-BY7mkCgr.js';

/** Clamp raw pressure to a usable range for pen pointers. */
declare function effectivePressure(p: number, pointerType: string): number;
/** Exponential moving average for pressure (kills Pencil jitter). */
declare function smoothPressure(prev: number, next: number, alpha?: number): number;
interface SegmentWidthOpts {
    baseWidthPx: number;
    pressure: number;
    /** px/ms in virtual page space */
    speedPxPerMs: number;
    /** previous segment's rendered width (for taper continuity) */
    prevPx: number;
    kind: 'pen' | 'highlighter';
}
/**
 * Width of one segment in backing px.
 * - pen: base * pressure response (0.55..1.3) * velocity taper (faster →
 *   thinner, clamped to ±20%), then EMA-smoothed against the previous width.
 * - highlighter: constant wide flat width (alpha comes from rendering).
 */
declare function segmentWidthPx(o: SegmentWidthOpts): number;
interface WidthPoint {
    p: number;
}
/** Compute per-sample widths (backing px) over a whole finished point run.
 * Velocity taper happened live during drawing; the commit pass derives
 * stable widths from smoothed pressure only. */
declare function strokeWidthsPx(samples: WidthPoint[], baseWidthPx: number, kind: 'pen' | 'highlighter'): number[];

interface Rect {
    x: number;
    y: number;
    w: number;
    h: number;
}
/** Normalize drag-anywhere coords into a top-left origin rect. */
declare function normalizeRect(x0: number, y0: number, x1: number, y1: number): Rect;
/** Degenerate drags (accidental taps) don't become shapes. */
declare function isShapeDrag(x0: number, y0: number, x1: number, y1: number, minPx?: number, cssW?: number): boolean;

/** Perceptual page aspect (h/w) used to weight y distances. */
type AspectProvider = number;
/** Remove samples closer than `minDistPx` (in a virtual 1000px-wide page
 * space) to the previous sample. Keeps the first sample always. */
declare function decimate(samples: InkSample[], minDistPx: number, aspect: number): InkSample[];
/** Ramer–Douglas–Peucker simplification on fraction points (aspect-corrected),
 * used at commit to cut sample counts before storing. Never drops endpoints. */
declare function rdpSimplify(points: StrokePointLike[], epsilonPx: number, aspect: number): StrokePointLike[];
interface SmoothPoint {
    x: number;
    y: number;
    p: number;
}
/** One Chaikin corner-cutting pass (keeps endpoints). Iterations: 1 is
 * plenty for pen input that has already been decimated. */
declare function chaikinSmooth(points: StrokePointLike[], iterations: number): SmoothPoint[];
/** Quadratic mid-point flattening: control = raw point i, end = midpoint
 * (i, i+1). The classic smooth-polyline canvas technique. */
interface QuadSeg {
    /** control point (fractions) */
    cx: number;
    cy: number;
    /** end point (fractions) */
    x: number;
    y: number;
}
declare function buildQuadSegments(points: Array<{
    x: number;
    y: number;
}>): QuadSeg[];
/** Total stroke length in virtual px (aspect-corrected). */
declare function strokeLengthPx(points: Array<{
    x: number;
    y: number;
}>, aspect: number): number;

interface PredictedPoint {
    x: number;
    y: number;
}
/** Predict where the tip will be `horizonMs` ahead using the last few
 * samples. Returns null when there isn't enough trajectory to extrapolate. */
declare function predictPoint(samples: InkSample[], now: number, horizonMs?: number): PredictedPoint | null;

declare function distToSegmentPx(px: number, py: number, ax: number, ay: number, bx: number, by: number): number;
/** Min distance (virtual px) from a fraction point to a stroke's polyline. */
declare function strokeHitDistance(stroke: NoteStroke, xF: number, yF: number, aspect: number): number;
interface BBox {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
}
declare function strokeBBox(stroke: NoteStroke, padFrac?: number): BBox;
/** Topmost stroke whose polyline passes within `tolFrac` of the point.
 * Strokes are searched last-first (array order = paint order). */
declare function findStrokeAt(strokes: NoteStroke[], xF: number, yF: number, tolFrac: number, aspect: number): NoteStroke | null;

interface CommitCtx {
    /** live css width of the page (px) */
    cssW: number;
    /** device pixel ratio used while drawing */
    dpr: number;
    /** page aspect (h/w) for distance weighting */
    aspect: number;
}
/** Convert a StrokeDraft into a persisted NoteStroke:
 * RDP-simplify (≈0.6 virtual px) → one Chaikin pass → per-point widths
 * (fraction of page width) aligned 1:1 with the smoothed points. */
declare function buildStrokeFromDraft(draft: StrokeDraft, ctx: CommitCtx, id?: string): NoteStroke;

export { type AspectProvider, type BBox, type CommitCtx, InkSample, NoteStroke, type PredictedPoint, type QuadSeg, type Rect, type SegmentWidthOpts, type SmoothPoint, StrokeDraft, StrokePointLike, type WidthPoint, buildQuadSegments, buildStrokeFromDraft, chaikinSmooth, decimate, distToSegmentPx, effectivePressure, findStrokeAt, isShapeDrag, normalizeRect, predictPoint, rdpSimplify, segmentWidthPx, smoothPressure, strokeBBox, strokeHitDistance, strokeLengthPx, strokeWidthsPx };
