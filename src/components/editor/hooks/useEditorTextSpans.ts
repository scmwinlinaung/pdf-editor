'use client';

import { useCallback, useEffect, useRef } from 'react';
import { getPdfJs } from '@/lib/pdf/pdfjs';

export interface TextSpan {
  str: string;
  xFrac: number;
  yFrac: number;
  hFrac: number;
  wFrac: number;
  fontSizeFrac: number;
}

/**
 * Text spans of a page (viewport-transformed fractions) — shared by the
 * Edit Text overlays and document search. Cached per page; a new document
 * invalidates the cache.
 */
export function useEditorTextSpans(doc: import('pdfjs-dist').PDFDocumentProxy | null) {
  const textSpansCacheRef = useRef<Map<number, TextSpan[]>>(new Map());

  const extractSpans = useCallback(
    async (pageNum: number): Promise<TextSpan[]> => {
      if (!doc) return [];
      const pdfjs = await getPdfJs();
      const page = await doc.getPage(pageNum);
      const viewport = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      const spans: TextSpan[] = [];
      for (const item of content.items) {
        if (!('str' in item) || !item.str.trim()) continue;
        const tx = pdfjs.Util.transform(viewport.transform, item.transform);
        const fontHeight = Math.hypot(tx[2], tx[3]);
        if (fontHeight <= 0) continue;
        // item.width is the real string width in user-space units (pt at scale 1)
        const width = item.width > 0 ? item.width : item.str.length * fontHeight * 0.5;
        spans.push({
          str: item.str,
          xFrac: tx[4] / viewport.width,
          yFrac: (tx[5] - fontHeight) / viewport.height,
          hFrac: fontHeight / viewport.height,
          wFrac: width / viewport.width,
          fontSizeFrac: fontHeight / viewport.width,
        });
      }
      page.cleanup();
      return spans;
    },
    [doc],
  );

  // a new document invalidates cached text spans
  useEffect(() => {
    textSpansCacheRef.current.clear();
  }, [doc]);

  /** Cached spans for a 1-based page number, extracting on first request (search path). */
  const getCachedSpans = useCallback(
    async (pageNum: number): Promise<TextSpan[]> => {
      const cached = textSpansCacheRef.current.get(pageNum - 1);
      if (cached) return cached;
      const spans = await extractSpans(pageNum);
      textSpansCacheRef.current.set(pageNum - 1, spans);
      return spans;
    },
    [extractSpans],
  );

  return { extractSpans, getCachedSpans };
}
