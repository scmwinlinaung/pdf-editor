// InkEngine — the DOM-heavy heart of the notes ink pipeline. Owns pointer
// events on the live canvas and is the ONLY module allowed to touch the DOM
// during a stroke. Performance rules baked in:
//   - zero React state per sample (all refs); 2d contexts cached once
//   - page rect comes from a cached provider, never getBoundingClientRect
//   - the live segment is painted synchronously inside pointermove
//   - coalesced events feed high-frequency Pencil samples (Safari 18+)
//   - prediction lives on its OWN canvas so clearing it can never erase ink
// Smoothness: live strokes are true quadratic curves through sample
// midpoints; handwriting dots (pen taps) commit as ink — only select/text
// tools treat taps as taps; iOS pointercancel mid-word commits the partial
// stroke instead of discarding user ink.

import type { InkSample, InkStyle, NoteTool, StrokeDraft, CanvasTransform } from '../core/types';
import { effectivePressure, smoothPressure, segmentWidthPx } from '../core/width';
import { predictPoint } from '../core/predict';
import { eraseAtPoint, findShapeAt, type EraseUpdate } from '../core/erase';
import { findImageAt } from '../core/hitTest';
import { drawDot, drawQuadSegment, clearCanvas } from './renderer';
import { projectOnEdge, RULER_TOL_PX, type RulerEdge } from '../core/ruler';
import type { NoteImageItem, NoteShapeItem, NoteStroke } from '../core/model';
import {
  noteContactSize,
  notePenActivity,
  palmRejectsTouch,
  palmSizedContact,
  penSeenThisSession,
} from '../core/palmRejection';

export interface InkEngineCallbacks {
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
  /** first pencil activity of this engine's life — hosts persist it so
   * "Pencil only" palm rejection can arm instantly on the next visit
   * (pencils without hover events are otherwise invisible until contact) */
  onPenSeen?(): void;
}

export interface InkEngineOpts {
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

const TAP_MAX_DURATION_MS = 300;
const TAP_MAX_TRAVEL_PX = 9;
const DECIMATE_MIN_DIST_PX = 1.2;
/** pixel-eraser radius in virtual page px (fraction coords × 1000) */
const ERASER_RADIUS_PX = 18;
/** below this much travel a cancelled stroke is discarded, not committed */
const CANCEL_COMMIT_TRAVEL_PX = 12;
/** how long a buffered overlapping contact waits for the active stroke to end */
const HANDOFF_TIMEOUT_MS = 400;
/** desynchronized lowers pen latency on desktop Chromium (Safari ignores the
 * hint). NOT enabled on Android: the low-latency compositor path composites
 * solid black on several Android GPU drivers (PowerVR GE8320 — Galaxy Tab
 * A7 Lite; also some Mali) — low- and high-end devices alike — and the
 * failure is presentation-level (backing pixels are correct), so no runtime
 * read-back probe can detect it; platform gating is the only reliable
 * split. The prediction canvas compensates pen latency on Android. */
const DESYNCHRONIZED = typeof navigator !== 'undefined' && !/android/i.test(navigator.userAgent);

/** Diagnostics (inkdebug overlay): how strokes reached ink, and how
 * overlapped contacts were resolved. Static — survives engine re-creation. */
export const inkCounters = {
  /** committed at a normal pointerup */
  normalUp: 0,
  /** committed by rollover (old stroke ended, buffered contact replayed) */
  rollover: 0,
  /** committed standalone because it finished its own gesture while buffered */
  gestureCommit: 0,
  /** buffered contact lifted with too little travel — dropped */
  grazeDrop: 0,
  /** buffered contact given up after the handoff timeout (active stroke held) */
  timeoutDrop: 0,
  /** pointercancel with enough ink — partial committed */
  cancelCommit: 0,
  /** pointercancel with too little ink — dropped */
  cancelDrop: 0,
  /** second pen contact took over from an unfinished stroke */
  penTakeover: 0,
  /** touch contact rejected by SIZE (palm-sized) or strict second-contact rule */
  palmSizeReject: 0,
};

export class InkEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private predCanvas: HTMLCanvasElement | null;
  private predCtx: CanvasRenderingContext2D | null;
  private opts: InkEngineOpts;
  private aspect: number;
  private tool: NoteTool = 'pen';
  private style: InkStyle = { kind: 'pen', color: '#1f2937', widthFrac: 0.004 };
  private palmRejection: 'auto' | 'strict' | 'off' = 'auto';
  private penSeenReported = false;
  private strokeProvider: (() => NoteStroke[]) | null = null;
  private shapeProvider: (() => NoteShapeItem[]) | null = null;
  private imageProvider: (() => NoteImageItem[]) | null = null;

  private detach: (() => void) | null = null;
  private activeId: number | null = null;
  private activePointerType: string | null = null;
  private samples: InkSample[] = [];
  private lastWidthPx = 0;
  private lastPressure = 0.5;
  private downAt = 0;
  private travelPx = 0;
  /** last curve anchor (fractions) — quadratic segments start here */
  private lastMid: { x: number; y: number } | null = null;
  private eraseNotifiedAt = 0;
  private eraseStarted = false;
  /** unflushed pixel-erase delta (pieces may be re-split within a drag) */
  private pendingRemoved: Set<string> = new Set();
  private pendingAdded: Map<string, NoteStroke> = new Map();
  /** authoritative stroke list for the active eraser drag — every sample
   * sees fresh geometry (the host applies flushed deltas asynchronously) */
  private workingStrokes: NoteStroke[] | null = null;
  /** same for shapes (atomic removal only) */
  private workingShapes: NoteShapeItem[] | null = null;
  /** same for images (atomic removal only) */
  private workingImages: NoteImageItem[] | null = null;
  /** eraser tip position — ink samples aren't pushed while erasing, so the
   * ring needs its own tracker or it freezes at the touch-down point */
  private lastErasePt: { x: number; y: number } | null = null;
  // prediction bookkeeping (own canvas — never overlaps real ink)
  private predRect: { x: number; y: number; w: number; h: number } | null = null;
  private strokeT0Ms = 0;
  /** ruler straightedge (drawing edge in fractions) — strokes hugging it straighten */
  private rulerEdge: RulerEdge | null = null;
  /** the active stroke is being straightened along the ruler */
  private rulerStroke = false;
  // eraser ring bookkeeping
  /** eraser ring as a DOM element — canvas clear/redraw cycles ghost on
   * Safari's desynchronized compositing; a transformed div cannot */
  private ringEl: HTMLDivElement | null = null;
  /**
   * Lazy stroke handoff. Writing fast (e.g. the W in "AWS"), iPadOS Safari
   * delivers the next contact's pointerdown BEFORE the previous pointerup —
   * the old code dropped that stroke entirely. Instead: hold the new contact
   * briefly; if the old stroke lifts right away it was fast handwriting →
   * replay the buffered contact as a real stroke; if it keeps going it was a
   * two-finger pan → discard the buffered contact (pan keeps working).
   */
  private pending: {
    pointerId: number;
    pointerType: string;
    pt: { x: number; y: number };
    pressure: number;
    t: number;
    /** clock-domain stroke start (matches commitDraft's t0Ms semantics) */
    t0Clock: number;
    moves: Array<{ pt: { x: number; y: number }; pressure: number; t: number }>;
    timeout: ReturnType<typeof setTimeout>;
  } | null = null;

  constructor(opts: InkEngineOpts) {
    this.opts = opts;
    this.canvas = opts.liveCanvas;
    this.ctx = this.canvas.getContext('2d', DESYNCHRONIZED ? { desynchronized: true } : undefined) as CanvasRenderingContext2D;
    this.predCanvas = opts.predCanvas ?? null;
    this.predCtx = this.predCanvas
      ? (this.predCanvas.getContext('2d', DESYNCHRONIZED ? { desynchronized: true } : undefined) as CanvasRenderingContext2D)
      : null;
    this.aspect = opts.pageAspect;
  }

  /** Page aspect changes per page (underlay pages) — update anytime. */
  setAspect(aspect: number): void {
    this.aspect = aspect;
  }

  setTool(tool: NoteTool): void {
    if (tool !== this.tool) {
      // switching mid-stroke shouldn't corrupt the active stroke
      this.cancelActive();
      this.tool = tool;
      this.canvas.style.cursor = tool === 'eraser' ? 'crosshair' : tool === 'select' ? 'default' : 'crosshair';
    }
  }

  setStyle(style: InkStyle): void {
    this.style = style;
  }

  setPalmRejection(mode: 'auto' | 'strict' | 'off'): void {
    this.palmRejection = mode;
  }

  /** fire onPenSeen once — hosts persist the flag to pre-arm strict mode on
   * future visits (see InkEngineCallbacks.onPenSeen) */
  private reportPenSeen(): void {
    if (this.penSeenReported) return;
    this.penSeenReported = true;
    this.opts.callbacks.onPenSeen?.();
  }

  /** Ruler straightedge (fraction endpoints of the drawing edge); null = off. */
  setRuler(edge: RulerEdge | null): void {
    this.rulerEdge = edge;
  }

  setClock(fn: () => number): void {
    this.opts.clock = fn;
  }

  setStrokeProvider(fn: () => NoteStroke[]): void {
    this.strokeProvider = fn;
  }

  setShapeProvider(fn: () => NoteShapeItem[]): void {
    this.shapeProvider = fn;
  }

  setImageProvider(fn: () => NoteImageItem[]): void {
    this.imageProvider = fn;
  }

  private clock(): number {
    return this.opts.clock ? this.opts.clock() : performance.now();
  }

  private pxPerWidth(): number {
    return this.opts.getTransform().cssW * this.opts.getTransform().dpr;
  }

  private mapEvent(e: PointerEvent): { x: number; y: number } | null {
    const rect = this.opts.getPageRect();
    if (!rect || rect.width <= 0) return null;
    return {
      x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
    };
  }

  private clearPrediction(): void {
    if (this.predRect && this.predCtx) {
      this.predCtx.clearRect(this.predRect.x, this.predRect.y, this.predRect.w, this.predRect.h);
    }
    this.predRect = null;
  }

  private commitDraft(): void {
    const draft: StrokeDraft = {
      points: this.samples,
      style: { ...this.style },
      t0Ms: this.strokeT0Ms,
      t1Ms: this.clock(),
    };
    this.samples = [];
    this.lastMid = null;
    this.lastWidthPx = 0;
    this.opts.callbacks.onCommitStroke(draft);
  }


  // -------------------------------------------------------------------------
  // pointer handlers
  // -------------------------------------------------------------------------

  private onPointerDown = (e: PointerEvent): void => {
    if (e.pointerType === 'pen') {
      // session-global (see core/palmRejection): survives engine recreation
      // when the host opens another note — a resting palm must stay rejected
      // on the new page too
      notePenActivity(performance.now());
      this.reportPenSeen();
    }
    if (this.activeId !== null && e.pointerId === this.activeId) return; // one stroke per pointer
    if (this.tool !== 'pen' && this.tool !== 'highlighter' && this.tool !== 'eraser' && this.tool !== 'select') {
      // text/shape are handled by the host overlay, not the engine
      return;
    }
    // Palm rejection. 'auto': while a pencil has been seen recently, touch is
    // treated as a palm — the window is refreshed by pen CONTACT and by pen
    // HOVER (moves above the glass), so it stays alive while the pen is in
    // hand on devices that report hover. 'strict': once a pencil has been
    // seen at all, touch NEVER draws — for pencils that don't emit hover
    // events (pre-M2 iPads), where a window heuristic can't tell a resting
    // palm from a deliberate finger. 'off': everything draws.
    // We claim rejected touches anyway (preventDefault) — an unclaimed palm
    // feeds Safari's gesture recognizer, which force-cancels the active
    // PENCIL pointer.
    const touchIsPalm =
      e.pointerType === 'touch' &&
      ((this.palmRejection === 'auto' && palmRejectsTouch(performance.now())) ||
        (this.palmRejection === 'strict' && penSeenThisSession()));
    if (touchIsPalm) {
      e.preventDefault();
      return;
    }

    // Pen-less tablets (Galaxy Tab A7 Lite + capacitive stylus, finger
    // writers) never emit 'pen', so the window above is inert there. The
    // digitizer still tells palm from pen by CONTACT SIZE — see
    // core/palmRejection. Strict adds a crude guarantee for devices whose
    // size reports are unusable: while a stroke is in flight, ANY second
    // touch is a palm (fast-writing handoff is sacrificed there).
    if (e.pointerType === 'touch' && this.palmRejection !== 'off') {
      const contactPx = Math.max(e.width, e.height);
      noteContactSize(contactPx);
      const strictSecond = this.palmRejection === 'strict' && this.activeId !== null;
      if (strictSecond || palmSizedContact(contactPx)) {
        inkCounters.palmSizeReject++;
        e.preventDefault();
        return;
      }
    }

    const pt = this.mapEvent(e);
    if (!pt) return;
    e.preventDefault();

    // Another stroke is still in flight — hand off instead of dropping.
    if (this.activeId !== null) {
      const drawsInk = this.tool === 'pen' || this.tool === 'highlighter';
      if (!drawsInk) return; // eraser/select: a second contact is a gesture
      if (e.pointerType === 'pen') {
        // a second pen contact means the first pen's up was lost — commit
        // what it drew and take over immediately (pens can't multi-touch)
        inkCounters.penTakeover++;
        this.finishActiveStroke();
      } else {
        // touch-on-touch: could be fast handwriting (lift lag) OR the start
        // of a two-finger pan — decide lazily when the old stroke ends
        this.beginPendingHandoff(e, pt);
        return;
      }
    }

    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // Safari occasionally throws on capture for touch; drawing still works
    }
    this.startStroke(e.pointerId, e.pointerType, pt, effectivePressure(e.pressure, e.pointerType), e.timeStamp);
  };

  /** Common stroke-start state (pointerdown + buffered-handoff activation). */
  private startStroke(
    pointerId: number,
    pointerType: string,
    pt: { x: number; y: number },
    pressure: number,
    t: number,
  ): void {
    this.activeId = pointerId;
    this.activePointerType = pointerType;
    // ruler straightening applies to ink strokes only, decided at stroke start
    this.rulerStroke = this.rulerEdge !== null && (this.tool === 'pen' || this.tool === 'highlighter');
    this.samples = [];
    this.pendingRemoved = new Set();
    this.pendingAdded = new Map();
    this.eraseStarted = false;
    this.travelPx = 0;
    this.downAt = performance.now();
    this.strokeT0Ms = this.clock();
    this.lastMid = null;
    this.lastPressure = pressure;
    // wf = the wet dot's width — commit reuses it so the committed dot is
    // the same size as the one just drawn
    this.samples.push({ x: pt.x, y: pt.y, p: pressure, t, wf: this.style.widthFrac });
    if (this.tool === 'eraser' || this.tool === 'select') {
      this.lastErasePt = pt;
      return; // ring drawn on move
    }
    const base = this.style.widthFrac * this.pxPerWidth();
    const w = this.style.kind === 'highlighter' ? base * 4.5 : base;
    drawDot(this.ctx, pt, w, this.style, this.opts.getTransform());
    this.lastWidthPx = w;
  };

  // --- stroke handoff (fast writing vs two-finger pan) -----------------------

  private beginPendingHandoff(e: PointerEvent, pt: { x: number; y: number }): void {
    // never hold two buffered contacts — flush the earlier one (commits its
    // partial travel; ultra-fast writing can land S before W lifts)
    this.commitPendingGesture();
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // ignore — same as direct capture
    }
    this.pending = {
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      pt,
      pressure: effectivePressure(e.pressure, e.pointerType),
      t: e.timeStamp,
      t0Clock: this.clock(),
      moves: [],
      timeout: setTimeout(() => this.resolvePending(false), HANDOFF_TIMEOUT_MS),
    };
  }

  /** The buffered contact completed its own gesture (down → travel → up)
   * while the previous stroke was still active — commit it. Every contact is
   * ink, same rule as the normal up path: dots and short taps commit too
   * (the dot of an "i" travels under 12px — a travel threshold here ate
   * exactly those). */
  private commitPendingGesture(): void {
    const p = this.pending;
    if (!p) return;
    this.pending = null;
    clearTimeout(p.timeout);
    try {
      this.canvas.releasePointerCapture(p.pointerId);
    } catch {
      // pointer already gone
    }
    const pts: InkSample[] = [{ x: p.pt.x, y: p.pt.y, p: p.pressure, t: p.t }];
    let lastP = p.pressure;
    for (const m of p.moves) {
      const pressure = smoothPressure(lastP, effectivePressure(m.pressure, p.pointerType));
      pts.push({ x: m.pt.x, y: m.pt.y, p: pressure, t: m.t });
      lastP = pressure;
    }
    inkCounters.gestureCommit++;
    this.opts.callbacks.onCommitStroke({
      points: pts,
      style: { ...this.style },
      t0Ms: p.t0Clock,
      t1Ms: this.clock(),
    });
  }

  private discardPending(): void {
    if (!this.pending) return;
    clearTimeout(this.pending.timeout);
    try {
      this.canvas.releasePointerCapture(this.pending.pointerId);
    } catch {
      // pointer already gone
    }
    this.pending = null;
  }

  /** The in-flight stroke ended: `commitOld` true → it was fast handwriting,
   * replay the buffered contact as a real stroke; false → pan, drop it. */
  private resolvePending(commitOld: boolean): void {
    const p = this.pending;
    if (!p) return;
    this.pending = null;
    clearTimeout(p.timeout);
    try {
      this.canvas.releasePointerCapture(p.pointerId);
    } catch {
      // pointer already gone
    }
    if (!commitOld) {
      inkCounters.timeoutDrop++;
      return;
    }
    if (this.activeId !== null) this.finishActiveStroke();
    this.startStroke(p.pointerId, p.pointerType, p.pt, p.pressure, p.t);
    for (const m of p.moves) this.applyMove(m.pt, m.pressure, p.pointerType, m.t);
    inkCounters.rollover++;
  }

  /** Commit/flush the in-flight stroke without a pointerup — a new contact
   * took over (pen rollover / confirmed handwriting handoff). */
  private finishActiveStroke(): void {
    const id = this.activeId;
    this.activeId = null;
    this.activePointerType = null;
    if (id !== null) {
      try {
        this.canvas.releasePointerCapture(id);
      } catch {
        // pointer already gone
      }
    }
    this.clearPrediction();
    this.clearRing();
    this.lastErasePt = null;
    if (this.tool === 'eraser') {
      this.flushErase(true, performance.now());
    } else if (this.tool === 'select') {
      clearCanvas(this.canvas);
      this.samples = [];
      this.lastMid = null;
    } else {
      clearCanvas(this.canvas);
      if (this.samples.length > 0) this.commitDraft();
    }
    this.pendingRemoved = new Set();
    this.pendingAdded = new Map();
    this.workingStrokes = null;
    this.workingShapes = null;
    this.workingImages = null;
    this.eraseStarted = false;
  }

  private onPointerMove = (e: PointerEvent): void => {
    // pen hover (no contact) keeps the palm-reject window alive — this runs
    // BEFORE the active-pointer early-return so in-hand pens refresh even
    // while not drawing
    if (e.pointerType === 'pen') {
      notePenActivity(performance.now());
      this.reportPenSeen();
    }
    if (this.pending && e.pointerId === this.pending.pointerId) {
      // buffered handoff contact — record, don't ink (yet)
      const pt = this.mapEvent(e);
      if (pt) this.pending.moves.push({ pt, pressure: e.pressure, t: e.timeStamp });
      return;
    }
    if (this.activeId !== e.pointerId) return;
    const coalesced: PointerEvent[] =
      typeof e.getCoalescedEvents === 'function' && e.getCoalescedEvents().length > 0
        ? e.getCoalescedEvents()
        : [e];

    for (const ce of coalesced) {
      const pt = this.mapEvent(ce);
      if (!pt) continue;
      this.applyMove(pt, ce.pressure, ce.pointerType, ce.timeStamp);
    }

    if (this.tool === 'eraser') {
      this.drawEraseRing();
      return;
    }

    // prediction ahead of the tip (pen only — touch prediction feels wrong);
    // off while the ruler straightens — the tip tracks the edge instead
    if (this.activePointerType === 'pen' && !this.rulerStroke) {
      this.drawPrediction();
    }
  };

  /** One move sample → travel tracking, decimation, width, live paint.
   * Shared by pointermove and buffered-handoff replay. */
  private applyMove(
    pt: { x: number; y: number },
    rawPressure: number,
    pointerType: string,
    timeStamp: number,
  ): void {
    const rect = this.opts.getPageRect();
    if (!rect) return;
    if (this.tool === 'eraser') {
      this.lastErasePt = pt;
      this.handleEraseAt(pt.x, pt.y, timeStamp);
      return;
    }
    const last = this.samples[this.samples.length - 1];
    if (!last) return;
    const dxPx = Math.abs(pt.x - last.x) * rect.width;
    const dyPx = Math.abs(pt.y - last.y) * rect.height;
    const dist = Math.hypot(dxPx, dyPx);
    this.travelPx += dist;
    if (this.tool === 'select') return; // tap-only: track travel, no ink
    if (dist < DECIMATE_MIN_DIST_PX) return;
    const dtMs = Math.max(1, timeStamp - last.t);
    const speed = dist / dtMs;
    const pressure = smoothPressure(this.lastPressure, effectivePressure(rawPressure, pointerType));
    this.lastPressure = pressure;
    // width of THIS segment
    const base = this.style.widthFrac * this.pxPerWidth();
    const w =
      this.style.kind === 'highlighter'
        ? base * 4.5
        : segmentWidthPx({ baseWidthPx: base, pressure, speedPxPerMs: speed, prevPx: this.lastWidthPx, kind: 'pen' });
    // wf: capture THIS segment's live width (the exact value the quad below
    // paints) — commit replays it so pen-up doesn't re-derive thinner widths
    this.samples.push({ x: pt.x, y: pt.y, p: pressure, t: timeStamp, wf: w / this.pxPerWidth() });
    const newMid = { x: (last.x + pt.x) / 2, y: (last.y + pt.y) / 2 };
    // ruler straightening: while every sample hugs the edge, paint a straight
    // preview along it instead of the freehand curve; the first stray sample
    // releases the stroke to freehand (repainted from its samples)
    if (this.rulerStroke && this.rulerEdge) {
      const t = this.opts.getTransform();
      if (projectOnEdge(pt, this.rulerEdge, t.cssW, t.cssH).distPx <= RULER_TOL_PX) {
        this.paintStraightPreview(w);
      } else {
        this.rulerStroke = false;
        this.repaintFreehand();
      }
      this.lastMid = newMid;
      this.lastWidthPx = w;
      return;
    }
    // synchronous paint: smooth quadratic through sample midpoints
    // (curve from lastMid, control = previous raw sample, end = new midpoint)
    const anchor = this.lastMid ?? { x: last.x, y: last.y };
    drawQuadSegment(this.ctx, anchor, last, newMid, w, this.style, this.opts.getTransform());
    this.lastMid = newMid;
    this.lastWidthPx = w;
  }

  /** Clear the live canvas and draw the straightened stroke so far: first
   * sample projected onto the ruler edge → current tip projection. */
  private paintStraightPreview(w: number): void {
    const t = this.opts.getTransform();
    const edge = this.rulerEdge;
    if (!edge) return;
    const a = projectOnEdge(this.samples[0], edge, t.cssW, t.cssH);
    const b = projectOnEdge(this.samples[this.samples.length - 1], edge, t.cssW, t.cssH);
    clearCanvas(this.canvas);
    this.ctx.save();
    this.ctx.globalAlpha = this.style.kind === 'highlighter' ? 0.2 : 1;
    this.ctx.strokeStyle = this.style.color;
    this.ctx.lineCap = 'round';
    this.ctx.lineWidth = Math.max(1, w);
    this.ctx.beginPath();
    this.ctx.moveTo(a.x * t.cssW * t.dpr, a.y * t.cssH * t.dpr);
    this.ctx.lineTo(b.x * t.cssW * t.dpr, b.y * t.cssH * t.dpr);
    this.ctx.stroke();
    this.ctx.restore();
  }

  /** Replay the stroke's samples as a freehand curve (ruler release path). */
  private repaintFreehand(): void {
    clearCanvas(this.canvas);
    this.lastMid = null;
    const t = this.opts.getTransform();
    const base = this.style.widthFrac * this.pxPerWidth();
    const w = this.style.kind === 'highlighter' ? base * 4.5 : base;
    let prev: InkSample | null = null;
    for (const s of this.samples) {
      if (!prev) {
        drawDot(this.ctx, s, w, this.style, t);
        prev = s;
        continue;
      }
      const newMid = { x: (prev.x + s.x) / 2, y: (prev.y + s.y) / 2 };
      const anchor = this.lastMid ?? { x: prev.x, y: prev.y };
      drawQuadSegment(this.ctx, anchor, prev, newMid, w, this.style, t);
      this.lastMid = newMid;
      prev = s;
    }
    this.lastWidthPx = w;
  }

  private drawPrediction(): void {
    const predCtx = this.predCtx;
    const t = this.opts.getTransform();
    if (this.predRect && predCtx) {
      predCtx.clearRect(this.predRect.x, this.predRect.y, this.predRect.w, this.predRect.h);
    }
    this.predRect = null;
    if (!predCtx) return;
    const pred = predictPoint(this.samples, performance.now());
    const lastSample = this.samples[this.samples.length - 1];
    if (!pred || !lastSample || !this.lastWidthPx) return;
    predCtx.save();
    predCtx.globalAlpha = this.style.kind === 'highlighter' ? 0.2 : 0.5;
    predCtx.strokeStyle = this.style.color;
    predCtx.lineCap = 'round';
    predCtx.lineWidth = this.lastWidthPx;
    const ax = lastSample.x * t.cssW * t.dpr;
    const ay = lastSample.y * t.cssH * t.dpr;
    const bx = pred.x * t.cssW * t.dpr;
    const by = pred.y * t.cssH * t.dpr;
    predCtx.beginPath();
    predCtx.moveTo(ax, ay);
    predCtx.lineTo(bx, by);
    predCtx.stroke();
    predCtx.restore();
    const pad = this.lastWidthPx;
    this.predRect = {
      x: Math.min(ax, bx) - pad,
      y: Math.min(ay, by) - pad,
      w: Math.abs(bx - ax) + pad * 2,
      h: Math.abs(by - ay) + pad * 2,
    };
  }

  /** Lazily-cached 2d contexts of the committed layers that eraser holes are
   * punched into — the eraser's visual delta is exactly "everything inside
   * the circle", so a destination-out circle per sample is instant and the
   * throttled host re-render merely confirms it a frame later. */
  private eraseCtxs: CanvasRenderingContext2D[] | null = null;

  private punchEraseHole(xF: number, yF: number): void {
    if (!this.eraseCtxs) {
      const targets = this.opts.eraseTargets ?? [];
      this.eraseCtxs = targets
        .map((c) => c.getContext('2d'))
        .filter((c): c is CanvasRenderingContext2D => c !== null);
    }
    if (this.eraseCtxs.length === 0) return;
    const t = this.opts.getTransform();
    const r = Math.max(8, (ERASER_RADIUS_PX / 1000) * t.cssW * t.dpr) + 1; // + AA pad
    const cx = xF * t.cssW * t.dpr;
    const cy = yF * t.cssH * t.dpr;
    for (const ctx of this.eraseCtxs) {
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private handleEraseAt(xF: number, yF: number, now: number): void {
    if (!this.strokeProvider) return;
    this.punchEraseHole(xF, yF);
    if (!this.eraseStarted) {
      this.eraseStarted = true;
      this.workingStrokes = [...this.strokeProvider()];
      this.workingShapes = this.shapeProvider ? [...this.shapeProvider()] : null;
      this.workingImages = this.imageProvider ? [...this.imageProvider()] : null;
      this.opts.callbacks.onEraseStart();
    }
    const update = eraseAtPoint(this.workingStrokes ?? [], xF, yF, ERASER_RADIUS_PX, this.aspect);
    if (update.removedIds.length === 0 && update.added.length === 0) {
      // strokes untouched — shapes are erased atomically (no splitting)
      if (this.workingShapes && this.workingShapes.length > 0) {
        const shapeId = findShapeAt(this.workingShapes, xF, yF, ERASER_RADIUS_PX, this.aspect);
        if (shapeId) {
          this.workingShapes = this.workingShapes.filter((s) => s.id !== shapeId);
          this.pendingRemoved.add(shapeId);
          this.flushErase(false, now);
          return;
        }
      }
      // images erase whole too — one touch deletes the element
      if (this.workingImages && this.workingImages.length > 0) {
        const img = findImageAt(this.workingImages, xF, yF, this.aspect);
        if (img) {
          this.workingImages = this.workingImages.filter((i) => i.id !== img.id);
          this.pendingRemoved.add(img.id);
          this.flushErase(false, now);
        }
      }
      return;
    }
    // apply to the working copy first so every sample sees fresh geometry
    const dead = new Set(update.removedIds);
    this.workingStrokes = [
      ...this.workingStrokes!.filter((s) => !dead.has(s.id)),
      ...update.added,
    ];
    for (const id of update.removedIds) {
      this.pendingRemoved.add(id);
      this.pendingAdded.delete(id);
    }
    for (const piece of update.added) this.pendingAdded.set(piece.id, piece);
    this.flushErase(false, now);
  }

  private drawEraseRing(): void {
    const t = this.opts.getTransform();
    const last = this.lastErasePt ?? this.samples[this.samples.length - 1];
    if (!last) return;
    if (!this.ringEl) {
      const parent = this.canvas.parentElement;
      if (!parent) return;
      const el = document.createElement('div');
      el.style.cssText =
        'position:absolute;left:0;top:0;border:1.5px solid rgba(100,116,139,0.7);' +
        'border-radius:50%;pointer-events:none;transform:translate(-100px,-100px);z-index:5';
      parent.appendChild(el);
      this.ringEl = el;
    }
    const r = Math.max(8, (ERASER_RADIUS_PX / 1000) * t.cssW);
    const el = this.ringEl;
    el.style.width = `${Math.round(2 * r)}px`;
    el.style.height = `${Math.round(2 * r)}px`;
    el.style.display = 'block';
    el.style.transform = `translate(${last.x * t.cssW}px, ${last.y * t.cssH}px) translate(-50%, -50%)`;
  }

  private flushErase(final: boolean, now: number): void {
    if (this.pendingRemoved.size === 0 && this.pendingAdded.size === 0) return;
    // throttle progressive notifications to ~60Hz; always flush at pointer-up
    if (!final && now - this.eraseNotifiedAt < 16) return;
    this.eraseNotifiedAt = now;
    this.opts.callbacks.onErase({
      removedIds: [...this.pendingRemoved],
      added: [...this.pendingAdded.values()],
    });
    this.pendingRemoved = new Set();
    this.pendingAdded = new Map();
  }

  private onPointerUp = (e: PointerEvent): void => {
    if (this.pending && e.pointerId === this.pending.pointerId) {
      // buffered contact finished its own gesture before the old stroke
      // ended — real fast writing commits; a travel-less graze is dropped
      this.commitPendingGesture();
      return;
    }
    if (this.activeId === e.pointerId) {
      this.onActivePointerUp(e);
      // the lift that ended the previous stroke releases a buffered contact
      if (this.pending) this.resolvePending(true);
    }
  };

  private onActivePointerUp = (e: PointerEvent): void => {
    if (this.activeId !== e.pointerId) return;
    const rect = this.opts.getPageRect();
    const pt = this.mapEvent(e);
    this.activeId = null;
    this.activePointerType = null;
    try {
      this.canvas.releasePointerCapture(e.pointerId);
    } catch {
      // pointer already gone
    }
    this.clearPrediction();
    this.clearRing();
    if (this.tool === 'eraser') {
      // a tap with the eraser erases the stroke under it
      if (pt && this.pendingRemoved.size === 0 && this.pendingAdded.size === 0 && this.strokeProvider) {
        this.handleEraseAt(pt.x, pt.y, performance.now());
      }
      this.flushErase(true, performance.now());
      this.pendingRemoved = new Set();
      this.pendingAdded = new Map();
      this.eraseStarted = false;
      this.workingStrokes = null;
      this.workingShapes = null;
      this.workingImages = null;
      return;
    }
    clearCanvas(this.canvas);
    if (!rect || !pt || this.samples.length === 0) return;
    const duration = performance.now() - this.downAt;
    const isTap = duration < TAP_MAX_DURATION_MS && this.travelPx < TAP_MAX_TRAVEL_PX;

    if (this.tool === 'select') {
      // taps select / seek; drags do nothing (v1)
      if (isTap) this.opts.callbacks.onTap(pt.x, pt.y);
      this.samples = [];
      this.lastMid = null;
      return;
    }

    // pen/highlighter: EVERY contact is ink — dots commit too (handwriting!)
    inkCounters.normalUp++;
    if (this.samples.length < 2) {
      this.commitDraft();
      return;
    }
    this.commitDraft();
  };

  private onPointerCancel = (e: PointerEvent): void => {
    if (this.pending && e.pointerId === this.pending.pointerId) {
      // same judgment as an up: travelled gesture commits, graze drops
      this.commitPendingGesture();
      return;
    }
    if (this.activeId === e.pointerId) {
      this.onActivePointerCancel(e);
      // iOS may cancel the previous touch right as the next lands
      if (this.pending) this.resolvePending(true);
    }
  };

  private onActivePointerCancel = (e: PointerEvent): void => {
    if (this.activeId !== e.pointerId) return;
    const wasPen = this.activePointerType === 'pen';
    this.activeId = null;
    this.activePointerType = null;
    try {
      this.canvas.releasePointerCapture(e.pointerId);
    } catch {
      // pointer already gone
    }
    this.clearPrediction();
    this.clearRing();
    // iOS fires pointercancel when a palm lands mid-word (Safari's gesture
    // recognizer hijacks the multi-contact). With ink already drawn, COMMIT
    // the partial stroke — discarding loses user text. Pen needs only one
    // move: a cancelled pen stroke at the next word's start has barely any
    // travel yet, and dropping it loses the whole word.
    const enoughInk =
      this.tool !== 'eraser' &&
      this.samples.length >= 2 &&
      (wasPen || this.travelPx > CANCEL_COMMIT_TRAVEL_PX);
    if (enoughInk) {
      inkCounters.cancelCommit++;
      clearCanvas(this.canvas);
      this.commitDraft();
      return;
    }
    inkCounters.cancelDrop++;
    this.cancelActive();
  };

  private clearRing(): void {
    if (this.ringEl) this.ringEl.style.display = 'none';
  }

  private onLostCapture = (e: PointerEvent): void => {
    if (this.activeId === e.pointerId) this.onPointerCancel(e);
  };

  private cancelActive(): void {
    // NOTE: a buffered handoff contact is NOT discarded here — it belongs to
    // a different, still-down pointer and is resolved by its own up/cancel/
    // timeout. iOS cancels the active touch when a second finger lands fast;
    // discarding the buffered letter here was losing it in the same event.
    if (this.activeId === null) {
      // still clean scratch state when called outside an active stroke
      this.samples = [];
      this.lastMid = null;
      this.predRect = null;
      this.clearRing();
      this.lastErasePt = null;
      this.eraseStarted = false;
      return;
    }
    const wasEraser = this.tool === 'eraser';
    this.activeId = null;
    this.activePointerType = null;
    this.samples = [];
    this.lastMid = null;
    this.predRect = null;
    this.clearRing();
    this.lastErasePt = null;
    this.eraseStarted = false;
    clearCanvas(this.canvas);
    if (wasEraser) this.flushErase(true, performance.now());
    this.pendingRemoved = new Set();
    this.pendingAdded = new Map();
    this.workingStrokes = null;
    this.workingShapes = null;
    this.workingImages = null;
    this.opts.callbacks.onCancel();
  }

  /** Host re-renders committed layers; engine clears its own scratch state. */
  invalidate(): void {
    this.clearPrediction();
    this.clearRing();
  }

  attach(): () => void {
    if (this.detach) return this.detach;
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('pointercancel', this.onPointerCancel);
    this.canvas.addEventListener('lostpointercapture', this.onLostCapture);
    // Claim all touch on the live canvas (non-passive): with only
    // touch-action:none, iPadOS Safari still runs its gesture recognizer on a
    // palm + pencil contact and force-cancels the PENCIL pointer right as the
    // next word starts — the "fast pencil writing loses words" bug.
    // preventDefault marks the touches as owned by the page. Pointer events
    // (drawing, two-finger pan) are unaffected by this.
    const claimTouch = (e: TouchEvent) => e.preventDefault();
    this.canvas.addEventListener('touchstart', claimTouch, { passive: false });
    this.canvas.addEventListener('touchmove', claimTouch, { passive: false });
    this.canvas.addEventListener('touchend', claimTouch, { passive: false });
    this.detach = () => {
      this.canvas.removeEventListener('pointerdown', this.onPointerDown);
      this.canvas.removeEventListener('pointermove', this.onPointerMove);
      this.canvas.removeEventListener('pointerup', this.onPointerUp);
      this.canvas.removeEventListener('pointercancel', this.onPointerCancel);
      this.canvas.removeEventListener('lostpointercapture', this.onLostCapture);
      this.canvas.removeEventListener('touchstart', claimTouch);
      this.canvas.removeEventListener('touchmove', claimTouch);
      this.canvas.removeEventListener('touchend', claimTouch);
    };
    return this.detach;
  }

  destroy(): void {
    this.discardPending();
    this.ringEl?.remove();
    this.ringEl = null;
    this.detach?.();
    this.detach = null;
  }
}
