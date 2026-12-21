// Canvas painting for the notes ink engine. Committed layers are rendered
// here; the live stroke is painted incrementally by the engine using the
// same helpers. All geometry is page fractions → backing px via CanvasTransform.

import type { InkStyle, CanvasTransform } from '../core/types';
import type { NoteStroke, NoteShapeItem, NoteImageItem } from '../core/model';

export const HIGHLIGHTER_ALPHA = 0.4;

/** Size a canvas to cssW×cssH CSS pixels with a dpr-capped backing store. */
export function sizeCanvas(canvas: HTMLCanvasElement, cssW: number, cssH: number, dpr: number): void {
  const w = Math.max(1, Math.ceil(cssW * dpr));
  const h = Math.max(1, Math.ceil(cssH * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  canvas.style.width = `${Math.round(cssW)}px`;
  canvas.style.height = `${Math.round(cssH)}px`;
}

export function clearCanvas(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
}

export function fx(x: number, t: CanvasTransform): number {
  return x * t.cssW * t.dpr;
}

export function fy(y: number, t: CanvasTransform): number {
  return y * t.cssH * t.dpr;
}

/** Width in backing px from a fraction of page width. */
export function widthPx(widthFrac: number, t: CanvasTransform): number {
  return Math.max(1, widthFrac * t.cssW * t.dpr);
}

function applyStyle(ctx: CanvasRenderingContext2D, color: string, kind: InkStyle['kind']): void {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = kind === 'highlighter' ? HIGHLIGHTER_ALPHA : 1;
}

/** One live segment: smooth quadratic through control point `c`. */
export function drawQuadSegment(
  ctx: CanvasRenderingContext2D,
  p0: { x: number; y: number },
  c: { x: number; y: number },
  p1: { x: number; y: number },
  widthBackingPx: number,
  style: InkStyle,
  t: CanvasTransform,
): void {
  applyStyle(ctx, style.color, style.kind);
  ctx.lineWidth = widthBackingPx;
  ctx.beginPath();
  ctx.moveTo(fx(p0.x, t), fy(p0.y, t));
  ctx.quadraticCurveTo(fx(c.x, t), fy(c.y, t), fx(p1.x, t), fy(p1.y, t));
  ctx.stroke();
}

/** A dot (first touch). */
export function drawDot(
  ctx: CanvasRenderingContext2D,
  p: { x: number; y: number },
  widthBackingPx: number,
  style: InkStyle,
  t: CanvasTransform,
): void {
  applyStyle(ctx, style.color, style.kind);
  ctx.globalAlpha = style.kind === 'highlighter' ? HIGHLIGHTER_ALPHA : 1;
  ctx.beginPath();
  ctx.arc(fx(p.x, t), fy(p.y, t), widthBackingPx / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

/** Render a fully committed stroke (with per-point widths when present). */
export function renderStroke(
  ctx: CanvasRenderingContext2D,
  stroke: NoteStroke,
  t: CanvasTransform,
): void {
  const pts = stroke.points;
  if (pts.length === 0) return;
  applyStyle(ctx, stroke.color, stroke.kind);
  const base = widthPx(stroke.widthFrac, t);
  if (pts.length === 1) {
    ctx.globalAlpha = stroke.kind === 'highlighter' ? HIGHLIGHTER_ALPHA : 1;
    ctx.beginPath();
    const w = stroke.widths?.[0] != null ? widthPx(stroke.widths[0], t) : base;
    ctx.arc(fx(pts[0].x, t), fy(pts[0].y, t), w / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    return;
  }
  // Quadratic midpoint chain — the same geometry the live stroke painted
  // (engine.applyMove), so pen-up swaps canvases without changing the curve.
  // Straight chords here made committed ink read rougher/faded next to wet.
  let anchorX = fx(pts[0].x, t);
  let anchorY = fy(pts[0].y, t);
  for (let i = 1; i < pts.length; i++) {
    // widths[] are fractions of page width — convert to backing px
    ctx.lineWidth = stroke.widths?.[i] != null ? widthPx(stroke.widths[i], t) : base;
    const endX = fx((pts[i - 1].x + pts[i].x) / 2, t);
    const endY = fy((pts[i - 1].y + pts[i].y) / 2, t);
    ctx.beginPath();
    ctx.moveTo(anchorX, anchorY);
    ctx.quadraticCurveTo(fx(pts[i - 1].x, t), fy(pts[i - 1].y, t), endX, endY);
    ctx.stroke();
    anchorX = endX;
    anchorY = endY;
  }
  // tail: last midpoint → raw last point (where the pen actually lifted)
  ctx.lineWidth = stroke.widths?.[pts.length - 1] != null ? widthPx(stroke.widths[pts.length - 1], t) : base;
  ctx.beginPath();
  ctx.moveTo(anchorX, anchorY);
  ctx.lineTo(fx(pts[pts.length - 1].x, t), fy(pts[pts.length - 1].y, t));
  ctx.stroke();
  ctx.globalAlpha = 1;
}

export function renderShape(ctx: CanvasRenderingContext2D, shape: NoteShapeItem, t: CanvasTransform): void {
  ctx.save();
  ctx.strokeStyle = shape.color;
  ctx.fillStyle = shape.fill ?? shape.color;
  ctx.lineWidth = widthPx(shape.widthFrac, t);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const x0 = fx(shape.x0, t);
  const y0 = fy(shape.y0, t);
  const x1 = fx(shape.x1, t);
  const y1 = fy(shape.y1, t);
  ctx.beginPath();
  if (shape.kind === 'line') {
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  } else if (shape.kind === 'rect') {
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

/** Draw a placed image. `bitmap` is any CanvasImageSource with natural
 * dimensions (ImageBitmap | HTMLImageElement). Height in backing px is
 * width × stored aspect, so a photo never distorts, even mid-load. */
export function renderImage(
  ctx: CanvasRenderingContext2D,
  item: NoteImageItem,
  bitmap: CanvasImageSource,
  t: CanvasTransform,
): void {
  const w = fx(item.wFrac, t);
  ctx.drawImage(bitmap, fx(item.x, t), fy(item.y, t), w, w * item.aspect);
}
export function renderCommittedInk(
  ctx: CanvasRenderingContext2D,
  strokes: NoteStroke[],
  shapes: NoteShapeItem[],
  t: CanvasTransform,
): void {
  ctx.clearRect(0, 0, t.cssW * t.dpr, t.cssH * t.dpr);
  for (const stroke of strokes) {
    if (stroke.kind === 'pen') renderStroke(ctx, stroke, t);
  }
  for (const shape of shapes) renderShape(ctx, shape, t);
  ctx.globalAlpha = 1;
}

/** Re-render committed highlighter strokes onto the highlight layer. */
export function renderCommittedHighlight(
  ctx: CanvasRenderingContext2D,
  strokes: NoteStroke[],
  t: CanvasTransform,
): void {
  ctx.clearRect(0, 0, t.cssW * t.dpr, t.cssH * t.dpr);
  ctx.globalAlpha = HIGHLIGHTER_ALPHA;
  for (const stroke of strokes) {
    if (stroke.kind === 'highlighter') renderStroke(ctx, stroke, t);
  }
  ctx.globalAlpha = 1;
}

/** Ruled writing lines for plain pages — ~9 mm on A4 (0.043 of page width),
 * hairline slate. Callers skip this for underlay (imported PDF) pages. */
export function drawRuledLines(ctx: CanvasRenderingContext2D, cssW: number, cssH: number, dpr: number): void {
  const spacing = cssW * 0.043 * dpr;
  ctx.save();
  ctx.strokeStyle = '#dde3ec';
  ctx.lineWidth = Math.max(1, dpr);
  ctx.beginPath();
  for (let y = spacing; y < cssH * dpr; y += spacing) {
    ctx.moveTo(0, Math.round(y) + 0.5);
    ctx.lineTo(cssW * dpr, Math.round(y) + 0.5);
  }
  ctx.stroke();
  ctx.restore();
}
