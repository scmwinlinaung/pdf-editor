// Pure shape geometry helpers.

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Normalize drag-anywhere coords into a top-left origin rect. */
export function normalizeRect(x0: number, y0: number, x1: number, y1: number): Rect {
  return {
    x: Math.min(x0, x1),
    y: Math.min(y0, y1),
    w: Math.abs(x1 - x0),
    h: Math.abs(y1 - y0),
  };
}

/** Degenerate drags (accidental taps) don't become shapes. */
export function isShapeDrag(x0: number, y0: number, x1: number, y1: number, minPx = 8, cssW = 1000): boolean {
  return Math.hypot((x1 - x0) * cssW, (y1 - y0) * cssW) >= minPx;
}
