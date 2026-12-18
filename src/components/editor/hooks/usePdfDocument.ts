'use client';

import { useEffect, useState } from 'react';
import { getPdfJs } from '@/lib/pdf/pdfjs';
import { fileToUint8Array } from '@/lib/files';

export const THUMB_WIDTH = 96;
export const MAX_THUMBS = 40;

/**
 * Load the pdf.js document for `file` and render sidebar thumbnails
 * (small, sequential, capped).
 */
export function usePdfDocument(file: File) {
  const [doc, setDoc] = useState<import('pdfjs-dist').PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [pageIdx, setPageIdx] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [thumbs, setThumbs] = useState<Record<number, string>>({});

  // load document
  useEffect(() => {
    let cancelled = false;
    let loadingTask: import('pdfjs-dist').PDFDocumentLoadingTask | null = null;
    (async () => {
      try {
        const pdfjs = await getPdfJs();
        const data = await fileToUint8Array(file);
        // fontExtraProperties keeps each font's original name (and skips
        // post-render font cleanup) — Edit Text reads it to detect the
        // weight/slant of EMBEDDED fonts, whose bold/italic flags pdf.js
        // only computes for system-fallback fonts. One document at a time,
        // so the retained font data is bounded.
        loadingTask = pdfjs.getDocument({ data, fontExtraProperties: true });
        const loaded = await loadingTask.promise;
        if (cancelled) {
          void loadingTask.destroy();
          return;
        }
        setDoc(loaded);
        setNumPages(loaded.numPages);
        setPageIdx(0);
        setThumbs({});
        setLoadError(null);
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Could not open this PDF');
        }
      }
    })();
    return () => {
      cancelled = true;
      void loadingTask?.destroy();
      setDoc(null);
      setThumbs({});
    };
  }, [file]);

  // sidebar thumbnails (small, sequential, capped)
  useEffect(() => {
    if (!doc) return;
    let cancelled = false;
    (async () => {
      const canvas = document.createElement('canvas');
      const count = Math.min(doc.numPages, MAX_THUMBS);
      for (let i = 1; i <= count; i++) {
        if (cancelled) return;
        try {
          const page = await doc.getPage(i);
          const base = page.getViewport({ scale: 1 });
          const scale = THUMB_WIDTH / base.width;
          const viewport = page.getViewport({ scale });
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          await page.render({ canvas, canvasContext: ctx, viewport }).promise;
          const url = canvas.toDataURL('image/jpeg', 0.7);
          setThumbs((prev) => ({ ...prev, [i - 1]: url }));
          page.cleanup();
        } catch {
          break;
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [doc]);

  return { doc, numPages, pageIdx, setPageIdx, thumbs, loadError, setLoadError };
}
