// Ported from the repo smoke suite (section 39, shapes half) — rect
// normalization and drag-vs-tap discrimination.

import { describe, expect, it } from 'vitest';
import { isShapeDrag, normalizeRect } from '../../src/core/shapes';

describe('shapes', () => {
  it('normalizeRect top-left origin', () => {
    const r = normalizeRect(0.5, 0.6, 0.2, 0.3);
    expect(r.x).toBe(0.2);
    expect(r.y).toBe(0.3);
    expect(r.w).toBe(0.3);
    expect(r.h).toBe(0.3);
  });

  it('isShapeDrag rejects taps', () => {
    expect(isShapeDrag(0.5, 0.5, 0.502, 0.502)).toBe(false);
    expect(isShapeDrag(0.5, 0.5, 0.6, 0.55)).toBe(true);
  });
});
