import { a as InkStyle, C as CanvasTransform, S as StrokeDraft, E as EraseUpdate, N as NoteTool, d as RulerEdge } from './ruler-CMTzAwIU.js';
import { f as NoteStroke, d as NoteShapeItem, c as NotePage } from './store-BY7mkCgr.js';
export { N as NOTES_DB_NAME, a as NOTES_DB_VERSION, d as defaultNoteStore, b as deleteAssets, c as deleteNotebookCascade, e as deletePage, g as getAsset, f as getNotebook, h as getSyncMeta, l as listNotebooks, i as listPages, p as putAsset, j as putNotebook, k as putPage, m as putPages, n as putSyncMeta, s as storageUsage } from './noteStore-qNROPA_u.js';
export { U as UnderlayDoc, a as UnderlayPage } from './underlayDoc-DyxS7JVN.js';

declare const HIGHLIGHTER_ALPHA = 0.4;
/** Size a canvas to cssW×cssH CSS pixels with a dpr-capped backing store. */
declare function sizeCanvas(canvas: HTMLCanvasElement, cssW: number, cssH: number, dpr: number): void;
declare function clearCanvas(canvas: HTMLCanvasElement): void;
declare function fx(x: number, t: CanvasTransform): number;
declare function fy(y: number, t: CanvasTransform): number;
/** Width in backing px from a fraction of page width. */
declare function widthPx(widthFrac: number, t: CanvasTransform): number;
/** One live segment: smooth quadratic through control point `c`. */
declare function drawQuadSegment(ctx: CanvasRenderingContext2D, p0: {
    x: number;
    y: number;
}, c: {
    x: number;
    y: number;
}, p1: {
    x: number;
    y: number;
}, widthBackingPx: number, style: InkStyle, t: CanvasTransform): void;
/** A dot (first touch). */
declare function drawDot(ctx: CanvasRenderingContext2D, p: {
    x: number;
    y: number;
}, widthBackingPx: number, style: InkStyle, t: CanvasTransform): void;
/** Render a fully committed stroke (with per-point widths when present). */
declare function renderStroke(ctx: CanvasRenderingContext2D, stroke: NoteStroke, t: CanvasTransform): void;
declare function renderShape(ctx: CanvasRenderingContext2D, shape: NoteShapeItem, t: CanvasTransform): void;
/** Re-render every committed pen stroke + shape onto the ink layer. */
declare function renderCommittedInk(ctx: CanvasRenderingContext2D, strokes: NoteStroke[], shapes: NoteShapeItem[], t: CanvasTransform): void;
/** Re-render committed highlighter strokes onto the highlight layer. */
declare function renderCommittedHighlight(ctx: CanvasRenderingContext2D, strokes: NoteStroke[], t: CanvasTransform): void;
/** Ruled writing lines for plain pages — ~9 mm on A4 (0.043 of page width),
 * hairline slate. Callers skip this for underlay (imported PDF) pages. */
declare function drawRuledLines(ctx: CanvasRenderingContext2D, cssW: number, cssH: number, dpr: number): void;

interface InkEngineCallbacks {
    /** finished stroke (pointer-up). Host converts fractions + widthsPx. */
    onCommitStroke(draft: StrokeDraft): void;
    /** once per eraser drag — host snapshots the page for undo */
    onEraseStart(): void;
    /** pixel-erase delta, throttled during the drag and once at the end */
    onErase(update: EraseUpdate): void;
    /** tap (short, small movement) — select / tap-to-seek / place text */
    onTap(xF: number, yF: number): void;
    /** pointercancel with too little ink to save — host may clean up */
    onCancel(): void;
}
interface InkEngineOpts {
    liveCanvas: HTMLCanvasElement;
    /** optional dedicated canvas for the prediction tip (recommended) */
    predCanvas?: HTMLCanvasElement | null;
    /** committed layers (ink, highlight) the eraser punches holes into
     * synchronously — pixels vanish at the sample rate; the host's async
     * re-render later confirms the same authoritative state */
    eraseTargets?: HTMLCanvasElement[];
    /** cached page rect — MUST NOT call getBoundingClientRect per event */
    getPageRect(): DOMRect | null;
    /** current backing-store transform accessor */
    getTransform(): CanvasTransform;
    pageAspect: number;
    callbacks: InkEngineCallbacks;
    /** clock for stroke t0/t1 — swapped for the recording clock in P3 */
    clock?: () => number;
}
/** Diagnostics (inkdebug overlay): how strokes reached ink, and how
 * overlapped contacts were resolved. Static — survives engine re-creation. */
declare const inkCounters: {
    /** committed at a normal pointerup */
    normalUp: number;
    /** committed by rollover (old stroke ended, buffered contact replayed) */
    rollover: number;
    /** committed standalone because it finished its own gesture while buffered */
    gestureCommit: number;
    /** buffered contact lifted with too little travel — dropped */
    grazeDrop: number;
    /** buffered contact given up after the handoff timeout (active stroke held) */
    timeoutDrop: number;
    /** pointercancel with enough ink — partial committed */
    cancelCommit: number;
    /** pointercancel with too little ink — dropped */
    cancelDrop: number;
    /** second pen contact took over from an unfinished stroke */
    penTakeover: number;
};
declare class InkEngine {
    private canvas;
    private ctx;
    private predCanvas;
    private predCtx;
    private opts;
    private aspect;
    private tool;
    private style;
    private palmRejection;
    private strokeProvider;
    private shapeProvider;
    private detach;
    private activeId;
    private activePointerType;
    /** sticky: a pen was seen this session — touch stops drawing entirely */
    private hasPen;
    private samples;
    private lastWidthPx;
    private lastPressure;
    private downAt;
    private travelPx;
    /** last curve anchor (fractions) — quadratic segments start here */
    private lastMid;
    private eraseNotifiedAt;
    private eraseStarted;
    /** unflushed pixel-erase delta (pieces may be re-split within a drag) */
    private pendingRemoved;
    private pendingAdded;
    /** authoritative stroke list for the active eraser drag — every sample
     * sees fresh geometry (the host applies flushed deltas asynchronously) */
    private workingStrokes;
    /** same for shapes (atomic removal only) */
    private workingShapes;
    /** eraser tip position — ink samples aren't pushed while erasing, so the
     * ring needs its own tracker or it freezes at the touch-down point */
    private lastErasePt;
    private predRect;
    private strokeT0Ms;
    /** ruler straightedge (drawing edge in fractions) — strokes hugging it straighten */
    private rulerEdge;
    /** the active stroke is being straightened along the ruler */
    private rulerStroke;
    /** eraser ring as a DOM element — canvas clear/redraw cycles ghost on
     * Safari's desynchronized compositing; a transformed div cannot */
    private ringEl;
    /**
     * Lazy stroke handoff. Writing fast (e.g. the W in "AWS"), iPadOS Safari
     * delivers the next contact's pointerdown BEFORE the previous pointerup —
     * the old code dropped that stroke entirely. Instead: hold the new contact
     * briefly; if the old stroke lifts right away it was fast handwriting →
     * replay the buffered contact as a real stroke; if it keeps going it was a
     * two-finger pan → discard the buffered contact (pan keeps working).
     */
    private pending;
    constructor(opts: InkEngineOpts);
    /** Page aspect changes per page (underlay pages) — update anytime. */
    setAspect(aspect: number): void;
    setTool(tool: NoteTool): void;
    setStyle(style: InkStyle): void;
    setPalmRejection(mode: 'auto' | 'off'): void;
    /** Ruler straightedge (fraction endpoints of the drawing edge); null = off. */
    setRuler(edge: RulerEdge | null): void;
    setClock(fn: () => number): void;
    setStrokeProvider(fn: () => NoteStroke[]): void;
    setShapeProvider(fn: () => NoteShapeItem[]): void;
    private clock;
    private pxPerWidth;
    private mapEvent;
    private clearPrediction;
    private commitDraft;
    private onPointerDown;
    /** Common stroke-start state (pointerdown + buffered-handoff activation). */
    private startStroke;
    private beginPendingHandoff;
    /** The buffered contact completed its own gesture (down → travel → up)
     * while the previous stroke was still active — commit it. Every contact is
     * ink, same rule as the normal up path: dots and short taps commit too
     * (the dot of an "i" travels under 12px — a travel threshold here ate
     * exactly those). */
    private commitPendingGesture;
    private discardPending;
    /** The in-flight stroke ended: `commitOld` true → it was fast handwriting,
     * replay the buffered contact as a real stroke; false → pan, drop it. */
    private resolvePending;
    /** Commit/flush the in-flight stroke without a pointerup — a new contact
     * took over (pen rollover / confirmed handwriting handoff). */
    private finishActiveStroke;
    private onPointerMove;
    /** One move sample → travel tracking, decimation, width, live paint.
     * Shared by pointermove and buffered-handoff replay. */
    private applyMove;
    /** Clear the live canvas and draw the straightened stroke so far: first
     * sample projected onto the ruler edge → current tip projection. */
    private paintStraightPreview;
    /** Replay the stroke's samples as a freehand curve (ruler release path). */
    private repaintFreehand;
    private drawPrediction;
    /** Lazily-cached 2d contexts of the committed layers that eraser holes are
     * punched into — the eraser's visual delta is exactly "everything inside
     * the circle", so a destination-out circle per sample is instant and the
     * throttled host re-render merely confirms it a frame later. */
    private eraseCtxs;
    private punchEraseHole;
    private handleEraseAt;
    private drawEraseRing;
    private flushErase;
    private onPointerUp;
    private onActivePointerUp;
    private onPointerCancel;
    private onActivePointerCancel;
    private clearRing;
    private onLostCapture;
    private cancelActive;
    /** Host re-renders committed layers; engine clears its own scratch state. */
    invalidate(): void;
    attach(): () => void;
    destroy(): void;
}

/** Render a note page (strokes + shapes + texts) onto an offscreen canvas. */
declare function renderPageToRasterCanvas(page: NotePage, widthPx: number): HTMLCanvasElement;
/** JPEG data URL thumbnail of a page (page rail). */
declare function renderPageThumb(page: NotePage): string;
/** JPEG Blob of the first page — notebook cover asset. */
declare function renderNotebookCover(page: NotePage): Promise<Blob>;

export { HIGHLIGHTER_ALPHA, InkEngine, type InkEngineCallbacks, type InkEngineOpts, clearCanvas, drawDot, drawQuadSegment, drawRuledLines, fx, fy, inkCounters, renderCommittedHighlight, renderCommittedInk, renderNotebookCover, renderPageThumb, renderPageToRasterCanvas, renderShape, renderStroke, sizeCanvas, widthPx };
