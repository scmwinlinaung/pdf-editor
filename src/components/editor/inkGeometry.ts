/** Bounding box of an ink stroke's points, padded by half the stroke width. */
export function inkBBox(points: Array<{ xFrac: number; yFrac: number }>, widthFrac: number) {
  const xs = points.map((p) => p.xFrac);
  const ys = points.map((p) => p.yFrac);
  const pad = widthFrac / 2;
  const minX = Math.min(...xs) - pad;
  const minY = Math.min(...ys) - pad;
  return {
    xFrac: minX,
    yFrac: minY,
    wFrac: Math.max(Math.max(...xs) + pad - minX, 1e-6),
    hFrac: Math.max(Math.max(...ys) + pad - minY, 1e-6),
  };
}

/** Split an ink stroke's points into polyline point-strings at its breaks,
 * normalized to the stroke's exact extent (0..1 box). */
export function inkSegmentPoints(points: Array<{ xFrac: number; yFrac: number }>, breaks?: number[]): string[] {
  const b = inkBBox(points, 0);
  const segs: string[] = [];
  let current: string[] = [];
  points.forEach((p, i) => {
    if (i > 0 && breaks?.includes(i - 1)) {
      segs.push(current.join(' '));
      current = [];
    }
    current.push(`${(p.xFrac - b.xFrac) / b.wFrac},${(p.yFrac - b.yFrac) / b.hFrac}`);
  });
  if (current.length) segs.push(current.join(' '));
  return segs;
}
