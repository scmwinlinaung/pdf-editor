import {
  RULER_TOL_PX,
  effectivePressure,
  eraseAtPoint,
  findShapeAt,
  predictPoint,
  projectOnEdge,
  segmentWidthPx,
  smoothPressure
} from "./chunk-XE2K2QRU.js";

// src/web/renderer.ts
var HIGHLIGHTER_ALPHA = 0.4;
function sizeCanvas(canvas, cssW, cssH, dpr) {
  const w = Math.max(1, Math.ceil(cssW * dpr));
  const h = Math.max(1, Math.ceil(cssH * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  canvas.style.width = `${Math.round(cssW)}px`;
  canvas.style.height = `${Math.round(cssH)}px`;
}
function clearCanvas(canvas) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
}
function fx(x, t) {
  return x * t.cssW * t.dpr;
}
function fy(y, t) {
  return y * t.cssH * t.dpr;
}
function widthPx(widthFrac, t) {
  return Math.max(1, widthFrac * t.cssW * t.dpr);
}
function applyStyle(ctx, color, kind) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.globalAlpha = kind === "highlighter" ? HIGHLIGHTER_ALPHA : 1;
}
function drawQuadSegment(ctx, p0, c, p1, widthBackingPx, style, t) {
  applyStyle(ctx, style.color, style.kind);
  ctx.lineWidth = widthBackingPx;
  ctx.beginPath();
  ctx.moveTo(fx(p0.x, t), fy(p0.y, t));
  ctx.quadraticCurveTo(fx(c.x, t), fy(c.y, t), fx(p1.x, t), fy(p1.y, t));
  ctx.stroke();
}
function drawDot(ctx, p, widthBackingPx, style, t) {
  applyStyle(ctx, style.color, style.kind);
  ctx.globalAlpha = style.kind === "highlighter" ? HIGHLIGHTER_ALPHA : 1;
  ctx.beginPath();
  ctx.arc(fx(p.x, t), fy(p.y, t), widthBackingPx / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}
function renderStroke(ctx, stroke, t) {
  const pts = stroke.points;
  if (pts.length === 0) return;
  applyStyle(ctx, stroke.color, stroke.kind);
  const base = widthPx(stroke.widthFrac, t);
  if (pts.length === 1) {
    ctx.globalAlpha = stroke.kind === "highlighter" ? HIGHLIGHTER_ALPHA : 1;
    ctx.beginPath();
    const w = stroke.widths?.[0] != null ? widthPx(stroke.widths[0], t) : base;
    ctx.arc(fx(pts[0].x, t), fy(pts[0].y, t), w / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    return;
  }
  for (let i = 1; i < pts.length; i++) {
    ctx.lineWidth = stroke.widths?.[i] != null ? widthPx(stroke.widths[i], t) : base;
    ctx.beginPath();
    ctx.moveTo(fx(pts[i - 1].x, t), fy(pts[i - 1].y, t));
    ctx.lineTo(fx(pts[i].x, t), fy(pts[i].y, t));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
function renderShape(ctx, shape, t) {
  ctx.save();
  ctx.strokeStyle = shape.color;
  ctx.fillStyle = shape.fill ?? shape.color;
  ctx.lineWidth = widthPx(shape.widthFrac, t);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const x0 = fx(shape.x0, t);
  const y0 = fy(shape.y0, t);
  const x1 = fx(shape.x1, t);
  const y1 = fy(shape.y1, t);
  ctx.beginPath();
  if (shape.kind === "line") {
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  } else if (shape.kind === "rect") {
    const x = Math.min(x0, x1);
    const y = Math.min(y0, y1);
    const w = Math.abs(x1 - x0);
    const h = Math.abs(y1 - y0);
    if (shape.fill) ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);
  } else {
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    ctx.ellipse(cx, cy, Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2, 0, 0, Math.PI * 2);
    if (shape.fill) ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
function renderCommittedInk(ctx, strokes, shapes, t) {
  ctx.clearRect(0, 0, t.cssW * t.dpr, t.cssH * t.dpr);
  for (const stroke of strokes) {
    if (stroke.kind === "pen") renderStroke(ctx, stroke, t);
  }
  for (const shape of shapes) renderShape(ctx, shape, t);
  ctx.globalAlpha = 1;
}
function renderCommittedHighlight(ctx, strokes, t) {
  ctx.clearRect(0, 0, t.cssW * t.dpr, t.cssH * t.dpr);
  ctx.globalAlpha = HIGHLIGHTER_ALPHA;
  for (const stroke of strokes) {
    if (stroke.kind === "highlighter") renderStroke(ctx, stroke, t);
  }
  ctx.globalAlpha = 1;
}
function drawRuledLines(ctx, cssW, cssH, dpr) {
  const spacing = cssW * 0.043 * dpr;
  ctx.save();
  ctx.strokeStyle = "#dde3ec";
  ctx.lineWidth = Math.max(1, dpr);
  ctx.beginPath();
  for (let y = spacing; y < cssH * dpr; y += spacing) {
    ctx.moveTo(0, Math.round(y) + 0.5);
    ctx.lineTo(cssW * dpr, Math.round(y) + 0.5);
  }
  ctx.stroke();
  ctx.restore();
}

// src/web/engine.ts
var TAP_MAX_DURATION_MS = 300;
var TAP_MAX_TRAVEL_PX = 9;
var DECIMATE_MIN_DIST_PX = 1.2;
var ERASER_RADIUS_PX = 18;
var CANCEL_COMMIT_TRAVEL_PX = 12;
var HANDOFF_TIMEOUT_MS = 400;
var inkCounters = {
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
  penTakeover: 0
};
var InkEngine = class {
  constructor(opts) {
    this.tool = "pen";
    this.style = { kind: "pen", color: "#1f2937", widthFrac: 4e-3 };
    this.palmRejection = "auto";
    this.strokeProvider = null;
    this.shapeProvider = null;
    this.detach = null;
    this.activeId = null;
    this.activePointerType = null;
    /** sticky: a pen was seen this session — touch stops drawing entirely */
    this.hasPen = false;
    this.samples = [];
    this.lastWidthPx = 0;
    this.lastPressure = 0.5;
    this.downAt = 0;
    this.travelPx = 0;
    /** last curve anchor (fractions) — quadratic segments start here */
    this.lastMid = null;
    this.eraseNotifiedAt = 0;
    this.eraseStarted = false;
    /** unflushed pixel-erase delta (pieces may be re-split within a drag) */
    this.pendingRemoved = /* @__PURE__ */ new Set();
    this.pendingAdded = /* @__PURE__ */ new Map();
    /** authoritative stroke list for the active eraser drag — every sample
     * sees fresh geometry (the host applies flushed deltas asynchronously) */
    this.workingStrokes = null;
    /** same for shapes (atomic removal only) */
    this.workingShapes = null;
    /** eraser tip position — ink samples aren't pushed while erasing, so the
     * ring needs its own tracker or it freezes at the touch-down point */
    this.lastErasePt = null;
    // prediction bookkeeping (own canvas — never overlaps real ink)
    this.predRect = null;
    this.strokeT0Ms = 0;
    /** ruler straightedge (drawing edge in fractions) — strokes hugging it straighten */
    this.rulerEdge = null;
    /** the active stroke is being straightened along the ruler */
    this.rulerStroke = false;
    // eraser ring bookkeeping
    /** eraser ring as a DOM element — canvas clear/redraw cycles ghost on
     * Safari's desynchronized compositing; a transformed div cannot */
    this.ringEl = null;
    /**
     * Lazy stroke handoff. Writing fast (e.g. the W in "AWS"), iPadOS Safari
     * delivers the next contact's pointerdown BEFORE the previous pointerup —
     * the old code dropped that stroke entirely. Instead: hold the new contact
     * briefly; if the old stroke lifts right away it was fast handwriting →
     * replay the buffered contact as a real stroke; if it keeps going it was a
     * two-finger pan → discard the buffered contact (pan keeps working).
     */
    this.pending = null;
    // -------------------------------------------------------------------------
    // pointer handlers
    // -------------------------------------------------------------------------
    this.onPointerDown = (e) => {
      if (e.pointerType === "pen") this.hasPen = true;
      if (this.activeId !== null && e.pointerId === this.activeId) return;
      if (this.tool !== "pen" && this.tool !== "highlighter" && this.tool !== "eraser" && this.tool !== "select") {
        return;
      }
      if (this.palmRejection === "auto" && this.hasPen && e.pointerType === "touch") {
        e.preventDefault();
        return;
      }
      const pt = this.mapEvent(e);
      if (!pt) return;
      e.preventDefault();
      if (this.activeId !== null) {
        const drawsInk = this.tool === "pen" || this.tool === "highlighter";
        if (!drawsInk) return;
        if (e.pointerType === "pen") {
          inkCounters.penTakeover++;
          this.finishActiveStroke();
        } else {
          this.beginPendingHandoff(e, pt);
          return;
        }
      }
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch {
      }
      this.startStroke(e.pointerId, e.pointerType, pt, effectivePressure(e.pressure, e.pointerType), e.timeStamp);
    };
    this.onPointerMove = (e) => {
      if (this.pending && e.pointerId === this.pending.pointerId) {
        const pt = this.mapEvent(e);
        if (pt) this.pending.moves.push({ pt, pressure: e.pressure, t: e.timeStamp });
        return;
      }
      if (this.activeId !== e.pointerId) return;
      const coalesced = typeof e.getCoalescedEvents === "function" && e.getCoalescedEvents().length > 0 ? e.getCoalescedEvents() : [e];
      for (const ce of coalesced) {
        const pt = this.mapEvent(ce);
        if (!pt) continue;
        this.applyMove(pt, ce.pressure, ce.pointerType, ce.timeStamp);
      }
      if (this.tool === "eraser") {
        this.drawEraseRing();
        return;
      }
      if (this.activePointerType === "pen" && !this.rulerStroke) {
        this.drawPrediction();
      }
    };
    /** Lazily-cached 2d contexts of the committed layers that eraser holes are
     * punched into — the eraser's visual delta is exactly "everything inside
     * the circle", so a destination-out circle per sample is instant and the
     * throttled host re-render merely confirms it a frame later. */
    this.eraseCtxs = null;
    this.onPointerUp = (e) => {
      if (this.pending && e.pointerId === this.pending.pointerId) {
        this.commitPendingGesture();
        return;
      }
      if (this.activeId === e.pointerId) {
        this.onActivePointerUp(e);
        if (this.pending) this.resolvePending(true);
      }
    };
    this.onActivePointerUp = (e) => {
      if (this.activeId !== e.pointerId) return;
      const rect = this.opts.getPageRect();
      const pt = this.mapEvent(e);
      this.activeId = null;
      this.activePointerType = null;
      try {
        this.canvas.releasePointerCapture(e.pointerId);
      } catch {
      }
      this.clearPrediction();
      this.clearRing();
      if (this.tool === "eraser") {
        if (pt && this.pendingRemoved.size === 0 && this.pendingAdded.size === 0 && this.strokeProvider) {
          this.handleEraseAt(pt.x, pt.y, performance.now());
        }
        this.flushErase(true, performance.now());
        this.pendingRemoved = /* @__PURE__ */ new Set();
        this.pendingAdded = /* @__PURE__ */ new Map();
        this.eraseStarted = false;
        this.workingStrokes = null;
        this.workingShapes = null;
        return;
      }
      clearCanvas(this.canvas);
      if (!rect || !pt || this.samples.length === 0) return;
      const duration = performance.now() - this.downAt;
      const isTap = duration < TAP_MAX_DURATION_MS && this.travelPx < TAP_MAX_TRAVEL_PX;
      if (this.tool === "select") {
        if (isTap) this.opts.callbacks.onTap(pt.x, pt.y);
        this.samples = [];
        this.lastMid = null;
        return;
      }
      inkCounters.normalUp++;
      if (this.samples.length < 2) {
        this.commitDraft();
        return;
      }
      this.commitDraft();
    };
    this.onPointerCancel = (e) => {
      if (this.pending && e.pointerId === this.pending.pointerId) {
        this.commitPendingGesture();
        return;
      }
      if (this.activeId === e.pointerId) {
        this.onActivePointerCancel(e);
        if (this.pending) this.resolvePending(true);
      }
    };
    this.onActivePointerCancel = (e) => {
      if (this.activeId !== e.pointerId) return;
      const wasPen = this.activePointerType === "pen";
      this.activeId = null;
      this.activePointerType = null;
      try {
        this.canvas.releasePointerCapture(e.pointerId);
      } catch {
      }
      this.clearPrediction();
      this.clearRing();
      const enoughInk = this.tool !== "eraser" && this.samples.length >= 2 && (wasPen || this.travelPx > CANCEL_COMMIT_TRAVEL_PX);
      if (enoughInk) {
        inkCounters.cancelCommit++;
        clearCanvas(this.canvas);
        this.commitDraft();
        return;
      }
      inkCounters.cancelDrop++;
      this.cancelActive();
    };
    this.onLostCapture = (e) => {
      if (this.activeId === e.pointerId) this.onPointerCancel(e);
    };
    this.opts = opts;
    this.canvas = opts.liveCanvas;
    this.ctx = this.canvas.getContext("2d", { desynchronized: true });
    this.predCanvas = opts.predCanvas ?? null;
    this.predCtx = this.predCanvas ? this.predCanvas.getContext("2d", { desynchronized: true }) : null;
    this.aspect = opts.pageAspect;
  }
  /** Page aspect changes per page (underlay pages) — update anytime. */
  setAspect(aspect) {
    this.aspect = aspect;
  }
  setTool(tool) {
    if (tool !== this.tool) {
      this.cancelActive();
      this.tool = tool;
      this.canvas.style.cursor = tool === "eraser" ? "crosshair" : tool === "select" ? "default" : "crosshair";
    }
  }
  setStyle(style) {
    this.style = style;
  }
  setPalmRejection(mode) {
    this.palmRejection = mode;
  }
  /** Ruler straightedge (fraction endpoints of the drawing edge); null = off. */
  setRuler(edge) {
    this.rulerEdge = edge;
  }
  setClock(fn) {
    this.opts.clock = fn;
  }
  setStrokeProvider(fn) {
    this.strokeProvider = fn;
  }
  setShapeProvider(fn) {
    this.shapeProvider = fn;
  }
  clock() {
    return this.opts.clock ? this.opts.clock() : performance.now();
  }
  pxPerWidth() {
    return this.opts.getTransform().cssW * this.opts.getTransform().dpr;
  }
  mapEvent(e) {
    const rect = this.opts.getPageRect();
    if (!rect || rect.width <= 0) return null;
    return {
      x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height))
    };
  }
  clearPrediction() {
    if (this.predRect && this.predCtx) {
      this.predCtx.clearRect(this.predRect.x, this.predRect.y, this.predRect.w, this.predRect.h);
    }
    this.predRect = null;
  }
  commitDraft() {
    const draft = {
      points: this.samples,
      style: { ...this.style },
      t0Ms: this.strokeT0Ms,
      t1Ms: this.clock()
    };
    this.samples = [];
    this.lastMid = null;
    this.lastWidthPx = 0;
    this.opts.callbacks.onCommitStroke(draft);
  }
  /** Common stroke-start state (pointerdown + buffered-handoff activation). */
  startStroke(pointerId, pointerType, pt, pressure, t) {
    this.activeId = pointerId;
    this.activePointerType = pointerType;
    this.rulerStroke = this.rulerEdge !== null && (this.tool === "pen" || this.tool === "highlighter");
    this.samples = [];
    this.pendingRemoved = /* @__PURE__ */ new Set();
    this.pendingAdded = /* @__PURE__ */ new Map();
    this.eraseStarted = false;
    this.travelPx = 0;
    this.downAt = performance.now();
    this.strokeT0Ms = this.clock();
    this.lastMid = null;
    this.lastPressure = pressure;
    this.samples.push({ x: pt.x, y: pt.y, p: pressure, t });
    if (this.tool === "eraser" || this.tool === "select") {
      this.lastErasePt = pt;
      return;
    }
    const base = this.style.widthFrac * this.pxPerWidth();
    const w = this.style.kind === "highlighter" ? base * 4.5 : base;
    drawDot(this.ctx, pt, w, this.style, this.opts.getTransform());
    this.lastWidthPx = w;
  }
  // --- stroke handoff (fast writing vs two-finger pan) -----------------------
  beginPendingHandoff(e, pt) {
    this.commitPendingGesture();
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
    }
    this.pending = {
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      pt,
      pressure: effectivePressure(e.pressure, e.pointerType),
      t: e.timeStamp,
      t0Clock: this.clock(),
      moves: [],
      timeout: setTimeout(() => this.resolvePending(false), HANDOFF_TIMEOUT_MS)
    };
  }
  /** The buffered contact completed its own gesture (down → travel → up)
   * while the previous stroke was still active — commit it. Every contact is
   * ink, same rule as the normal up path: dots and short taps commit too
   * (the dot of an "i" travels under 12px — a travel threshold here ate
   * exactly those). */
  commitPendingGesture() {
    const p = this.pending;
    if (!p) return;
    this.pending = null;
    clearTimeout(p.timeout);
    try {
      this.canvas.releasePointerCapture(p.pointerId);
    } catch {
    }
    const pts = [{ x: p.pt.x, y: p.pt.y, p: p.pressure, t: p.t }];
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
      t1Ms: this.clock()
    });
  }
  discardPending() {
    if (!this.pending) return;
    clearTimeout(this.pending.timeout);
    try {
      this.canvas.releasePointerCapture(this.pending.pointerId);
    } catch {
    }
    this.pending = null;
  }
  /** The in-flight stroke ended: `commitOld` true → it was fast handwriting,
   * replay the buffered contact as a real stroke; false → pan, drop it. */
  resolvePending(commitOld) {
    const p = this.pending;
    if (!p) return;
    this.pending = null;
    clearTimeout(p.timeout);
    try {
      this.canvas.releasePointerCapture(p.pointerId);
    } catch {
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
  finishActiveStroke() {
    const id = this.activeId;
    this.activeId = null;
    this.activePointerType = null;
    if (id !== null) {
      try {
        this.canvas.releasePointerCapture(id);
      } catch {
      }
    }
    this.clearPrediction();
    this.clearRing();
    this.lastErasePt = null;
    if (this.tool === "eraser") {
      this.flushErase(true, performance.now());
    } else if (this.tool === "select") {
      clearCanvas(this.canvas);
      this.samples = [];
      this.lastMid = null;
    } else {
      clearCanvas(this.canvas);
      if (this.samples.length > 0) this.commitDraft();
    }
    this.pendingRemoved = /* @__PURE__ */ new Set();
    this.pendingAdded = /* @__PURE__ */ new Map();
    this.workingStrokes = null;
    this.workingShapes = null;
    this.eraseStarted = false;
  }
  /** One move sample → travel tracking, decimation, width, live paint.
   * Shared by pointermove and buffered-handoff replay. */
  applyMove(pt, rawPressure, pointerType, timeStamp) {
    const rect = this.opts.getPageRect();
    if (!rect) return;
    if (this.tool === "eraser") {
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
    if (this.tool === "select") return;
    if (dist < DECIMATE_MIN_DIST_PX) return;
    const dtMs = Math.max(1, timeStamp - last.t);
    const speed = dist / dtMs;
    const pressure = smoothPressure(this.lastPressure, effectivePressure(rawPressure, pointerType));
    this.lastPressure = pressure;
    this.samples.push({ x: pt.x, y: pt.y, p: pressure, t: timeStamp });
    const base = this.style.widthFrac * this.pxPerWidth();
    const w = this.style.kind === "highlighter" ? base * 4.5 : segmentWidthPx({ baseWidthPx: base, pressure, speedPxPerMs: speed, prevPx: this.lastWidthPx, kind: "pen" });
    const newMid = { x: (last.x + pt.x) / 2, y: (last.y + pt.y) / 2 };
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
    const anchor = this.lastMid ?? { x: last.x, y: last.y };
    drawQuadSegment(this.ctx, anchor, last, newMid, w, this.style, this.opts.getTransform());
    this.lastMid = newMid;
    this.lastWidthPx = w;
  }
  /** Clear the live canvas and draw the straightened stroke so far: first
   * sample projected onto the ruler edge → current tip projection. */
  paintStraightPreview(w) {
    const t = this.opts.getTransform();
    const edge = this.rulerEdge;
    if (!edge) return;
    const a = projectOnEdge(this.samples[0], edge, t.cssW, t.cssH);
    const b = projectOnEdge(this.samples[this.samples.length - 1], edge, t.cssW, t.cssH);
    clearCanvas(this.canvas);
    this.ctx.save();
    this.ctx.globalAlpha = this.style.kind === "highlighter" ? 0.2 : 1;
    this.ctx.strokeStyle = this.style.color;
    this.ctx.lineCap = "round";
    this.ctx.lineWidth = Math.max(1, w);
    this.ctx.beginPath();
    this.ctx.moveTo(a.x * t.cssW * t.dpr, a.y * t.cssH * t.dpr);
    this.ctx.lineTo(b.x * t.cssW * t.dpr, b.y * t.cssH * t.dpr);
    this.ctx.stroke();
    this.ctx.restore();
  }
  /** Replay the stroke's samples as a freehand curve (ruler release path). */
  repaintFreehand() {
    clearCanvas(this.canvas);
    this.lastMid = null;
    const t = this.opts.getTransform();
    const base = this.style.widthFrac * this.pxPerWidth();
    const w = this.style.kind === "highlighter" ? base * 4.5 : base;
    let prev = null;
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
  drawPrediction() {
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
    predCtx.globalAlpha = this.style.kind === "highlighter" ? 0.2 : 0.5;
    predCtx.strokeStyle = this.style.color;
    predCtx.lineCap = "round";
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
      h: Math.abs(by - ay) + pad * 2
    };
  }
  punchEraseHole(xF, yF) {
    if (!this.eraseCtxs) {
      const targets = this.opts.eraseTargets ?? [];
      this.eraseCtxs = targets.map((c) => c.getContext("2d")).filter((c) => c !== null);
    }
    if (this.eraseCtxs.length === 0) return;
    const t = this.opts.getTransform();
    const r = Math.max(8, ERASER_RADIUS_PX / 1e3 * t.cssW * t.dpr) + 1;
    const cx = xF * t.cssW * t.dpr;
    const cy = yF * t.cssH * t.dpr;
    for (const ctx of this.eraseCtxs) {
      ctx.save();
      ctx.globalCompositeOperation = "destination-out";
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  handleEraseAt(xF, yF, now) {
    if (!this.strokeProvider) return;
    this.punchEraseHole(xF, yF);
    if (!this.eraseStarted) {
      this.eraseStarted = true;
      this.workingStrokes = [...this.strokeProvider()];
      this.workingShapes = this.shapeProvider ? [...this.shapeProvider()] : null;
      this.opts.callbacks.onEraseStart();
    }
    const update = eraseAtPoint(this.workingStrokes ?? [], xF, yF, ERASER_RADIUS_PX, this.aspect);
    if (update.removedIds.length === 0 && update.added.length === 0) {
      if (this.workingShapes && this.workingShapes.length > 0) {
        const shapeId = findShapeAt(this.workingShapes, xF, yF, ERASER_RADIUS_PX, this.aspect);
        if (shapeId) {
          this.workingShapes = this.workingShapes.filter((s) => s.id !== shapeId);
          this.pendingRemoved.add(shapeId);
          this.flushErase(false, now);
        }
      }
      return;
    }
    const dead = new Set(update.removedIds);
    this.workingStrokes = [
      ...this.workingStrokes.filter((s) => !dead.has(s.id)),
      ...update.added
    ];
    for (const id of update.removedIds) {
      this.pendingRemoved.add(id);
      this.pendingAdded.delete(id);
    }
    for (const piece of update.added) this.pendingAdded.set(piece.id, piece);
    this.flushErase(false, now);
  }
  drawEraseRing() {
    const t = this.opts.getTransform();
    const last = this.lastErasePt ?? this.samples[this.samples.length - 1];
    if (!last) return;
    if (!this.ringEl) {
      const parent = this.canvas.parentElement;
      if (!parent) return;
      const el2 = document.createElement("div");
      el2.style.cssText = "position:absolute;left:0;top:0;border:1.5px solid rgba(100,116,139,0.7);border-radius:50%;pointer-events:none;transform:translate(-100px,-100px);z-index:5";
      parent.appendChild(el2);
      this.ringEl = el2;
    }
    const r = Math.max(8, ERASER_RADIUS_PX / 1e3 * t.cssW);
    const el = this.ringEl;
    el.style.width = `${Math.round(2 * r)}px`;
    el.style.height = `${Math.round(2 * r)}px`;
    el.style.display = "block";
    el.style.transform = `translate(${last.x * t.cssW}px, ${last.y * t.cssH}px) translate(-50%, -50%)`;
  }
  flushErase(final, now) {
    if (this.pendingRemoved.size === 0 && this.pendingAdded.size === 0) return;
    if (!final && now - this.eraseNotifiedAt < 16) return;
    this.eraseNotifiedAt = now;
    this.opts.callbacks.onErase({
      removedIds: [...this.pendingRemoved],
      added: [...this.pendingAdded.values()]
    });
    this.pendingRemoved = /* @__PURE__ */ new Set();
    this.pendingAdded = /* @__PURE__ */ new Map();
  }
  clearRing() {
    if (this.ringEl) this.ringEl.style.display = "none";
  }
  cancelActive() {
    if (this.activeId === null) {
      this.samples = [];
      this.lastMid = null;
      this.predRect = null;
      this.clearRing();
      this.lastErasePt = null;
      this.eraseStarted = false;
      return;
    }
    const wasEraser = this.tool === "eraser";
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
    this.pendingRemoved = /* @__PURE__ */ new Set();
    this.pendingAdded = /* @__PURE__ */ new Map();
    this.workingStrokes = null;
    this.workingShapes = null;
    this.opts.callbacks.onCancel();
  }
  /** Host re-renders committed layers; engine clears its own scratch state. */
  invalidate() {
    this.clearPrediction();
    this.clearRing();
  }
  attach() {
    if (this.detach) return this.detach;
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    this.canvas.addEventListener("pointermove", this.onPointerMove);
    this.canvas.addEventListener("pointerup", this.onPointerUp);
    this.canvas.addEventListener("pointercancel", this.onPointerCancel);
    this.canvas.addEventListener("lostpointercapture", this.onLostCapture);
    const claimTouch = (e) => e.preventDefault();
    this.canvas.addEventListener("touchstart", claimTouch, { passive: false });
    this.canvas.addEventListener("touchmove", claimTouch, { passive: false });
    this.canvas.addEventListener("touchend", claimTouch, { passive: false });
    this.detach = () => {
      this.canvas.removeEventListener("pointerdown", this.onPointerDown);
      this.canvas.removeEventListener("pointermove", this.onPointerMove);
      this.canvas.removeEventListener("pointerup", this.onPointerUp);
      this.canvas.removeEventListener("pointercancel", this.onPointerCancel);
      this.canvas.removeEventListener("lostpointercapture", this.onLostCapture);
      this.canvas.removeEventListener("touchstart", claimTouch);
      this.canvas.removeEventListener("touchmove", claimTouch);
      this.canvas.removeEventListener("touchend", claimTouch);
    };
    return this.detach;
  }
  destroy() {
    this.discardPending();
    this.ringEl?.remove();
    this.ringEl = null;
    this.detach?.();
    this.detach = null;
  }
};

// src/web/pageRaster.ts
var THUMB_WIDTH = 160;
function pageTransform(widthPx2, aspect) {
  const canvas = document.createElement("canvas");
  const cssW = widthPx2;
  const cssH = widthPx2 * aspect;
  const dpr = 1;
  canvas.width = Math.ceil(cssW * dpr);
  canvas.height = Math.ceil(cssH * dpr);
  return { canvas, t: { cssW, cssH, dpr } };
}
function renderPageToRasterCanvas(page, widthPx2) {
  const { canvas, t } = pageTransform(widthPx2, page.aspect);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (const s of page.strokes) {
    if (s.kind === "highlighter") ctx.globalAlpha = 0.4;
    renderStroke(ctx, s, t);
    ctx.globalAlpha = 1;
  }
  for (const shape of page.shapes) renderShape(ctx, shape, t);
  drawTexts(ctx, page.texts, t);
  return canvas;
}
function drawTexts(ctx, texts, t) {
  for (const item of texts) {
    const fontSizePx = Math.max(6, item.fontSizeFrac * t.cssW);
    ctx.font = `${fontSizePx}px ui-sans-serif, system-ui, sans-serif`;
    ctx.fillStyle = item.color;
    ctx.textBaseline = "top";
    const lines = item.text.split("\n");
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], item.x * t.cssW * t.dpr, (item.y * t.cssH + i * fontSizePx * 1.3) * t.dpr);
    }
  }
}
function renderPageThumb(page) {
  return renderPageToRasterCanvas(page, THUMB_WIDTH).toDataURL("image/jpeg", 0.7);
}
async function renderNotebookCover(page) {
  const canvas = renderPageToRasterCanvas(page, 320);
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob ?? new Blob([], { type: "image/jpeg" })), "image/jpeg", 0.75);
  });
}

export {
  HIGHLIGHTER_ALPHA,
  sizeCanvas,
  clearCanvas,
  fx,
  fy,
  widthPx,
  drawQuadSegment,
  drawDot,
  renderStroke,
  renderShape,
  renderCommittedInk,
  renderCommittedHighlight,
  drawRuledLines,
  inkCounters,
  InkEngine,
  renderPageToRasterCanvas,
  renderPageThumb,
  renderNotebookCover
};
//# sourceMappingURL=chunk-AI6ZRD4N.js.map