'use client';

import { useCallback, useEffect, useRef } from 'react';
import { getPdfJs } from '@/lib/pdf/pdfjs';

/** CSS generic family pdf.js reports for the span's font (see
 * `font.fallbackName` in pdf.js: monospace / serif / sans-serif). */
export type SpanFontFamily = 'serif' | 'monospace' | 'sans-serif';

export interface TextSpan {
  str: string;
  xFrac: number;
  yFrac: number;
  hFrac: number;
  wFrac: number;
  fontSizeFrac: number;
  /** generic family of the original font — lets Edit Text re-draw with a
   * matching standard font (Times/Courier) instead of always Helvetica */
  fontFamily?: SpanFontFamily;
  /** original fill color as #rrggbb — preserved when the span is edited */
  color?: string;
  /** weight/style flags from the loaded font (page.commonObjs) — pick the
   * matching standard-font variant when re-drawing */
  bold?: boolean;
  italic?: boolean;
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
      // Fill colors are not part of textContent — recover them from the
      // operator list. pdf.js normalizes every fill operator (gray/CMYK/RGB)
      // to setFillRGBColor with a single "#rrggbb" arg, so tracking is just
      // "last setFillRGBColor, save/restore stacked". Show-text ops appear in
      // both the operator list and textContent in the same order, so the
      // Nth show op pairs with the Nth content item.
      const colors = await page
        .getOperatorList()
        .then((ops) => {
          const out: (string | undefined)[] = [];
          let fill: string | undefined;
          const stack: (string | undefined)[] = [];
          for (let i = 0; i < ops.fnArray.length; i += 1) {
            const fn = ops.fnArray[i];
            if (fn === pdfjs.OPS.save) {
              stack.push(fill);
            } else if (fn === pdfjs.OPS.restore) {
              fill = stack.pop() ?? fill;
            } else if (fn === pdfjs.OPS.setFillRGBColor) {
              fill = ops.argsArray[i][0] as string;
            } else if (fn === pdfjs.OPS.showText || fn === pdfjs.OPS.showSpacedText) {
              out.push(fill);
            }
          }
          return out;
        })
        .catch(() => [] as (string | undefined)[]);
      let colorIdx = 0;
      const spans: TextSpan[] = [];
      for (const item of content.items) {
        if (!('str' in item)) continue; // marked-content entries — no show op behind them
        const color = colors[colorIdx];
        colorIdx += 1; // whitespace-only items still consume their show-op slot
        if (!item.str.trim()) continue;
        const style = content.styles[item.fontName];
        const fontFamily = style?.fontFamily as SpanFontFamily | undefined;
        // weight/style aren't in textContent.styles — read them from the
        // loaded font object (commonObjs, populated by the operator-list
        // pass above + the canvas render). pdf.js computes bold/italic from
        // the name only on its system-fallback path; EMBEDDED fonts leave
        // the flags undefined, so fall back to the original name (needs
        // fontExtraProperties on getDocument). `black` maps to bold: the
        // base-14 standard fonts have no Black variant.
        let bold = false;
        let italic = false;
        try {
          const fontObj = page.commonObjs.get(item.fontName) as
            | { bold?: boolean; italic?: boolean; black?: boolean; name?: string }
            | null;
          const name = fontObj?.name ?? '';
          bold = !!(fontObj?.bold || fontObj?.black) || /bold/i.test(name) || /Black/.test(name);
          italic = !!fontObj?.italic || /oblique|italic/i.test(name);
        } catch {
          // font not transferred yet — fall back to regular weight
        }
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
          fontFamily: fontFamily === 'serif' || fontFamily === 'monospace' ? fontFamily : 'sans-serif',
          color,
          bold: bold || undefined,
          italic: italic || undefined,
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
