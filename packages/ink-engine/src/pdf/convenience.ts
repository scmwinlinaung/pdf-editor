// One-call annotation surface for hosts: PDF bytes in → annotatable notebook,
// notebook → annotated PDF bytes out. Thin composition over importPdfAsNotebook
// + exportNotebookToPdf with the store wired in, so a host that already has a
// NoteStore never touches the underlay/asset plumbing.

import type { NoteStore } from '../core';
import { createNotebook, createPage, newId, type NoteImageItem } from '../core/model';
import { importPdfAsNotebook, type UnderlayPdfDoc } from './importPdf';
import { exportNotebookToPdf } from './exportPdf';

export interface OpenPdfOptions {
  fileName: string;
  mime?: string;
  /** load a pdfjs-style document from raw bytes (host owns worker setup) */
  loadDocument(data: Uint8Array): Promise<UnderlayPdfDoc>;
}

/**
 * Open PDF bytes as a new annotatable notebook: one page per PDF page with
 * the PDF as a stored underlay asset. Returns the notebook id (object shape
 * so a future dispose/release slot is not a breaking change).
 */
export async function openPdfAsNotebook(
  store: NoteStore,
  bytes: Uint8Array,
  opts: OpenPdfOptions,
): Promise<{ notebookId: string }> {
  const notebookId = await importPdfAsNotebook(bytes, opts.fileName, opts.mime ?? 'application/pdf', {
    store,
    loadDocument: opts.loadDocument,
  });
  return { notebookId };
}

export interface ExportAnnotatedPdfOptions {
  /** pages whose PDF underlay asset is missing: keep as blank (default) or drop */
  onMissingUnderlay?: 'skip' | 'blank';
  /** ruled writing lines on plain pages (matches the on-screen paper) */
  ruled?: boolean;
}

/**
 * Flatten a notebook (ink + shapes + text) back onto its PDF underlay pages.
 * Underlay and placed-image bytes are resolved through the store's assets.
 */
export async function exportAnnotatedPdf(
  store: NoteStore,
  notebookId: string,
  opts: ExportAnnotatedPdfOptions = {},
): Promise<{ bytes: Uint8Array; name: string }> {
  const nb = await store.getNotebook(notebookId);
  if (!nb) throw new Error(`exportAnnotatedPdf: notebook ${notebookId} not found`);
  const pages = await store.listPages(notebookId);
  const usable =
    opts.onMissingUnderlay === 'skip'
      ? await filterPagesWithUnderlay(store, pages)
      : pages;
  const blob = await exportNotebookToPdf({
    paper: nb.paper,
    ...(nb.ruled ? { ruled: true } : {}),
    pages: usable,
    loadUnderlayBytes: (assetId) => assetBytes(store, assetId),
    loadImageBytes: (assetId) => assetBytes(store, assetId),
  });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  return { bytes, name: `${nb.name || 'notes'}.pdf` };
}

async function assetBytes(store: NoteStore, assetId: string): Promise<Uint8Array | null> {
  const rec = await store.getAsset(assetId);
  if (!rec) return null;
  return new Uint8Array(await rec.blob.arrayBuffer());
}

async function filterPagesWithUnderlay(store: NoteStore, pages: Awaited<ReturnType<NoteStore['listPages']>>) {
  const assetIds = new Set(pages.map((p) => p.underlay?.assetId).filter((v): v is string => !!v));
  const missing = new Set<string>();
  for (const id of assetIds) {
    if (!(await store.getAsset(id))) missing.add(id);
  }
  return pages.filter((p) => !p.underlay || !missing.has(p.underlay.assetId));
}

// ---------------------------------------------------------------------------
// Image import — an image opens as a one-page notebook with the image as a
// full-bleed placed item (page aspect = image aspect). Ink renders on top and
// exportAnnotatedPdf burns image + ink together; no underlay machinery needed.
// ---------------------------------------------------------------------------

export interface OpenImageOptions {
  fileName: string;
  mime?: string;
}

/**
 * Sniff image dimensions from PNG (IHDR) or JPEG (SOF) header bytes — pure,
 * DOM-free. Returns null for anything else.
 */
export function imageDimensionsFromBytes(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length >= 24 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const width = view.getUint32(16);
    const height = view.getUint32(20);
    return width > 0 && height > 0 ? { width, height } : null;
  }
  if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    // walk JPEG markers for the first SOF0–SOF3/SOF15 frame header
    let i = 2;
    while (i + 9 <= bytes.length) {
      if (bytes[i] !== 0xff) break;
      const marker = bytes[i + 1];
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) {
        i += 2; // no length field
        continue;
      }
      const len = (bytes[i + 2] << 8) | bytes[i + 3];
      if ((marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc)) {
        const height = (bytes[i + 5] << 8) | bytes[i + 6];
        const width = (bytes[i + 7] << 8) | bytes[i + 8];
        return width > 0 && height > 0 ? { width, height } : null;
      }
      i += 2 + len;
    }
  }
  return null;
}

function sniffImageMime(bytes: Uint8Array): 'png' | 'jpg' | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'png';
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg';
  return null;
}

/** Open image bytes (PNG/JPEG; WEBP etc. re-encoded in browser hosts) as a new annotatable one-page notebook. */
export async function openImageAsNotebook(
  store: NoteStore,
  bytes: Uint8Array,
  opts: OpenImageOptions,
): Promise<{ notebookId: string }> {
  const kind = sniffImageMime(bytes);
  let mime = kind === 'jpg' ? 'image/jpeg' : kind === 'png' ? 'image/png' : opts.mime || '';
  let dims = imageDimensionsFromBytes(bytes);
  let payload = bytes;
  if (!dims) {
    // WEBP/HEIC etc.: re-encode to PNG when a browser canvas is available
    const recoded = await reencodeToPng(bytes, mime);
    if (!recoded) {
      throw new Error(
        'openImageAsNotebook: unsupported image format (PNG/JPEG only here; other formats need a browser host)',
      );
    }
    payload = recoded.bytes;
    dims = recoded;
    mime = 'image/png';
  }
  const baseName = opts.fileName.replace(/\.(png|jpe?g|webp|gif|bmp|heic)$/i, '') || 'Imported image';
  const nb = createNotebook(baseName, 'a4');
  const assetId = `img-${nb.id}`;
  const aspect = dims.height / dims.width;
  const page = createPage(nb.id, 0, aspect);
  const image: NoteImageItem = { id: newId(), assetId, x: 0, y: 0, wFrac: 1, aspect };
  page.images = [image];
  nb.pageCount = 1;
  await store.putNotebook(nb);
  await store.putAsset({
    id: assetId,
    notebookId: nb.id,
    kind: 'image',
    mime,
    blob: new Blob([payload.buffer as ArrayBuffer], { type: mime }),
    createdAt: Date.now(),
  });
  await store.putPage(page);
  return { notebookId: nb.id };
}

/** Browser-canvas re-encode for non-PNG/JPEG images; null when unavailable. */
async function reencodeToPng(
  bytes: Uint8Array,
  mime: string,
): Promise<{ bytes: Uint8Array; width: number; height: number } | null> {
  if (typeof createImageBitmap === 'undefined' || typeof document === 'undefined') return null;
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(new Blob([bytes.buffer as ArrayBuffer], { type: mime || 'image/png' }));
  } catch {
    return null;
  }
  try {
    const canvas = document.createElement('canvas');
    canvas.width = bmp.width;
    canvas.height = bmp.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(bmp, 0, 0);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'));
    if (!blob) return null;
    return { bytes: new Uint8Array(await blob.arrayBuffer()), width: bmp.width, height: bmp.height };
  } finally {
    bmp.close();
  }
}
