// InkEngine — the DOM-heavy heart of the notes ink pipeline. Owns pointer
// events on the live canvas and is the ONLY module allowed to touch the DOM
// during a stroke. Performance rules baked in:
//   - zero React state per sample (all refs)
//   - page rect comes from a cached provider, never getBoundingClientRect
//   - the live segment is painted synchronously inside pointermove
//   - coalesced events feed high-frequency Pencil samples (Safari 18+)

import type { InkSample, InkStyle, NoteTool, StrokeDraft, CanvasTransform } from './types';
import { effectivePressure, smoothPressure, segmentWidthPx } from './width';
import { predictPoint } from './predict';
import { findStrokeAt } from './hitTest';
import { drawDot, drawQuadSegment, clearCanvas } from './renderer';
import type { NoteStroke } from '../notes/model';

export interface InkEngineCallbacks {
  /** finished stroke (pointer-up). Host converts fractions + widthsPx. */
  onCommitStroke(draft: StrokeDraft): void;
  /** once per eraser drag — host snapshots the page for undo */
  onEraseStart(): void;
  /** erased stroke ids, throttled during the drag and once at the end */
  onErase(ids: string[]): void;
  /** tap (short, small movement) — select / tap-to-seek / place text */
  onTap(xF: number, yF: number): void;
  /** pointercancel / lost capture — host discards the partial stroke */
  onCancel(): void;
}

export interface InkEngineOpts {
  liveCanvas: HTMLCanvasElement;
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
const ERASE_TOL_FRAC = 0.008;

export class InkEngine {
  private canvas: HTMLCanvasElement;
  private opts: InkEngineOpts;
  private aspect: number;
  private tool: NoteTool = 'pen';
  private style: InkStyle = { kind: 'pen', color: '#1f2937', widthFrac: 0.004 };
  private palmRejection: 'auto' | 'off' = 'auto';
  private strokeProvider: (() => NoteStroke[]) | null = null;

  private detach: (() => void) | null = null;
  private activeId: number | null = null;
  private activePointerType: string | null = null;
  /** sticky: a pen was seen this session — touch stops drawing entirely */
  private hasPen = false;
  private samples: InkSample[] = [];
  private lastWidthPx = 0;
  private lastPressure = 0.5;
  private downAt = 0;
  private travelPx = 0;
  private erasedIds: Set<string> = new Set();
  private eraseNotifiedAt = 0;
  private eraseStarted = false;
  // prediction bookkeeping — lastRealSeg holds ACTUAL segment endpoints so a
  // cleared prediction area can faithfully restore the real ink underneath
  private predRect: { x: number; y: number; w: number; h: number } | null = null;
  private lastRealSeg: { ax: number; ay: number; bx: number; by: number; w: number } | null = null;
  private strokeT0Ms = 0;
  // eraser ring bookkeeping
  private ringRect: { x: number; y: number; w: number; h: number } | null = null;

  constructor(opts: InkEngineOpts) {
    this.opts = opts;
    this.canvas = opts.liveCanvas;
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

  setPalmRejection(mode: 'auto' | 'off'): void {
    this.palmRejection = mode;
  }

  setClock(fn: () => number): void {
    this.opts.clock = fn;
  }

  setStrokeProvider(fn: () => NoteStroke[]): void {
    this.strokeProvider = fn;
  }

  private clock(): number {
    return this.opts.clock ? this.opts.clock() : performance.now();
  }

  private mapEvent(e: PointerEvent): { x: number; y: number } | null {
    const rect = this.opts.getPageRect();
    if (!rect || rect.width <= 0) return null;
    return {
      x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
    };
  }

  private rect(): DOMRect | null {
    return this.opts.getPageRect();
  }

  private pxPerWidth(): number {
    return this.opts.getTransform().cssW * this.opts.getTransform().dpr;
  }

  // -------------------------------------------------------------------------
  // pointer handlers
  // -------------------------------------------------------------------------

  private onPointerDown = (e: PointerEvent): void => {
    if (e.pointerType === 'pen') this.hasPen = true;
    if (this.activeId !== null) return; // one stroke at a time
    if (this.tool !== 'pen' && this.tool !== 'highlighter' && this.tool !== 'eraser' && this.tool !== 'select') {
      // text/shape are handled by the host overlay, not the engine
      return;
    }
    // Palm rejection: on pen-capable sessions touch never draws.
    if (this.palmRejection === 'auto' && this.hasPen && e.pointerType === 'touch') return;

    const pt = this.mapEvent(e);
    if (!pt) return;
    e.preventDefault();
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // Safari occasionally throws on capture for touch; drawing still works
    }
    this.activeId = e.pointerId;
    this.activePointerType = e.pointerType;
    this.samples = [];
    this.erasedIds = new Set();
    this.eraseStarted = false;
    this.travelPx = 0;
    this.downAt = performance.now();
    this.strokeT0Ms = this.clock();
    this.lastWidthPx = 0;
    const pressure = effectivePressure(e.pressure, e.pointerType);
    this.lastPressure = pressure;
    const t = this.clock();
    this.samples.push({ x: pt.x, y: pt.y, p: pressure, t });
    if (this.tool === 'eraser' || this.tool === 'select') return; // select: tap detection only
    const base = (this.style.widthFrac * this.pxPerWidth());
    const w = this.style.kind === 'highlighter' ? base * 4.5 : base;
    const ctx = this.canvas.getContext('2d')!;
    drawDot(ctx, pt, w, this.style, this.opts.getTransform());
    this.lastWidthPx = w;
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.activeId !== e.pointerId) return;
    const coalesced: PointerEvent[] =
      typeof e.getCoalescedEvents === 'function' && e.getCoalescedEvents().length > 0
        ? e.getCoalescedEvents()
        : [e];
    const rect = this.rect();
    if (!rect) return;
    const ctx = this.canvas.getContext('2d')!;

    for (const ce of coalesced) {
      const pt = this.mapEvent(ce);
      if (!pt) continue;
      if (this.tool === 'eraser') {
        this.handleEraseAt(pt.x, pt.y, ce.timeStamp);
        continue;
      }
      const last = this.samples[this.samples.length - 1];
      const dxPx = Math.abs(pt.x - last.x) * rect.width;
      const dyPx = Math.abs(pt.y - last.y) * rect.height;
      const dist = Math.hypot(dxPx, dyPx);
      this.travelPx += dist;
      if (this.tool === 'select') continue; // tap-only: track travel, no ink
      if (dist < DECIMATE_MIN_DIST_PX) continue;
      const dtMs = Math.max(1, ce.timeStamp - last.t);
      const speed = dist / dtMs;
      const pressure = smoothPressure(this.lastPressure, effectivePressure(ce.pressure, ce.pointerType));
      this.lastPressure = pressure;
      this.samples.push({ x: pt.x, y: pt.y, p: pressure, t: ce.timeStamp });
      // width of THIS segment
      const base = this.style.widthFrac * this.pxPerWidth();
      const w =
        this.style.kind === 'highlighter'
          ? base * 4.5
          : segmentWidthPx({ baseWidthPx: base, pressure, speedPxPerMs: speed, prevPx: this.lastWidthPx, kind: 'pen' });
      // synchronous paint: quad through the midpoint of (last, new)
      const mid = { x: (last.x + pt.x) / 2, y: (last.y + pt.y) / 2 };
      drawQuadSegment(ctx, last, last, mid, w, this.style, this.opts.getTransform());
      drawQuadSegment(ctx, mid, pt, pt, w, this.style, this.opts.getTransform());
      this.lastWidthPx = w;
      const tf = this.opts.getTransform();
      this.lastRealSeg = {
        ax: last.x * tf.cssW * tf.dpr,
        ay: last.y * tf.cssH * tf.dpr,
        bx: pt.x * tf.cssW * tf.dpr,
        by: pt.y * tf.cssH * tf.dpr,
        w,
      };
    }

    if (this.tool === 'eraser') {
      this.drawEraseRing(ctx);
      return;
    }

    // prediction ahead of the tip (pen only — touch prediction feels wrong)
    if (this.activePointerType === 'pen' && this.lastRealSeg) {
      this.drawPrediction(ctx);
    }
  };

  private drawPrediction(ctx: CanvasRenderingContext2D): void {
    const t = this.opts.getTransform();
    const now = performance.now();
    // clear the previous prediction and restore the real segment under it
    if (this.predRect) {
      ctx.clearRect(this.predRect.x, this.predRect.y, this.predRect.w, this.predRect.h);
    }
    const seg = this.lastRealSeg;
    const pred = predictPoint(this.samples, now);
    if (!seg || !pred) {
      this.predRect = null;
      return;
    }
    const savedAlpha = ctx.globalAlpha;
    ctx.strokeStyle = this.style.color;
    ctx.lineCap = 'round';
    // restore real segment
    ctx.globalAlpha = this.style.kind === 'highlighter' ? 0.4 : 1;
    ctx.lineWidth = seg.w;
    ctx.beginPath();
    ctx.moveTo(seg.ax, seg.ay);
    ctx.lineTo(seg.bx, seg.by);
    ctx.stroke();
    // predicted extension at half strength
    const lastSample = this.samples[this.samples.length - 1];
    ctx.globalAlpha = savedAlpha * 0.5;
    ctx.beginPath();
    ctx.moveTo(seg.bx, seg.by);
    ctx.lineTo(pred.x * t.cssW * t.dpr, pred.y * t.cssH * t.dpr);
    ctx.stroke();
    ctx.globalAlpha = savedAlpha;
    // dirty area = real segment + prediction, inflated by stroke width
    const px = pred.x * t.cssW * t.dpr;
    const py = pred.y * t.cssH * t.dpr;
    const x0 = Math.min(seg.ax, seg.bx, px) - seg.w;
    const y0 = Math.min(seg.ay, seg.by, py) - seg.w;
    const x1 = Math.max(seg.ax, seg.bx, px) + seg.w;
    const y1 = Math.max(seg.ay, seg.by, py) + seg.w;
    this.predRect = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }

  private handleEraseAt(xF: number, yF: number, now: number): void {
    if (!this.strokeProvider) return;
    if (!this.eraseStarted) {
      this.eraseStarted = true;
      this.opts.callbacks.onEraseStart();
    }
    const strokes = this.strokeProvider();
    const t = this.opts.getTransform();
    const tolPx = Math.max(6, (this.style.widthFrac * t.cssW * t.dpr) / t.dpr * 1.5);
    const tolFrac = tolPx / (t.cssW * t.dpr);
    const hit = findStrokeAt(strokes, xF, yF, tolFrac, this.aspect);
    if (hit && !this.erasedIds.has(hit.id)) {
      this.erasedIds.add(hit.id);
      this.flushErase(false, now);
    }
  }

  private drawEraseRing(ctx: CanvasRenderingContext2D): void {
    const t = this.opts.getTransform();
    const last = this.samples[this.samples.length - 1];
    if (!last) return;
    if (this.ringRect) ctx.clearRect(this.ringRect.x, this.ringRect.y, this.ringRect.w, this.ringRect.h);
    const r = Math.max(8, (this.style.widthFrac * t.cssW * t.dpr) * 1.5);
    const cx = last.x * t.cssW * t.dpr;
    const cy = last.y * t.cssH * t.dpr;
    ctx.save();
    ctx.strokeStyle = 'rgba(100,116,139,0.7)';
    ctx.lineWidth = 1.5 * t.dpr;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    this.ringRect = { x: cx - r - 2, y: cy - r - 2, w: 2 * (r + 2), h: 2 * (r + 2) };
  }

  private flushErase(final: boolean, now: number): void {
    if (this.erasedIds.size === 0) return;
    // throttle progressive notifications to ~60Hz; always flush at pointer-up
    if (!final && now - this.eraseNotifiedAt < 16) return;
    this.eraseNotifiedAt = now;
    this.opts.callbacks.onErase([...this.erasedIds]);
  }

  private onPointerUp = (e: PointerEvent): void => {
    if (this.activeId !== e.pointerId) return;
    const wasEraser = this.tool === 'eraser';
    const rect = this.rect();
    const pt = this.mapEvent(e);
    this.activeId = null;
    this.activePointerType = null;
    try {
      this.canvas.releasePointerCapture(e.pointerId);
    } catch {
      // pointer already gone
    }
    if (this.ringRect) {
      this.canvas.getContext('2d')!.clearRect(this.ringRect.x, this.ringRect.y, this.ringRect.w, this.ringRect.h);
      this.ringRect = null;
    }
    if (this.predRect) {
      this.canvas.getContext('2d')!.clearRect(this.predRect.x, this.predRect.y, this.predRect.w, this.predRect.h);
      this.predRect = null;
    }
    if (wasEraser) {
      this.flushErase(true, performance.now());
      this.erasedIds = new Set();
      this.eraseStarted = false;
      return;
    }
    clearCanvas(this.canvas);
    if (!rect || !pt || this.samples.length === 0) return;
    const duration = performance.now() - this.downAt;
    const isTap = duration < TAP_MAX_DURATION_MS && this.travelPx < TAP_MAX_TRAVEL_PX;
    if (isTap) {
      this.opts.callbacks.onTap(pt.x, pt.y);
      return;
    }
    if (this.tool === 'select') return; // drags don't select (v1)
    if (this.samples.length < 2) {
      this.opts.callbacks.onTap(pt.x, pt.y);
      return;
    }
    const draft: StrokeDraft = {
      points: this.samples,
      style: { ...this.style },
      t0Ms: this.strokeT0Ms,
      t1Ms: this.clock(),
    };
    this.samples = [];
    this.lastRealSeg = null;
    this.opts.callbacks.onCommitStroke(draft);
  };

  private onPointerCancel = (e: PointerEvent): void => {
    if (this.activeId !== e.pointerId) return;
    this.cancelActive();
  };

  private onLostCapture = (e: PointerEvent): void => {
    if (this.activeId === e.pointerId) this.cancelActive();
  };

  private cancelActive(): void {
    if (this.activeId === null) return;
    this.activeId = null;
    this.activePointerType = null;
    this.samples = [];
    this.predRect = null;
    this.ringRect = null;
    this.eraseStarted = false;
    const wasEraser = this.tool === 'eraser';
    clearCanvas(this.canvas);
    if (wasEraser && this.erasedIds.size > 0) {
      this.opts.callbacks.onErase([...this.erasedIds]);
      this.erasedIds = new Set();
    }
    this.opts.callbacks.onCancel();
  }

  /** Host re-renders committed layers; engine clears its own scratch state. */
  invalidate(): void {
    this.predRect = null;
    this.ringRect = null;
  }

  attach(): () => void {
    if (this.detach) return this.detach;
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('pointercancel', this.onPointerCancel);
    this.canvas.addEventListener('lostpointercapture', this.onLostCapture);
    this.detach = () => {
      this.canvas.removeEventListener('pointerdown', this.onPointerDown);
      this.canvas.removeEventListener('pointermove', this.onPointerMove);
      this.canvas.removeEventListener('pointerup', this.onPointerUp);
      this.canvas.removeEventListener('pointercancel', this.onPointerCancel);
      this.canvas.removeEventListener('lostpointercapture', this.onLostCapture);
    };
    return this.detach;
  }

  destroy(): void {
    this.detach?.();
    this.detach = null;
  }
}
