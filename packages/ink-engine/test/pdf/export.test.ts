// Ported from the repo smoke suite (sections 37, 40 + 48 export half) —
// PDF burn: fractions → points, Y-flip, text/shapes/images, underlay pages,
// plus the PDF-import aspect math. Self-contained: embeds a tiny 1×1 PNG
// instead of reading a site asset.

import { describe, expect, it } from 'vitest';
import { PDFDocument, StandardFonts, rgb } from '@cantoo/pdf-lib';
import { exportNotebookToPdf, wrapLines } from '../../src/pdf/exportPdf';
import { aspectsFromViewportSizes } from '../../src/pdf/importPdf';
import * as model from '../../src/core/model';

// 1×1 opaque PNG — the smallest valid bitmap pdf-lib will embed.
const PNG_BYTES = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='),
  (c) => c.charCodeAt(0),
);

describe('wrapLines', () => {
  it('greedy wrap + newline handling', () => {
    const lines = wrapLines('aaaa bbbb cccc\n\ndone', (s) => s.length, 9);
    expect(lines.length).toBe(4);
    expect(lines[0]).toBe('aaaa bbbb');
    expect(lines[2]).toBe('');
    expect(lines[3]).toBe('done');
  });
});

describe('exportNotebookToPdf', () => {
  it('burns ink + text + shapes as vectors on an A4-aspect page', async () => {
    const page = model.createPage('nb1', 0, 1.4142);
    page.strokes = [
      {
        id: 's1',
        kind: 'pen',
        color: '#dc2626',
        widthFrac: 0.004,
        points: [{ x: 0.1, y: 0.1, p: 0.5 }, { x: 0.5, y: 0.5, p: 0.5 }, { x: 0.8, y: 0.3, p: 0.5 }],
        widths: [0.004, 0.006, 0.004],
      },
      { id: 's2', kind: 'highlighter', color: '#eab308', widthFrac: 0.02, points: [{ x: 0.1, y: 0.2 }, { x: 0.6, y: 0.2 }] },
    ];
    page.texts = [{ id: 't1', x: 0.1, y: 0.05, fontSizeFrac: 0.03, color: '#1f2937', text: 'HELLO BURNED NOTE' }];
    page.shapes = [{ id: 'sh1', kind: 'ellipse', x0: 0.1, y0: 0.6, x1: 0.5, y1: 0.9, color: '#2563eb', widthFrac: 0.004 }];

    const blob = await exportNotebookToPdf({ paper: 'a4', pages: [page] });
    const doc = await PDFDocument.load(new Uint8Array(await blob.arrayBuffer()));
    expect(doc.getPageCount()).toBe(1);
    expect(Math.abs(doc.getPage(0).getHeight() / doc.getPage(0).getWidth() - 1.4142)).toBeLessThan(0.01);

    const assets = await doc.getPage(0).extractContents();
    const text = assets.filter((as) => as.kind === 'text').map((as) => as.getText?.() ?? '').join(' ');
    expect(text.includes('HELLO BURNED NOTE')).toBe(true);
    expect(assets.filter((as) => as.kind === 'graphics').length).toBeGreaterThan(0);
  });

  it('underlay page keeps source size, annotation burned on top', async () => {
    const srcDoc = await PDFDocument.create();
    const f = await srcDoc.embedFont(StandardFonts.Helvetica);
    const p0 = srcDoc.addPage([500, 700]);
    p0.drawText('UNDERLAY SOURCE', { x: 40, y: 620, size: 22, font: f, color: rgb(0, 0, 0) });
    const bytes = await srcDoc.save();

    const upage = model.createPage('nb1', 1, 1.4);
    upage.underlay = { assetId: 'pdf-x', pageIndex: 0 };
    upage.texts = [{ id: 't2', x: 0.1, y: 0.2, fontSizeFrac: 0.03, color: '#dc2626', text: 'ANNOTATION ON TOP' }];

    const blob2 = await exportNotebookToPdf({
      paper: 'a4',
      pages: [upage],
      loadUnderlayBytes: async () => bytes,
    });
    const doc2 = await PDFDocument.load(new Uint8Array(await blob2.arrayBuffer()));
    expect(Math.abs(doc2.getPage(0).getWidth() - 500)).toBeLessThan(0.01);

    const assets2 = await doc2.getPage(0).extractContents();
    const all = assets2.filter((as) => as.kind === 'text').map((as) => as.getText?.() ?? '').join(' ');
    expect(all.includes('ANNOTATION ON TOP')).toBe(true);
  });

  it('placed image burned as an /Image XObject (bytes grow vs no image)', async () => {
    const epage = model.createPage('nb1', 0, 1.4142);
    epage.images = [{ id: 'i1', assetId: 'pic', x: 0.2, y: 0.1, wFrac: 0.3, aspect: 1 }];
    const withImg = Buffer.from(
      await (await exportNotebookToPdf({ paper: 'a4', pages: [epage], loadImageBytes: async () => PNG_BYTES })).arrayBuffer(),
    );
    const noImg = Buffer.from(await (await exportNotebookToPdf({ paper: 'a4', pages: [epage] })).arrayBuffer());
    expect(withImg.includes('/Image')).toBe(true);
    expect(withImg.length).toBeGreaterThan(noImg.length);
  });
});

describe('aspectsFromViewportSizes', () => {
  it('computes h/w per page', () => {
    const aspects = aspectsFromViewportSizes([
      { width: 595.28, height: 841.89 },
      { width: 841.89, height: 595.28 },
      { width: 500, height: 700 },
    ]);
    expect(aspects.length).toBe(3);
    expect(Math.abs(aspects[0] - 841.89 / 595.28)).toBeLessThan(1e-9);
    expect(aspects[1]).toBeLessThan(1);
    expect(Math.abs(aspects[2] - 1.4)).toBeLessThan(0.01);
  });

  it('guards zero width', () => {
    expect(aspectsFromViewportSizes([{ width: 0, height: 700 }])[0]).toBe(1.4142);
  });
});
