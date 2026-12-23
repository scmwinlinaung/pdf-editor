// Ported from the repo smoke suite (sections 44 + 9b) — pixel eraser stroke
// splitting, sub-threshold remainder drop, shape-tool erase targets.

import { describe, expect, it } from 'vitest';
import { eraseAtPoint, findShapeAt } from '../../src/core/erase';

const line = (x0: number, y0: number, x1: number, y1: number) => {
  const pts = Array.from({ length: 21 }, (_, i) => ({
    x: x0 + ((x1 - x0) * i) / 20,
    y: y0 + ((y1 - y0) * i) / 20,
  }));
  return { id: 'L', kind: 'pen' as const, color: '#000', widthFrac: 0.004, points: pts, widths: pts.map(() => 0.004) };
};

describe('pixel eraser', () => {
  it('middle hit splits into two pieces', () => {
    const update = eraseAtPoint([line(0.1, 0.5, 0.9, 0.5)], 0.5, 0.5, 30, 1);
    expect(update.removedIds.includes('L')).toBe(true);
    expect(update.added.length).toBe(2);
    expect(update.added[0].points[0].x).toBeLessThan(0.45);
    expect(update.added[1].points[update.added[1].points.length - 1].x).toBeGreaterThan(0.55);
  });

  it('piece widths realigned to points', () => {
    const update = eraseAtPoint([line(0.1, 0.5, 0.9, 0.5)], 0.5, 0.5, 30, 1);
    expect(update.added.every((p) => p.widths!.length === p.points.length)).toBe(true);
  });

  it('end hit leaves one piece', () => {
    const endHit = eraseAtPoint([line(0.1, 0.5, 0.9, 0.5)], 0.92, 0.5, 30, 1);
    expect(endHit.added.length).toBe(1);
    expect(endHit.removedIds.includes('L')).toBe(true);
  });

  it('miss is a no-op', () => {
    const miss = eraseAtPoint([line(0.1, 0.5, 0.9, 0.5)], 0.5, 0.1, 30, 1);
    expect(miss.removedIds.length).toBe(0);
    expect(miss.added.length).toBe(0);
  });

  it('sub-threshold remainder dropped (< 6 virtual px)', () => {
    // eraser circle covers x 835–895; the stroke pokes out 5px past it —
    // the surviving tail is smaller than MIN_PIECE_LEN_PX and is dropped
    // instead of kept as clutter
    const tailStroke = {
      id: 'T',
      kind: 'pen' as const,
      color: '#000',
      widthFrac: 0.004,
      points: [{ x: 0.869, y: 0.5 }, { x: 0.87, y: 0.5 }, { x: 0.9, y: 0.5 }],
      widths: [0.004, 0.004, 0.004],
    };
    const tiny = eraseAtPoint([tailStroke], 0.865, 0.5, 30, 1);
    expect(tiny.removedIds.includes('T')).toBe(true);
    expect(tiny.added.length).toBe(0);
  });

  it('dot removed', () => {
    const dot = { id: 'd', kind: 'pen' as const, color: '#000', widthFrac: 0.004, points: [{ x: 0.5, y: 0.5 }], widths: [0.004] };
    const dotHit = eraseAtPoint([dot], 0.5, 0.5, 30, 1);
    expect(dotHit.removedIds.includes('d')).toBe(true);
    expect(dotHit.added.length).toBe(0);
  });
});

describe('shape erasing', () => {
  const lineShape = { id: 'sl', kind: 'line' as const, x0: 0.1, y0: 0.5, x1: 0.9, y1: 0.5, color: '#000', widthFrac: 0.004 };
  const rectShape = { id: 'sr', kind: 'rect' as const, x0: 0.2, y0: 0.2, x1: 0.8, y1: 0.8, color: '#000', widthFrac: 0.004 };
  const ellipseShape = { id: 'se', kind: 'ellipse' as const, x0: 0.2, y0: 0.2, x1: 0.8, y1: 0.8, color: '#000', widthFrac: 0.004 };

  it('hits line midpoint', () => {
    expect(findShapeAt([lineShape], 0.5, 0.5, 18, 1)).toBe('sl');
  });
  it('hits line endpoint', () => {
    expect(findShapeAt([lineShape], 0.09, 0.5, 18, 1)).toBe('sl');
  });
  it('misses line above', () => {
    expect(findShapeAt([lineShape], 0.5, 0.2, 18, 1)).toBeNull();
  });
  it('hits rect edge', () => {
    expect(findShapeAt([rectShape], 0.2, 0.5, 18, 1)).toBe('sr');
  });
  it('rect interior (outline only) no hit', () => {
    expect(findShapeAt([rectShape], 0.5, 0.5, 18, 1)).toBeNull();
  });
  it('hits ellipse perimeter', () => {
    expect(findShapeAt([ellipseShape], 0.2, 0.5, 18, 1)).toBe('se');
  });
  it('ellipse center no hit', () => {
    expect(findShapeAt([ellipseShape], 0.5, 0.5, 18, 1)).toBeNull();
  });
  it('non-zero aspect (y scaled)', () => {
    expect(findShapeAt([{ ...lineShape, x0: 0.1, y0: 0.25, x1: 0.9, y1: 0.25 }], 0.5, 0.25, 18, 1.414)).toBe('sl');
  });
});
