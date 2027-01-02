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
  /** weight 900 ("Black"/"Heavy") — heavier than bold; flattening it into
   * `bold` visibly lightened heavy text in Edit Text */
  black?: boolean;
  /** original /BaseFont (e.g. "WZZSSZ+CenturySchoolbook") — lets the export
   * re-embed the PDF's own font program instead of a standard-14 substitute */
  origFontName?: string;
}

/** One show-text op from the rendering operator list: its decoded text and
 * the fill color active at the op. pdf.js normalizes every fill operator
 * (gray/CMYK/RGB) to setFillRGBColor with a single "#rrggbb" arg, so tracking
 * is just "last setFillRGBColor, save/restore stacked". */
export interface ShowOp {
  text: string;
  fill: string | undefined;
}

/** Show-text ops of an operator list, in stream order. Op-side text is the
 * concatenated glyph unicode (pdf.js renders args[0] as glyph objects;
 * showSpacedText interleaves kerning numbers — skipped). */
export function collectShowOps(
  pdfjs: typeof import('pdfjs-dist'),
  ops: { fnArray: number[]; argsArray: unknown[][] },
): ShowOp[] {
  const out: ShowOp[] = [];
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
      const glyphs = ops.argsArray[i][0];
      let text = '';
      if (Array.isArray(glyphs)) {
        for (const g of glyphs) {
          if (g && typeof g === 'object' && typeof (g as { unicode?: unknown }).unicode === 'string') {
            text += (g as { unicode: string }).unicode;
          }
        }
      } else if (typeof glyphs === 'string') {
        text = glyphs;
      }
      out.push({ text: text.normalize('NFC'), fill });
    }
  }
  return out;
}

/** Pair textContent items with operator-list show ops by TEXT, not by index.
 * pdf.js inserts synthetic whitespace items for word gaps and merges/splits
 * kerned runs, so item N is NOT guaranteed to be op N — a blind counter
 * drifts and spans inherit an unrelated fill (black body text opening as red
 * when a red stamp/logo sat elsewhere on the page). An unpairable item
 * yields `undefined` so the caller falls back to near-black instead of
 * guessing. */
export function pairSpanFills(items: string[], ops: ShowOp[]): (string | undefined)[] {
  const out: (string | undefined)[] = [];
  const queue = ops.slice(); // consumed from the front; [0] may hold a split remainder
  const squash = (s: string) => s.replace(/\s+/g, '');
  const MAX_LOOKAHEAD = 8;
  const MAX_MERGE_OPS = 6;

  for (const item of items) {
    if (!item.trim()) {
      // synthetic whitespace (pdf.js tracks word gaps as phantom items) —
      // no show op belongs to it, and no span needs its color
      out.push(undefined);
      continue;
    }
    out.push(matchFill(item.normalize('NFC')));
  }
  return out;

  function matchFill(target: string): string | undefined {
    if (!target) return undefined;
    const tSq = squash(target);
    const head = queue[0];
    if (head) {
      // 1:1 — the op IS this item
      if (head.text === target) {
        queue.shift();
        return head.fill;
      }
      // op split into several items (big kern inside one show op): consume
      // the prefix, keep the remainder for the next item
      if (head.text.startsWith(target)) {
        queue[0] = { text: head.text.slice(target.length), fill: head.fill };
        return head.fill;
      }
      // item merged from several ops (textContent joined a kerned run)
      if (head.text && target.startsWith(head.text)) {
        const fill = head.fill;
        let rest = target.slice(head.text.length);
        let took = 1;
        queue.shift();
        while (rest && took < MAX_MERGE_OPS && queue[0]) {
          const nxt = queue[0];
          if (rest === nxt.text || rest.startsWith(nxt.text)) {
            rest = rest.slice(nxt.text.length);
            queue.shift();
            took += 1;
            continue;
          }
          break;
        }
        return rest ? undefined : fill;
      }
      // normalization variance (ligatures, bidi marks, synthetic spaces)
      if (tSq && squash(head.text) === tSq) {
        queue.shift();
        return head.fill;
      }
    }
    // bounded lookahead: this item's op sits ahead (phantom ops for dropped
    // glyphs, render-mode-3 chunks) — drop what we skip
    for (let k = 1; k < MAX_LOOKAHEAD && k < queue.length; k += 1) {
      const cand = queue[k];
      if (cand.text === target || (tSq && squash(cand.text) === tSq)) {
        queue.splice(0, k + 1);
        return cand.fill;
      }
    }
    return undefined;
  }
}

export interface SpanWeight {
  bold: boolean;
  italic: boolean;
  black: boolean;
}

/** pdf.js's own serif/monospace name tables miss spaced-less subset names
 * ("CenturySchoolbook" vs the table's "Century Schoolbook") and descriptors
 * that omit the /Flags Serif bit — such fonts report the default sans-serif
 * and Edit Text re-drew a serif page in Helvetica. Cross-check the ORIGINAL
 * font name (fontExtraProperties keeps it on the font object) against a
 * broader list; pdf.js's serif/monospace verdicts still win when present. */
const SERIF_NAME_RE =
  /serif|schoolbook|century|times|roman|garamond|georgia|palatino|book|antiqua|minion|caslon|baskerville|cambria|constantia|charter|clarendon|bodoni|didot|goudy|utopia|merriweather|playfair|crimson|lora/i;
const MONO_NAME_RE = /mono|courier|consolas|menlo|monaco|fixed/i;

export function spanFamily(
  pdfjsFamily: SpanFontFamily | undefined,
  fontName: string | undefined,
): SpanFontFamily {
  if (pdfjsFamily === 'serif' || pdfjsFamily === 'monospace') return pdfjsFamily;
  const name = fontName ?? '';
  if (MONO_NAME_RE.test(name)) return 'monospace';
  // gothic faces are sans even when "Century"/"Book" appear ("Century Gothic")
  if (/gothic/i.test(name)) return 'sans-serif';
  if (SERIF_NAME_RE.test(name)) return 'serif';
  return 'sans-serif';
}

/** Weight/slant flags from the loaded font object (page.commonObjs, populated
 * by the render pass). pdf.js computes bold/italic from the name only on its
 * system-fallback path; EMBEDDED fonts leave the flags undefined, so fall
 * back to the original name (needs fontExtraProperties on getDocument).
 * `black`/`heavy` faces (CSS weight 900) keep a separate flag so Edit Text
 * preserves the heavier weight instead of flattening it to bold — the
 * standard-14 have no Black variant, so black text burns Noto Sans Black.
 * \b guards keep "Blackadder"/"UltraLight" from matching. */
export function spanWeight(fontObj:
  | { bold?: boolean; italic?: boolean; black?: boolean; name?: string }
  | null
  | undefined): SpanWeight {
  const name = fontObj?.name ?? '';
  const black = !!fontObj?.black || /\bblack\b|\bheavy\b/i.test(name);
  const bold = black || !!fontObj?.bold || /bold/i.test(name);
  const italic = !!fontObj?.italic || /oblique|italic/i.test(name);
  return { bold, italic, black };
}

/** Text spans of one page — shared by the Edit Text overlays and search.
 * Extracted from the hook so the pairing logic stays Node-testable. */
export async function extractPageTextSpans(
  pdfjs: typeof import('pdfjs-dist'),
  page: import('pdfjs-dist').PDFPageProxy,
  viewport: import('pdfjs-dist').PageViewport,
): Promise<TextSpan[]> {
  const content = await page.getTextContent();
  // Fill colors are not part of textContent — recover them from the
  // operator list and pair each content item with its OWN show op by text
  // (see pairSpanFills for why a counter is wrong here).
  const showOps = await page
    .getOperatorList()
    .then((ops) => collectShowOps(pdfjs, ops))
    .catch(() => [] as ShowOp[]);
  const fills = pairSpanFills(
    content.items.map((it) => ('str' in it ? it.str : '')),
    showOps,
  );
  const spans: TextSpan[] = [];
  let itemIdx = 0;
  for (const item of content.items) {
    if (!('str' in item)) continue; // marked-content entries — no show op behind them
    const color = fills[itemIdx];
    itemIdx += 1;
    if (!item.str.trim()) continue;
    const style = content.styles[item.fontName];
    let weight: SpanWeight = { bold: false, italic: false, black: false };
    let fontName: string | undefined;
    try {
      const fontObj = page.commonObjs.get(item.fontName) as
        | { bold?: boolean; italic?: boolean; black?: boolean; name?: string }
        | null;
      fontName = fontObj?.name;
      weight = spanWeight(fontObj);
    } catch {
      // font not transferred yet — fall back to regular weight
    }
    const fontFamily = spanFamily(style?.fontFamily as SpanFontFamily | undefined, fontName);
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
      fontFamily,
      color,
      bold: weight.bold || undefined,
      italic: weight.italic || undefined,
      black: weight.black || undefined,
      origFontName: fontName,
    });
  }
  return spans;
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
      const spans = await extractPageTextSpans(pdfjs, page, viewport);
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
