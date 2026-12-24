// convenience.ts — the one-call annotate-a-PDF surface: open → (host draws) →
// export back. In-memory NoteStore fake + fake pdfjs doc, no DOM.

import { describe, expect, it } from 'vitest';
import { PDFDocument, StandardFonts, rgb } from '@cantoo/pdf-lib';
import { exportAnnotatedPdf, imageDimensionsFromBytes, openImageAsNotebook, openPdfAsNotebook } from '../../src/pdf/convenience';
import type { UnderlayPdfDoc } from '../../src/pdf/importPdf';
import type { AssetRecord, NoteNotebook, NotePage } from '../../src/core/model';
import type { NoteStore } from '../../src/core/store';
import { createPage } from '../../src/core/model';

// ---- in-memory NoteStore (mirrors the Dart MemoryNoteStore semantics) ----
function memoryStore(): NoteStore & { seedAsset(rec: AssetRecord): void } {
  const notebooks = new Map<string, NoteNotebook>();
  const pages = new Map<string, NotePage>();
  const assets = new Map<string, AssetRecord>();
  return {
    async listNotebooks() {
      return [...notebooks.values()].sort((a, b) => b.updatedAt - a.updatedAt);
    },
    async getNotebook(id) {
      return notebooks.get(id) ?? null;
    },
    async putNotebook(nb) {
      notebooks.set(nb.id, nb);
    },
    async deleteNotebookCascade(id) {
      notebooks.delete(id);
      for (const [pid, p] of pages) if (p.notebookId === id) pages.delete(pid);
      for (const [aid, a] of assets) if (a.notebookId === id) assets.delete(aid);
    },
    async listPages(notebookId) {
      return [...pages.values()].filter((p) => p.notebookId === notebookId).sort((a, b) => a.order - b.order);
    },
    async putPage(p) {
      pages.set(p.id, p);
    },
    async putPages(list) {
      for (const p of list) pages.set(p.id, p);
    },
    async deletePage(pageId) {
      pages.delete(pageId);
    },
    async putAsset(rec) {
      assets.set(rec.id, rec);
    },
    async getAsset(id) {
      return assets.get(id) ?? null;
    },
    async deleteAssets(ids) {
      for (const id of ids) assets.delete(id);
    },
    async storageUsage() {
      return null;
    },
    seedAsset(rec) {
      assets.set(rec.id, rec);
    },
  };
}

// ---- fake pdfjs doc: 2 pages with fixed viewport sizes ----
function fakeDoc(sizes: Array<{ width: number; height: number }>): UnderlayPdfDoc {
  return {
    numPages: sizes.length,
    async getPage(i: number) {
      const { width, height } = sizes[i - 1];
      return {
        getViewport: ({ scale }: { scale: number }) => ({ width: width * scale, height: height * scale }),
      };
    },
    async destroy() {},
  };
}

// a minimal 2-page source PDF (blank pages, known sizes)
async function sourcePdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.addPage([595.28, 841.89]);
  const p1 = doc.addPage([500, 700]);
  const f = await doc.embedFont(StandardFonts.Helvetica);
  p1.drawText('SOURCE PAGE TWO', { x: 40, y: 600, size: 20, font: f, color: rgb(0, 0, 0) });
  return new Uint8Array(await doc.save());
}

describe('openPdfAsNotebook', () => {
  it('creates one notebook with per-PDF-page underlay pages + pdf asset', async () => {
    const store = memoryStore();
    const bytes = await sourcePdf();
    const { notebookId } = await openPdfAsNotebook(store, bytes, {
      fileName: 'Scan.pdf',
      loadDocument: async () => fakeDoc([{ width: 595.28, height: 841.89 }, { width: 500, height: 700 }]),
    });

    const nb = await store.getNotebook(notebookId);
    expect(nb?.name).toBe('Scan');
    const pages = await store.listPages(notebookId);
    expect(pages.length).toBe(2);
    expect(pages[0].underlay).toEqual({ assetId: `pdf-${notebookId}`, pageIndex: 0 });
    expect(pages[1].underlay?.pageIndex).toBe(1);
    expect(Math.abs(pages[1].aspect - 700 / 500)).toBeLessThan(1e-9);

    const asset = await store.getAsset(`pdf-${notebookId}`);
    expect(asset?.kind).toBe('pdf');
    expect(new Uint8Array(await asset!.blob.arrayBuffer()).length).toBe(bytes.length);
  });

  it('strips the .pdf extension and survives an empty base name', async () => {
    const store = memoryStore();
    const bytes = await sourcePdf();
    const a = await openPdfAsNotebook(store, bytes, { fileName: 'report.PDF', loadDocument: async () => fakeDoc([{ width: 500, height: 700 }]) });
    expect((await store.getNotebook(a.notebookId))?.name).toBe('report');
    const b = await openPdfAsNotebook(store, bytes, { fileName: '', loadDocument: async () => fakeDoc([{ width: 500, height: 700 }]) });
    expect((await store.getNotebook(b.notebookId))?.name).toBe('Imported PDF');
  });
});

describe('exportAnnotatedPdf', () => {
  it('round-trips: import → draw → export keeps page count and underlay content', async () => {
    const store = memoryStore();
    const bytes = await sourcePdf();
    const { notebookId } = await openPdfAsNotebook(store, bytes, {
      fileName: 'Scan.pdf',
      loadDocument: async () => fakeDoc([{ width: 595.28, height: 841.89 }, { width: 500, height: 700 }]),
    });

    // host draws: a stroke + a text on page 2
    const pages = await store.listPages(notebookId);
    pages[1].strokes = [
      { id: 's1', kind: 'pen', color: '#dc2626', widthFrac: 0.004, points: [{ x: 0.1, y: 0.1, p: 0.5 }, { x: 0.6, y: 0.4, p: 0.5 }] },
    ];
    pages[1].texts = [{ id: 't1', x: 0.1, y: 0.3, fontSizeFrac: 0.03, color: '#1f2937', text: 'ANNOTATED HERE' }];
    await store.putPages(pages);

    const out = await exportAnnotatedPdf(store, notebookId);
    expect(out.name).toBe('Scan.pdf');
    const doc = await PDFDocument.load(out.bytes);
    expect(doc.getPageCount()).toBe(2);
    expect(Math.abs(doc.getPage(1).getWidth() - 500)).toBeLessThan(0.01);
    const text = (await doc.getPage(1).extractContents())
      .filter((as) => as.kind === 'text')
      .map((as) => as.getText?.() ?? '')
      .join(' ');
    expect(text.includes('SOURCE PAGE TWO')).toBe(true); // underlay burned
    expect(text.includes('ANNOTATED HERE')).toBe(true); // annotation burned
  });

  it("onMissingUnderlay 'blank' keeps the page (default), 'skip' drops it", async () => {
    const store = memoryStore();
    const bytes = await sourcePdf();
    const { notebookId } = await openPdfAsNotebook(store, bytes, {
      fileName: 'X.pdf',
      loadDocument: async () => fakeDoc([{ width: 500, height: 700 }]),
    });
    // a plain (non-underlay) page the host added
    const plain = createPage(notebookId, 1, 1.4142);
    plain.texts = [{ id: 't9', x: 0.1, y: 0.1, fontSizeFrac: 0.03, color: '#111827', text: 'PLAIN PAGE NOTE' }];
    await store.putPage(plain);
    // simulate a wiped asset store (e.g. storage eviction)
    await store.deleteAssets([`pdf-${notebookId}`]);

    const blank = await exportAnnotatedPdf(store, notebookId);
    expect((await PDFDocument.load(blank.bytes)).getPageCount()).toBe(2);

    // skip drops ONLY the missing-underlay page; the plain page stays
    const skipped = await exportAnnotatedPdf(store, notebookId, { onMissingUnderlay: 'skip' });
    const doc = await PDFDocument.load(skipped.bytes);
    expect(doc.getPageCount()).toBe(1);
    expect(Math.abs(doc.getPage(0).getWidth() - 595.28)).toBeLessThan(0.01);
    const text = (await doc.getPage(0).extractContents())
      .filter((as) => as.kind === 'text')
      .map((as) => as.getText?.() ?? '')
      .join(' ');
    expect(text.includes('PLAIN PAGE NOTE')).toBe(true);
  });

  it('throws on an unknown notebook id', async () => {
    const store = memoryStore();
    await expect(exportAnnotatedPdf(store, 'nope')).rejects.toThrow(/not found/);
  });
});

describe('createPage integration', () => {
  it('host-added blank page exports alongside underlay pages', async () => {
    const store = memoryStore();
    const { notebookId } = await openPdfAsNotebook(store, await sourcePdf(), {
      fileName: 'X.pdf',
      loadDocument: async () => fakeDoc([{ width: 500, height: 700 }]),
    });
    const nb = await store.getNotebook(notebookId)!;
    const extra = createPage(notebookId, 1, 1.4142);
    extra.texts = [{ id: 't2', x: 0.1, y: 0.1, fontSizeFrac: 0.03, color: '#111827', text: 'BLANK PAGE NOTE' }];
    await store.putPage(extra);
    if (nb) {
      nb.pageCount = 2;
      await store.putNotebook(nb);
    }
    const out = await exportAnnotatedPdf(store, notebookId);
    expect((await PDFDocument.load(out.bytes)).getPageCount()).toBe(2);
  });
});

// 1×1 opaque PNG
const PNG_BYTES = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='),
  (c) => c.charCodeAt(0),
);

// minimal JPEG framing: SOI + APP0 + SOF0 (400×300) — enough for the parser
function jpegBytes(width: number, height: number): Uint8Array {
  return Uint8Array.from([
    0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00,
    0xff, 0xc0, 0x00, 0x11, 0x08, (height >> 8) & 0xff, height & 0xff, (width >> 8) & 0xff, width & 0xff, 0x03, 0x01, 0x11, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01,
    0xff, 0xda, 0x00, 0x0c, 0x03, 0x01, 0x00, 0x02, 0x11, 0x03, 0x11, 0x00, 0x3f, 0x00,
  ]);
}

describe('imageDimensionsFromBytes', () => {
  it('reads PNG IHDR dimensions', () => {
    expect(imageDimensionsFromBytes(PNG_BYTES)).toEqual({ width: 1, height: 1 });
  });
  it('reads JPEG SOF dimensions', () => {
    expect(imageDimensionsFromBytes(jpegBytes(400, 300))).toEqual({ width: 400, height: 300 });
  });
  it('returns null for non-images and truncated headers', () => {
    expect(imageDimensionsFromBytes(new Uint8Array([1, 2, 3]))).toBeNull();
    expect(imageDimensionsFromBytes(new TextEncoder().encode('not an image'))).toBeNull();
    expect(imageDimensionsFromBytes(PNG_BYTES.slice(0, 20))).toBeNull();
  });
});

describe('openImageAsNotebook', () => {
  it('creates a one-page notebook with the image full-bleed; export burns it', async () => {
    const store = memoryStore();
    const { notebookId } = await openImageAsNotebook(store, PNG_BYTES, { fileName: 'photo.png' });

    const nb = await store.getNotebook(notebookId);
    expect(nb?.name).toBe('photo');
    const pages = await store.listPages(notebookId);
    expect(pages.length).toBe(1);
    expect(pages[0].underlay).toBeUndefined();
    expect(pages[0].images.length).toBe(1);
    expect(pages[0].images[0].wFrac).toBe(1);
    expect(pages[0].images[0].x).toBe(0);

    const asset = await store.getAsset(pages[0].images[0].assetId);
    expect(asset?.kind).toBe('image');
    expect(asset?.mime).toBe('image/png');

    // annotate over the image, then export: image + ink both burned
    pages[0].strokes = [
      { id: 's1', kind: 'pen', color: '#dc2626', widthFrac: 0.004, points: [{ x: 0.1, y: 0.1, p: 0.5 }, { x: 0.5, y: 0.5, p: 0.5 }] },
    ];
    await store.putPages(pages);
    const out = await exportAnnotatedPdf(store, notebookId);
    expect(out.name).toBe('photo.pdf');
    const buf = Buffer.from(out.bytes);
    expect(buf.includes('/Image')).toBe(true);
    const doc = await PDFDocument.load(out.bytes);
    expect(doc.getPageCount()).toBe(1);
  });

  it('accepts JPEG and names correctly', async () => {
    const store = memoryStore();
    const { notebookId } = await openImageAsNotebook(store, jpegBytes(400, 300), { fileName: 'scan.JPG' });
    const pages = await store.listPages(notebookId);
    expect(Math.abs(pages[0].aspect - 300 / 400)).toBeLessThan(1e-9);
    const asset = await store.getAsset(pages[0].images[0].assetId);
    expect(asset?.mime).toBe('image/jpeg');
  });

  it('rejects unsupported formats in Node (no canvas to re-encode)', async () => {
    const store = memoryStore();
    const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);
    await expect(openImageAsNotebook(store, webp, { fileName: 'pic.webp' })).rejects.toThrow(/unsupported image/);
  });
});
