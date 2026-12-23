// Ported from the repo smoke suite (section 48, package-side half) —
// image placement/move/resize math, hit-testing, migration guards.

import { describe, expect, it } from 'vitest';
import {
  IMAGE_MIN_W_FRAC,
  imageHFrac,
  insertImageFrac,
  moveImageFrac,
  resizeImageCornerFrac,
} from '../../src/core/image';
import { findImageAt } from '../../src/core/hitTest';
import * as model from '../../src/core/model';

const A4 = 1.4142;

describe('image placement', () => {
  it('square photo centers at half width', () => {
    const ins = insertImageFrac('a1', 1.0, A4);
    expect(Math.abs(ins.x - 0.25)).toBeLessThan(1e-9);
    expect(Math.abs(ins.wFrac - 0.5)).toBeLessThan(1e-9);
  });

  it('tall photo shrinks to fit the page height', () => {
    const tall = insertImageFrac('a1', 4.0, A4);
    expect(imageHFrac(tall, A4)).toBeLessThanOrEqual(0.8 + 1e-9);
  });
});

describe('image move', () => {
  it('clamped inside the page', () => {
    const ins = insertImageFrac('a1', 1.0, A4);
    const moved = moveImageFrac({ ...ins }, 5, 5, A4);
    expect(Math.abs(moved.x - (1 - ins.wFrac))).toBeLessThan(1e-9);
    expect(moved.y).toBeLessThanOrEqual(1 - imageHFrac(moved, A4) + 1e-9);
  });

  it('never leaves the page at the top-left', () => {
    const ins = insertImageFrac('a1', 1.0, A4);
    const movedOff = moveImageFrac(ins, -5, -5, A4);
    expect(movedOff.x).toBe(0);
    expect(movedOff.y).toBe(0);
  });
});

describe('image resize (aspect-locked corners)', () => {
  const item = { id: 'i1', assetId: 'a1', x: 0.2, y: 0.2, wFrac: 0.4, aspect: 1.0 };

  it('opposite (se) corner stays anchored', () => {
    const r = resizeImageCornerFrac(item, 'nw', 0.6, 0.9, A4);
    expect(Math.abs(r.x + r.wFrac - 0.6)).toBeLessThan(1e-9);
  });

  it('bottom edge stays put', () => {
    const r = resizeImageCornerFrac(item, 'nw', 0.6, 0.9, A4);
    expect(r.y + imageHFrac(r, A4) - (item.y + imageHFrac(item, A4))).toBeLessThan(0.01);
  });

  it('crossing the anchor floors at min width', () => {
    const rMin = resizeImageCornerFrac(item, 'nw', 0.605, 0.9, A4);
    expect(Math.abs(rMin.wFrac - IMAGE_MIN_W_FRAC)).toBeLessThan(1e-9);
  });

  it('tall photo caps at the page bottom', () => {
    const rCap = resizeImageCornerFrac({ ...item, aspect: 4 }, 'se', 0.9, 0.9, A4);
    expect(imageHFrac(rCap, A4)).toBeLessThanOrEqual(0.8 + 1e-9);
  });
});

describe('findImageAt', () => {
  const imgs = [
    { id: 'i1', assetId: 'a1', x: 0.2, y: 0.2, wFrac: 0.4, aspect: 1.0 },
    { id: 'i2', assetId: 'a2', x: 0.55, y: 0.5, wFrac: 0.3, aspect: 1 },
  ];

  it('bbox hit, topmost first', () => {
    expect(findImageAt(imgs, 0.6, 0.55, A4)?.id).toBe('i2');
    expect(findImageAt(imgs, 0.25, 0.25, A4)?.id).toBe('i1');
  });

  it('miss returns null', () => {
    expect(findImageAt(imgs, 0.01, 0.01, A4)).toBeNull();
  });
});

describe('image migration', () => {
  it('images migrate, garbage rows dropped', () => {
    const migrated = model.migratePage({
      id: 'p1',
      notebookId: 'n1',
      aspect: A4,
      strokes: [],
      texts: [],
      shapes: [],
      images: [
        { id: 'i1', assetId: 'a1', x: 0.1, y: 0.1, wFrac: 0.3, aspect: 1 },
        { id: 'bad', assetId: 'a2', x: 'x', y: 0, wFrac: 0.3, aspect: 1 },
        { id: 'bad2', assetId: 'a2', x: 0.1, y: 0, wFrac: 0.0001, aspect: 1 },
        { id: 'bad3', assetId: 'a2', x: 0.1, y: 0, wFrac: 0.3, aspect: 999 },
      ],
    });
    expect(migrated?.images.length).toBe(1);
    expect(migrated!.images[0].id).toBe('i1');
  });

  it('legacy pages get an empty images list', () => {
    const legacy = model.migratePage({ id: 'p2', notebookId: 'n1', aspect: A4 });
    expect(Array.isArray(legacy?.images)).toBe(true);
    expect(legacy!.images.length).toBe(0);
  });
});
