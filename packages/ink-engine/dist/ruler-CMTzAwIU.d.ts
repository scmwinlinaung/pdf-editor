import { f as NoteStroke, d as NoteShapeItem } from './store-BY7mkCgr.js';

/** One ink sample: position in page fractions (0..1, top-left origin),
 * pressure 0..1, timestamp (performance.now() ms). */
interface InkSample {
    x: number;
    y: number;
    p: number;
    t: number;
}
/** Minimal point shape accepted by the pure geometry helpers — works for both
 * live InkSamples and stored StrokePoints. */
interface StrokePointLike {
    x: number;
    y: number;
    p?: number;
}
type InkToolKind = 'pen' | 'highlighter';
interface InkStyle {
    kind: InkToolKind;
    /** hex color */
    color: string;
    /** base width as a fraction of page width */
    widthFrac: number;
}
type NoteTool = 'pen' | 'highlighter' | 'eraser' | 'select' | 'text' | 'shape';
/** Backing-store transform: fraction → canvas px. `fx(x) = x * cssW * dpr`. */
interface CanvasTransform {
    cssW: number;
    cssH: number;
    dpr: number;
}
/** Draft handed to the host on pointer-up: raw decimated samples. The host
 * runs the commit pipeline (simplify → smooth → per-point widths). */
interface StrokeDraft {
    points: InkSample[];
    style: InkStyle;
    /** clock timestamps (audio-relative when recording, else wall time) */
    t0Ms: number;
    t1Ms: number;
}

interface EraseUpdate {
    /** ids of strokes fully removed (no surviving remainder) */
    removedIds: string[];
    /** new strokes replacing partially-erased ones */
    added: NoteStroke[];
}
/**
 * Erase everything within `radiusPx` (virtual page px) of one point.
 * Touched strokes split at the circle boundary; pieces shorter than
 * MIN_PIECE_LEN_PX are dropped. Returns the delta to apply to the page.
 */
declare function eraseAtPoint(strokes: NoteStroke[], xF: number, yF: number, radiusPx: number, aspect: number): EraseUpdate;
/** Shape outline as virtual-px segments (ellipse sampled along its perimeter).
 * Mirrors renderShape geometry so the eraser hits exactly what is drawn. */
declare function shapeSegments(shape: NoteShapeItem, aspect: number): Array<[{
    x: number;
    y: number;
}, {
    x: number;
    y: number;
}]>;
/** Erase hit-test for shapes: shapes are atomic (no splitting) — the whole
 * shape is removed when the eraser circle touches its outline. Returns the
 * hit shape's id, or null. */
declare function findShapeAt(shapes: NoteShapeItem[], xF: number, yF: number, radiusPx: number, aspect: number): string | null;

interface RulerState {
    /** center as fractions of page width/height */
    xF: number;
    yF: number;
    /** rotation in radians, screen space (CSS rotate semantics) */
    angle: number;
    /** bar length as a fraction of page width */
    lenFrac: number;
}
/** Endpoints of the ruler's drawing edge (the bar's bottom edge), fractions. */
interface RulerEdge {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
}
declare const RULER_BAR_H_PX = 34;
/** max perpendicular distance (CSS px) for a stroke to count as "along the edge" */
declare const RULER_TOL_PX = 10;
/** Snap to 45° multiples when the user rotates within 3° of one. */
declare function snapAngle(angle: number): number;
declare const DEFAULT_RULER: RulerState;
/**
 * The bar's TICKED edge (the drawing edge) in page fractions — the ticked top
 * edge of the ruler, like a physical straightedge. CSS rotate turns the
 * element in screen px, so the perpendicular offset (−half bar height,
 * straight up in element space) rotates the same way.
 */
declare function rulerEdgeLine(ruler: RulerState, cssW: number, cssH: number, barH?: number): RulerEdge;
interface RulerTick {
    /** x in element px from the bar's left end */
    x: number;
    /** tick length in px, hanging down from the top edge */
    len: number;
    /** number label on major ticks */
    label?: string;
}
/**
 * Tick layout along the bar, in element-space px: major ticks every 40 px
 * (numbered 0,1,2…), half-unit ticks every 20 px, minor ticks at ±10 px
 * inside each unit. Pure — smoke-tested.
 */
declare function rulerTicks(lenPx: number): RulerTick[];
/** Project a fraction point onto the edge; returns the projection + distance in CSS px. */
declare function projectOnEdge(pt: {
    x: number;
    y: number;
}, edge: RulerEdge, cssW: number, cssH: number): {
    x: number;
    y: number;
    distPx: number;
};
/**
 * Straighten a draft: when EVERY sample hugs the edge (within tolPx in screen
 * px), return the segment between the first and last sample projected onto the
 * edge, with their pressures preserved. Otherwise null — stroke stays freehand.
 */
declare function straightenStroke(edge: RulerEdge | null, points: Array<{
    x: number;
    y: number;
    p: number;
    t: number;
}>, tolPx: number, cssW: number, cssH: number): {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    p0: number;
    p1: number;
} | null;

export { type CanvasTransform as C, DEFAULT_RULER as D, type EraseUpdate as E, type InkSample as I, type NoteTool as N, RULER_BAR_H_PX as R, type StrokeDraft as S, type InkStyle as a, type InkToolKind as b, RULER_TOL_PX as c, type RulerEdge as d, type RulerState as e, type RulerTick as f, type StrokePointLike as g, eraseAtPoint as h, findShapeAt as i, rulerTicks as j, snapAngle as k, straightenStroke as l, projectOnEdge as p, rulerEdgeLine as r, shapeSegments as s };
