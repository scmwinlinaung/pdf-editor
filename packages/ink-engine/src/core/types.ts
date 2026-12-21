// Shared types for the notes ink engine. DOM-free so smoke tests can import.

/** One ink sample: position in page fractions (0..1, top-left origin),
 * pressure 0..1, timestamp (performance.now() ms). */
export interface InkSample {
  x: number;
  y: number;
  p: number;
  t: number;
  /** Live segment width as a fraction of page width, captured while the
   * stroke was drawn. Commit reuses it so pen-up is pixel-identical to the
   * wet ink instead of re-deriving (thinner) widths. */
  wf?: number;
}

/** Minimal point shape accepted by the pure geometry helpers — works for both
 * live InkSamples and stored StrokePoints. */
export interface StrokePointLike {
  x: number;
  y: number;
  p?: number;
  /** live width fraction carried through smoothing (see InkSample.wf) */
  wf?: number;
}

export type InkToolKind = 'pen' | 'highlighter';

export interface InkStyle {
  kind: InkToolKind;
  /** hex color */
  color: string;
  /** base width as a fraction of page width */
  widthFrac: number;
}

export type NoteTool = 'pen' | 'highlighter' | 'eraser' | 'select' | 'text' | 'shape' | 'image';

/** Backing-store transform: fraction → canvas px. `fx(x) = x * cssW * dpr`. */
export interface CanvasTransform {
  cssW: number;
  cssH: number;
  dpr: number;
}

/** Draft handed to the host on pointer-up: raw decimated samples. The host
 * runs the commit pipeline (simplify → smooth → per-point widths). */
export interface StrokeDraft {
  points: InkSample[];
  style: InkStyle;
  /** clock timestamps (audio-relative when recording, else wall time) */
  t0Ms: number;
  t1Ms: number;
}
