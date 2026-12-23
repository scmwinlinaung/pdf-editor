// Ported from the repo smoke suite (section 32b) — pure ruler geometry,
// screen-aware thickness, ticks, user-resizable clamps.

import { describe, expect, it } from 'vitest';
import {
  RULER_BAR_H_MIN_PX,
  RULER_BAR_H_MAX_PX,
  RULER_TOL_PX,
  RULER_USER_BAR_MIN_PX,
  RULER_USER_BAR_MAX_PX,
  defaultLenFrac,
  resizeBarHPx,
  resizeLenFrac,
  rulerBarH,
  rulerBarHClamp,
  rulerEdgeLine,
  rulerMinLenFrac,
  rulerTicks,
  snapAngle,
  straightenStroke,
} from '../../src/core/ruler';

describe('ruler snapAngle', () => {
  it('snaps near 45° multiples only', () => {
    expect(snapAngle(0.01)).toBe(0);
    expect(snapAngle(Math.PI / 4 + 0.02)).toBe(Math.PI / 4);
    expect(snapAngle(0.2)).toBe(0.2);
  });
});

describe('ruler geometry', () => {
  it('horizontal bar → ticked (top) edge horizontal, half-length wide', () => {
    const edge = rulerEdgeLine({ xF: 0.5, yF: 0.5, angle: 0, lenFrac: 0.5 }, 1000, 1294);
    expect(edge.y1 - edge.y0).toBeLessThan(1e-9);
    expect(edge.x1 - edge.x0 - 0.5).toBeLessThan(1e-9);
  });

  it('wobbly stroke along the edge straightens between projected endpoints', () => {
    const edge = rulerEdgeLine({ xF: 0.5, yF: 0.5, angle: 0, lenFrac: 0.5 }, 1000, 1294);
    const pts = [
      { x: 0.26, y: edge.y0 + 2 / 1294, p: 0.5, t: 0 },
      { x: 0.5, y: edge.y0 - 3 / 1294, p: 0.5, t: 10 },
      { x: 0.72, y: edge.y0 + 4 / 1294, p: 0.5, t: 20 },
    ];
    const seg = straightenStroke(edge, pts, RULER_TOL_PX, 1000, 1294);
    expect(seg).not.toBeNull();
    expect(Math.abs(seg!.x0 - 0.26)).toBeLessThan(0.001);
    expect(Math.abs(seg!.x1 - 0.72)).toBeLessThan(0.001);
    expect(Math.abs(seg!.y0 - seg!.y1)).toBeLessThan(1e-9);
  });

  it('stroke away from the edge does not straighten', () => {
    const edge = rulerEdgeLine({ xF: 0.5, yF: 0.5, angle: 0, lenFrac: 0.5 }, 1000, 1294);
    const far = straightenStroke(
      edge,
      [
        { x: 0.26, y: edge.y0 + 30 / 1294, p: 0.5, t: 0 },
        { x: 0.72, y: edge.y0 + 32 / 1294, p: 0.5, t: 10 },
      ],
      RULER_TOL_PX,
      1000,
      1294,
    );
    expect(far).toBeNull();
  });
});

describe('rulerTicks', () => {
  it('majors 0..5 + halves + minors, all within the bar (final major AT the end)', () => {
    const ticks = rulerTicks(200);
    expect(ticks.length).toBe(21);
    expect(ticks.filter((t) => t.label).map((t) => t.label).join(',')).toBe('0,1,2,3,4,5');
    expect(ticks.every((t) => t.x <= 200)).toBe(true);
    expect(ticks.some((t) => t.len === 13)).toBe(true);
    expect(ticks.some((t) => t.len === 8)).toBe(true);
    expect(ticks.some((t) => t.len === 5)).toBe(true);
  });

  it('short bar → single major, no ticks past the end', () => {
    const shortTicks = rulerTicks(25);
    expect(shortTicks.length).toBe(1);
    expect(shortTicks[0].label).toBe('0');
  });

  it('lengths scale with barH (40 → 15/9, 64 → 24/15/9)', () => {
    const t40 = rulerTicks(200, 40);
    const t64 = rulerTicks(200, 64);
    expect(t40.some((t) => t.len === 15)).toBe(true);
    expect(t40.some((t) => t.len === 9)).toBe(true);
    expect(t64.some((t) => t.len === 24)).toBe(true);
    expect(t64.some((t) => t.len === 15)).toBe(true);
    expect(t64.some((t) => t.len === 9)).toBe(true);
  });

  it('spacing fixed regardless of thickness', () => {
    const t64 = rulerTicks(200, 64);
    expect(t64.filter((t) => t.label).map((t) => t.label).join(',')).toBe('0,1,2,3,4,5');
    expect(t64.every((t) => t.x <= 200)).toBe(true);
  });
});

describe('rulerBarH (screen-aware thickness)', () => {
  it('below-min viewport clamps to min', () => {
    expect(rulerBarH(375, 667)).toBe(RULER_BAR_H_MIN_PX);
  });
  it('huge viewport clamps to max', () => {
    expect(rulerBarH(1920, 1080)).toBe(RULER_BAR_H_MAX_PX);
  });
  it('phone floor / iPad mid / monotonic mid-range', () => {
    expect(rulerBarH(430, 932)).toBe(40);
    expect(rulerBarH(820, 1180)).toBe(62);
    expect(rulerBarH(500, 800)).toBeLessThan(rulerBarH(700, 800));
    expect(rulerBarH(700, 800)).toBeLessThan(rulerBarH(900, 900));
  });
  it('unmeasured/SSR falls back to legacy 34', () => {
    expect(rulerBarH(0, 0)).toBe(34);
    expect(rulerBarH(-1, 500)).toBe(34);
  });
});

describe('rulerEdgeLine barHPx', () => {
  it('barHPx moves the ticked edge by half the thickness', () => {
    const e34 = rulerEdgeLine({ xF: 0.5, yF: 0.5, angle: 0, lenFrac: 0.5 }, 1000, 1294);
    const e64 = rulerEdgeLine({ xF: 0.5, yF: 0.5, angle: 0, lenFrac: 0.5, barHPx: 64 }, 1000, 1294);
    expect(Math.abs(e34.y0 - (0.5 - 17 / 1294))).toBeLessThan(1e-9);
    expect(Math.abs(e64.y0 - (0.5 - 32 / 1294))).toBeLessThan(1e-9);
  });
});

describe('defaultLenFrac', () => {
  it('desktop caps at 0.5', () => {
    expect(defaultLenFrac(1440)).toBe(0.5);
  });
  it('phone floors at 0.6', () => {
    expect(defaultLenFrac(375)).toBe(0.6);
  });
  it('monotonic mid-range, inside (0.5, 0.6)', () => {
    expect(defaultLenFrac(600)).toBeGreaterThan(defaultLenFrac(900));
    expect(defaultLenFrac(600)).toBeGreaterThan(0.5);
    expect(defaultLenFrac(600)).toBeLessThan(0.6);
  });
});

describe('user-resizable ruler clamps', () => {
  it('rulerBarHClamp: floors thin grips, phone cap 59 (0.15×390), desktop cap', () => {
    expect(rulerBarHClamp(10, 390, 844)).toBe(RULER_USER_BAR_MIN_PX);
    expect(rulerBarHClamp(500, 390, 844)).toBe(59);
    expect(rulerBarHClamp(500, 1920, 1080)).toBe(RULER_USER_BAR_MAX_PX);
    expect(rulerBarHClamp(50, 1920, 1080)).toBe(50);
  });
  it('rulerBarHClamp: unmeasured screen floors at min', () => {
    expect(rulerBarHClamp(50, 0, 0)).toBe(RULER_USER_BAR_MIN_PX);
  });
  it('rulerMinLenFrac: 140px floor as a fraction, full range when unmeasured', () => {
    expect(Math.abs(rulerMinLenFrac(700) - 0.2)).toBeLessThan(1e-9);
    expect(rulerMinLenFrac(100)).toBe(1);
    expect(rulerMinLenFrac(0)).toBe(1);
  });

  const rl = { xF: 0.5, yF: 0.5, angle: 0, lenFrac: 0.5 };

  it('resizeLenFrac: center-fixed — center floors, page edge maxes, 25% → 0.5', () => {
    expect(resizeLenFrac(rl, { xF: 0.5, yF: 0.5 }, 800, 600)).toBe(rulerMinLenFrac(800));
    expect(resizeLenFrac(rl, { xF: 0, yF: 0.5 }, 800, 600)).toBe(1);
    expect(Math.abs(resizeLenFrac(rl, { xF: 0.25, yF: 0.5 }, 800, 600) - 0.5)).toBeLessThan(1e-9);
  });

  it('resizeLenFrac: rotated 90° measures along the (now vertical) bar axis', () => {
    expect(Math.abs(resizeLenFrac({ ...rl, angle: Math.PI / 2 }, { xF: 0.5, yF: 0.25 }, 800, 800) - 0.5)).toBeLessThan(1e-9);
  });

  it('resizeBarHPx: 30px off-center → 60px bar, center floors, phone caps at 59', () => {
    expect(resizeBarHPx(rl, { xF: 0.5, yF: 0.5 - 30 / 600 }, 800, 600, 1920, 1080)).toBe(60);
    expect(resizeBarHPx(rl, { xF: 0.5, yF: 0.5 }, 800, 600, 1920, 1080)).toBe(RULER_USER_BAR_MIN_PX);
    expect(resizeBarHPx(rl, { xF: 0.5, yF: 0 }, 800, 600, 390, 844)).toBe(59);
  });

  it('resizeBarHPx: rotated 90° measures perpendicular (now horizontal)', () => {
    expect(resizeBarHPx({ ...rl, angle: Math.PI / 2 }, { xF: 0.5 - 30 / 800, yF: 0.5 }, 800, 600, 1920, 1080)).toBe(60);
  });
});
