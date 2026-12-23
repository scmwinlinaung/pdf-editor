// Ported from the repo smoke suite (section 35) — aspect-corrected hit
// distances, bbox padding, topmost-first lookup.

import { describe, expect, it } from 'vitest';
import * as ht from '../../src/core/hitTest';

const stroke = (id: string, pts: [number, number][], widthFrac = 0.004) => ({
  id,
  kind: 'pen' as const,
  color: '#000',
  widthFrac,
  points: pts.map(([x, y]) => ({ x, y })),
});

describe('distToSegmentPx', () => {
  it('perpendicular', () => {
    expect(Math.abs(ht.distToSegmentPx(5, 3, 0, 0, 10, 0) - 3)).toBeLessThan(1e-9);
  });
  it('endpoint clamp', () => {
    expect(Math.abs(ht.distToSegmentPx(-2, 0, 0, 0, 10, 0) - 2)).toBeLessThan(1e-9);
  });
});

describe('strokeBBox', () => {
  it('padded by half the width', () => {
    const s1 = stroke('s1', [[0.1, 0.5], [0.9, 0.5]]);
    const bb = ht.strokeBBox(s1, 0.01);
    expect(Math.abs(bb.x0 - 0.09)).toBeLessThan(1e-9);
    expect(Math.abs(bb.y0 - 0.49)).toBeLessThan(1e-9);
    expect(Math.abs(bb.x1 - 0.91)).toBeLessThan(1e-9);
    expect(Math.abs(bb.y1 - 0.51)).toBeLessThan(1e-9);
  });
});

describe('strokeHitDistance', () => {
  it('aspect-corrected (y weighted)', () => {
    const s1 = stroke('s1', [[0.1, 0.5], [0.9, 0.5]]);
    const near = ht.strokeHitDistance(s1, 0.5, 0.55, 1);
    const far = ht.strokeHitDistance(s1, 0.5, 0.55, 2);
    expect(Math.abs(near - 50)).toBeLessThan(1e-9);
    expect(Math.abs(far - 100)).toBeLessThan(1e-9);
  });
});

describe('findStrokeAt', () => {
  const under = stroke('under', [[0.4, 0.5], [0.6, 0.5]]);
  const over = stroke('over', [[0.45, 0.5], [0.55, 0.5]]);

  it('topmost-first', () => {
    expect(ht.findStrokeAt([under, over], 0.5, 0.5, 0.01, 1)?.id).toBe('over');
  });
  it('miss returns null', () => {
    expect(ht.findStrokeAt([under, over], 0.5, 0.9, 0.01, 1)).toBeNull();
  });
  it('single-point stroke hit', () => {
    const dot = stroke('dot', [[0.5, 0.5]]);
    expect(ht.findStrokeAt([dot], 0.505, 0.5, 0.01, 1)?.id).toBe('dot');
  });
});
