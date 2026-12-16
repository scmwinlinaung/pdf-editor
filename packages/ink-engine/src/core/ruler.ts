// Ruler (drawing straightedge) geometry for the notes app.
// Pure and DOM-free so smoke tests exercise the exact math the engine,
// CanvasStage, and the ruler overlay share. All angles/distances live in
// SCREEN space (CSS px): the user draws against what they see, and an affine
// fraction→point map keeps screen-straight lines straight in the burned PDF.

export interface RulerState {
  /** center as fractions of page width/height */
  xF: number;
  yF: number;
  /** rotation in radians, screen space (CSS rotate semantics) */
  angle: number;
  /** bar length as a fraction of page width */
  lenFrac: number;
}

/** Endpoints of the ruler's drawing edge (the bar's bottom edge), fractions. */
export interface RulerEdge {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export const RULER_BAR_H_PX = 34;
/** max perpendicular distance (CSS px) for a stroke to count as "along the edge" */
export const RULER_TOL_PX = 10;

const SNAP_STEP = Math.PI / 4;
const SNAP_TOL_RAD = (3 * Math.PI) / 180;

/** Snap to 45° multiples when the user rotates within 3° of one. */
export function snapAngle(angle: number): number {
  const nearest = Math.round(angle / SNAP_STEP) * SNAP_STEP;
  return Math.abs(angle - nearest) <= SNAP_TOL_RAD ? nearest : angle;
}

export const DEFAULT_RULER: RulerState = { xF: 0.3, yF: 0.35, angle: 0, lenFrac: 0.5 };

/**
 * The bar's TICKED edge (the drawing edge) in page fractions — the ticked top
 * edge of the ruler, like a physical straightedge. CSS rotate turns the
 * element in screen px, so the perpendicular offset (−half bar height,
 * straight up in element space) rotates the same way.
 */
export function rulerEdgeLine(ruler: RulerState, cssW: number, cssH: number, barH = RULER_BAR_H_PX): RulerEdge {
  const cx = ruler.xF * cssW;
  const cy = ruler.yF * cssH;
  const cos = Math.cos(ruler.angle);
  const sin = Math.sin(ruler.angle);
  const half = (ruler.lenFrac * cssW) / 2;
  const off = -barH / 2;
  const ax = cx - cos * half - sin * off;
  const ay = cy - sin * half + cos * off;
  const bx = cx + cos * half - sin * off;
  const by = cy + sin * half + cos * off;
  return { x0: ax / cssW, y0: ay / cssH, x1: bx / cssW, y1: by / cssH };
}

export interface RulerTick {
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
export function rulerTicks(lenPx: number): RulerTick[] {
  const ticks: RulerTick[] = [];
  const majors = Math.floor(lenPx / 40);
  for (let i = 0; i <= majors; i += 1) {
    const x = i * 40;
    ticks.push({ x, len: 13, label: String(i) });
    if (i < majors) {
      ticks.push({ x: x + 20, len: 8 });
      for (const minor of [10, 30]) {
        if (x + minor < lenPx) ticks.push({ x: x + minor, len: 5 });
      }
    }
  }
  return ticks;
}

/** Project a fraction point onto the edge; returns the projection + distance in CSS px. */
export function projectOnEdge(
  pt: { x: number; y: number },
  edge: RulerEdge,
  cssW: number,
  cssH: number,
): { x: number; y: number; distPx: number } {
  const px = pt.x * cssW;
  const py = pt.y * cssH;
  const ax = edge.x0 * cssW;
  const ay = edge.y0 * cssH;
  const bx = edge.x1 * cssW;
  const by = edge.y1 * cssH;
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
  const qx = ax + t * dx;
  const qy = ay + t * dy;
  return { x: qx / cssW, y: qy / cssH, distPx: Math.hypot(px - qx, py - qy) };
}

/**
 * Straighten a draft: when EVERY sample hugs the edge (within tolPx in screen
 * px), return the segment between the first and last sample projected onto the
 * edge, with their pressures preserved. Otherwise null — stroke stays freehand.
 */
export function straightenStroke(
  edge: RulerEdge | null,
  points: Array<{ x: number; y: number; p: number; t: number }>,
  tolPx: number,
  cssW: number,
  cssH: number,
): { x0: number; y0: number; x1: number; y1: number; p0: number; p1: number } | null {
  if (!edge || points.length < 2) return null;
  const first = points[0];
  const last = points[points.length - 1];
  const a = projectOnEdge(first, edge, cssW, cssH);
  const b = projectOnEdge(last, edge, cssW, cssH);
  for (const p of points) {
    if (projectOnEdge(p, edge, cssW, cssH).distPx > tolPx) return null;
  }
  return { x0: a.x, y0: a.y, x1: b.x, y1: b.y, p0: first.p, p1: last.p };
}
