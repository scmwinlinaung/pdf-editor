// Ported from the repo smoke suite (section 34) — decimate/simplify/smooth,
// live width interpolation, pressure/velocity width, prediction.

import { describe, expect, it } from 'vitest';
import * as sm from '../../src/core/smoothing';
import * as width from '../../src/core/width';
import * as predict from '../../src/core/predict';

const mk = (n: number, x: (i: number) => number = (i) => i / n, y: (i: number) => number = () => 0.5) =>
  Array.from({ length: n }, (_, i) => ({ x: x(i), y: y(i), p: 0.6, t: i * 8 }));

describe('decimate', () => {
  it('enforces min spacing against last kept sample', () => {
    const decimated = sm.decimate(mk(100, (i) => i / 100, () => 0.5), 20, 1.414);
    let allFar = true;
    for (let i = 1; i < decimated.length; i++) {
      const dx = (decimated[i].x - decimated[i - 1].x) * 1000;
      const dy = (decimated[i].y - decimated[i - 1].y) * 1000 * 1.414;
      if (Math.hypot(dx, dy) < 20 - 1e-6) allFar = false;
    }
    expect(allFar).toBe(true);
    expect(decimated.length).toBeGreaterThanOrEqual(2);
    expect(decimated.length).toBeLessThan(100);
  });

  it('keeps first sample', () => {
    const decimated = sm.decimate(mk(100), 20, 1.414);
    expect(decimated[0].x).toBe(0);
    expect(decimated[0].y).toBe(0.5);
  });
});

describe('rdpSimplify', () => {
  it('reduces collinear run to endpoints', () => {
    const pts = Array.from({ length: 50 }, (_, i) => ({ x: i / 49, y: 0.5 }));
    expect(sm.rdpSimplify(pts, 1, 1.414).length).toBe(2);
  });

  it('keeps corner points', () => {
    const zigzag = Array.from({ length: 9 }, (_, i) => ({ x: i / 8, y: i % 2 === 0 ? 0.4 : 0.6 }));
    const kept = sm.rdpSimplify(zigzag, 1, 1);
    expect(kept.length).toBeGreaterThan(2);
    expect(kept[0].x).toBe(0);
    expect(kept[kept.length - 1].x).toBe(1);
  });
});

describe('chaikinSmooth', () => {
  const zigzag = Array.from({ length: 9 }, (_, i) => ({ x: i / 8, y: i % 2 === 0 ? 0.4 : 0.6 }));

  it('preserves endpoints', () => {
    const smoothed = sm.chaikinSmooth(zigzag, 1);
    expect(smoothed[0].x).toBe(0);
    expect(smoothed[smoothed.length - 1].x).toBe(1);
    expect(smoothed.length).toBeGreaterThan(zigzag.length);
  });

  it('interpolates live widths (wf) — 0.75/0.25 blends', () => {
    const wzig = zigzag.map((p, i) => ({ ...p, wf: 0.01 + i * 0.001 }));
    const wSmoothed = sm.chaikinSmooth(wzig, 1);
    expect(wSmoothed[0].wf).toBe(0.01);
    expect(wSmoothed[1].wf! - (0.01 * 0.75 + 0.011 * 0.25)).toBeLessThan(1e-9);
    expect(wSmoothed[2].wf! - (0.01 * 0.25 + 0.011 * 0.75)).toBeLessThan(1e-9);
  });

  it('leaves wf undefined when input lacks it', () => {
    const smoothed = sm.chaikinSmooth(zigzag, 1);
    expect(smoothed.every((p) => p.wf === undefined)).toBe(true);
  });
});

describe('quad segments + length', () => {
  const pts = Array.from({ length: 50 }, (_, i) => ({ x: i / 49, y: 0.5 }));

  it('buildQuadSegments yields n-1 segments with monotone ends', () => {
    const quads = sm.buildQuadSegments(pts);
    expect(quads.length).toBe(pts.length - 1);
    expect(quads[quads.length - 1].x).toBe(1);
  });

  it('strokeLengthPx straight line ~1000px', () => {
    expect(Math.abs(sm.strokeLengthPx(pts, 1) - 1000)).toBeLessThan(2);
  });

  it('strokeLengthPx single point = 0', () => {
    expect(sm.strokeLengthPx([{ x: 0.2, y: 0.3 }], 1)).toBe(0);
  });
});

describe('width', () => {
  it('effectivePressure pen passthrough+clamp', () => {
    expect(width.effectivePressure(0.8, 'pen')).toBe(0.8);
    expect(width.effectivePressure(0, 'pen')).toBe(0.35);
  });

  it('effectivePressure mouse/touch pinned 0.5', () => {
    expect(width.effectivePressure(0.9, 'mouse')).toBe(0.5);
    expect(width.effectivePressure(0, 'touch')).toBe(0.5);
  });

  it('smoothPressure EMA', () => {
    expect(Math.abs(width.smoothPressure(0, 1, 0.35) - 0.35)).toBeLessThan(1e-9);
  });

  it('segmentWidthPx monotonic in pressure (pen)', () => {
    const wLow = width.segmentWidthPx({ baseWidthPx: 10, pressure: 0.1, speedPxPerMs: 0, prevPx: 0, kind: 'pen' });
    const wHigh = width.segmentWidthPx({ baseWidthPx: 10, pressure: 0.9, speedPxPerMs: 0, prevPx: 0, kind: 'pen' });
    expect(wHigh).toBeGreaterThan(wLow);
  });

  it('velocity taper thins fast strokes', () => {
    const wFast = width.segmentWidthPx({ baseWidthPx: 10, pressure: 0.6, speedPxPerMs: 5, prevPx: 0, kind: 'pen' });
    const wSlow = width.segmentWidthPx({ baseWidthPx: 10, pressure: 0.6, speedPxPerMs: 0, prevPx: 0, kind: 'pen' });
    expect(wFast).toBeLessThan(wSlow);
  });

  it('blends toward previous width', () => {
    const wSlow = width.segmentWidthPx({ baseWidthPx: 10, pressure: 0.6, speedPxPerMs: 0, prevPx: 0, kind: 'pen' });
    const wPrev = width.segmentWidthPx({ baseWidthPx: 10, pressure: 0.6, speedPxPerMs: 0, prevPx: 20, kind: 'pen' });
    expect(wPrev).toBeGreaterThan(wSlow);
  });

  it('highlighter constant ×4.5', () => {
    const wHi = width.segmentWidthPx({ baseWidthPx: 10, pressure: 0.9, speedPxPerMs: 9, prevPx: 0, kind: 'highlighter' });
    expect(Math.abs(wHi - 45)).toBeLessThan(1e-9);
  });

  it('strokeWidthsPx length matches points', () => {
    const widths = width.strokeWidthsPx(mk(20), 10, 'pen');
    expect(widths.length).toBe(20);
    expect(widths.every((w) => w > 0)).toBe(true);
  });

  it('uses sample pressure directly (no double EMA)', () => {
    const widthsDirect = width.strokeWidthsPx([{ p: 0.2 }, { p: 0.9 }], 10, 'pen');
    const expDirect = width.segmentWidthPx({ baseWidthPx: 10, pressure: 0.9, speedPxPerMs: 0, prevPx: widthsDirect[0], kind: 'pen' });
    expect(Math.abs(widthsDirect[1] - expDirect)).toBeLessThan(1e-9);
  });
});

describe('predictPoint', () => {
  const now = 1000;
  const samples = [
    { x: 0.0, y: 0.0, p: 0.5, t: now - 32 },
    { x: 0.01, y: 0.0, p: 0.5, t: now - 16 },
    { x: 0.02, y: 0.0, p: 0.5, t: now },
  ];

  it('extrapolates along velocity', () => {
    const p1 = predict.predictPoint(samples, now);
    expect(p1).not.toBeNull();
    expect(p1!.x).toBeGreaterThan(0.02);
    expect(Math.abs(p1!.y)).toBeLessThan(1e-9);
  });

  it('null for <2 samples', () => {
    expect(predict.predictPoint([samples[0]], now)).toBeNull();
  });

  it('null on stale input', () => {
    expect(predict.predictPoint(samples.map((s) => ({ ...s, t: s.t - 500 })), now)).toBeNull();
  });

  it('null for stationary tip', () => {
    expect(predict.predictPoint([samples[0], { ...samples[2], x: samples[0].x }], now)).toBeNull();
  });
});
