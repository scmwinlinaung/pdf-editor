// Text-layout extraction shared by the PDF→Word and PDF→Excel converters.
// All coordinates are PDF points at pdf.js scale-1 viewport (bottom-left
// origin, baseline y) — the same discipline as the editor's extractSpans.
//
// The pure helpers (everything except extractPageLayout) are Node-testable
// and covered by scripts/smoke.mjs §20–22 — keep them free of browser globals.

import { getPdfJs } from './pdfjs';

export interface LayoutSpan {
  text: string;
  /** left edge, points */
  x: number;
  /** text baseline, points (bottom-left origin) */
  baselineY: number;
  /** advance width, points */
  width: number;
  /** font size, points */
  fontSize: number;
  /** 1-based page number */
  page: number;
}

export interface LayoutLine {
  text: string;
  x: number;
  baselineY: number;
  fontSize: number;
  width: number;
  page: number;
}

export interface LayoutParagraph {
  text: string;
  page: number;
  kind: 'heading' | 'body' | 'list';
  /** heading level 1–3 (0 for body/list) */
  level: 0 | 1 | 2 | 3;
  fontSize: number;
}

/** Text items of one pdf.js page as layout spans (points, baseline coords). */
export async function extractPageLayout(page: import('pdfjs-dist').PDFPageProxy, pageNumber: number): Promise<LayoutSpan[]> {
  const pdfjs = await getPdfJs();
  const viewport = page.getViewport({ scale: 1 });
  const content = await page.getTextContent();
  const spans: LayoutSpan[] = [];
  for (const item of content.items) {
    if (!('str' in item) || !item.str.trim()) continue;
    const tx = pdfjs.Util.transform(viewport.transform, item.transform);
    const fontSize = Math.hypot(tx[2], tx[3]);
    if (!(fontSize > 0)) continue;
    // item.width is the real string width in user-space units (pt at scale 1)
    const width = item.width > 0 ? item.width : item.str.length * fontSize * 0.5;
    spans.push({ text: item.str, x: tx[4], baselineY: tx[5], width, fontSize, page: pageNumber });
  }
  page.cleanup();
  return spans;
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/**
 * Sweep baseline-sorted spans into visual lines, keeping the span groups —
 * used directly by the Excel grid (cells per line) and by groupIntoLines.
 */
export function groupIntoLineSpans(spans: LayoutSpan[]): LayoutSpan[][] {
  const sorted = [...spans].sort((a, b) => b.baselineY - a.baselineY || a.x - b.x);
  const lines: LayoutSpan[][] = [];
  let current: LayoutSpan[] = [];

  const flush = () => {
    if (!current.length) return;
    lines.push([...current].sort((a, b) => a.x - b.x));
    current = [];
  };

  for (const s of sorted) {
    if (current.length) {
      const size = Math.max(...current.map((p) => p.fontSize));
      const tol = Math.max(2, 0.35 * Math.min(s.fontSize, size));
      if (Math.abs(s.baselineY - median(current.map((p) => p.baselineY))) > tol) flush();
    }
    current.push(s);
  }
  flush();
  return lines;
}

/**
 * Sweep baseline-sorted spans into visual lines. Spans join the current line
 * while their baseline stays within a font-aware tolerance (tolerates
 * sub/superscripts); within a line, spans are ordered by x and single spaces
 * are inserted where the gap between spans exceeds 0.22 em and neither side
 * already carries whitespace.
 */
export function groupIntoLines(spans: LayoutSpan[]): LayoutLine[] {
  return groupIntoLineSpans(spans).map((group) => {
    const size = Math.max(...group.map((s) => s.fontSize));
    let text = '';
    let prev: LayoutSpan | null = null;
    for (const s of group) {
      if (prev) {
        const gap = s.x - (prev.x + prev.width);
        const junctionWs = /\s$/.test(prev.text) || /^\s/.test(s.text);
        if (gap > 0.22 * size && !junctionWs) text += ' ';
      }
      text += s.text;
      prev = s;
    }
    const first = group[0];
    const last = group[group.length - 1];
    return {
      text: text.replace(/\s+/g, ' ').trim(),
      x: first.x,
      baselineY: median(group.map((s) => s.baselineY)),
      fontSize: size,
      width: last.x + last.width - first.x,
      page: first.page,
    };
  });
}

/**
 * Char-length-weighted modal font size (0.5pt rounding) — robust against
 * one-off headers, footers, and page numbers.
 */
export function bodyFontSize(lines: LayoutLine[]): number {
  if (!lines.length) return 0;
  const weight = new Map<number, number>();
  for (const l of lines) {
    const key = Math.round(l.fontSize * 2) / 2;
    weight.set(key, (weight.get(key) ?? 0) + l.text.length);
  }
  let best = 0;
  let bestW = -1;
  for (const [size, w] of weight) {
    if (w > bestW || (w === bestW && size < best)) {
      best = size;
      bestW = w;
    }
  }
  return best;
}

/**
 * Stable safety-net ordering (top to bottom, left to right) with an optional
 * two-column guard: when every line is narrow and the line centers split into
 * two clusters with a gutter wider than 8% of the page, the left column is
 * emitted fully before the right one (multi-column papers otherwise
 * interleave sentences mid-paragraph).
 */
export function orderLines(lines: LayoutLine[], pageWidth: number, detectColumns = true): LayoutLine[] {
  const sorted = [...lines].sort((a, b) => b.baselineY - a.baselineY || a.x - b.x);
  if (!detectColumns || pageWidth <= 0 || sorted.length < 6) return sorted;
  if (sorted.some((l) => l.width >= 0.55 * pageWidth)) return sorted;

  const centerOf = (l: LayoutLine) => l.x + l.width / 2;
  const centers = sorted.map(centerOf).sort((a, b) => a - b);
  const minGutter = 0.08 * pageWidth;
  let splitIdx = -1;
  let bestGap = minGutter;
  for (let i = 1; i < centers.length; i++) {
    const gap = centers[i] - centers[i - 1];
    if (gap > bestGap) {
      bestGap = gap;
      splitIdx = i;
    }
  }
  // both sides need ≥ 2 lines so a stray floating header can't split the page
  if (splitIdx < 2 || centers.length - splitIdx < 2) return sorted;
  const threshold = (centers[splitIdx - 1] + centers[splitIdx]) / 2;
  const byReadingOrder = (a: LayoutLine, b: LayoutLine) => b.baselineY - a.baselineY || a.x - b.x;
  const left = sorted.filter((l) => centerOf(l) < threshold).sort(byReadingOrder);
  const right = sorted.filter((l) => centerOf(l) >= threshold).sort(byReadingOrder);
  return [...left, ...right];
}

const LIST_MARKER = /^([-•·*]|\d{1,2}[.)]|[a-z][.)])\s+/;

/**
 * Merge lines into paragraphs using per-page leading estimates, indentation,
 * list markers, and font-size heading detection (size ratio to body size:
 * ≥1.6 → H1, ≥1.35 → H2, ≥1.15 → H3, capped at 200 chars). Dehyphenates
 * words broken across lines and carries an open body paragraph across page
 * boundaries (page-top gaps are meaningless, so no gap test there).
 */
export function mergeParagraphs(lines: LayoutLine[], bodySize: number): LayoutParagraph[] {
  if (!lines.length || bodySize <= 0) return [];

  // per-page leading estimate from consecutive same-page line deltas
  const deltas = new Map<number, number[]>();
  for (let i = 1; i < lines.length; i++) {
    const prev = lines[i - 1];
    const cur = lines[i];
    if (prev.page !== cur.page) continue;
    const d = prev.baselineY - cur.baselineY;
    if (d > 0 && d < 4 * bodySize) {
      if (!deltas.has(cur.page)) deltas.set(cur.page, []);
      deltas.get(cur.page)!.push(d);
    }
  }
  // with ≥3 samples the median leading is trustworthy (1.55× gap rule);
  // otherwise fall back to a conservative absolute gap
  const gapLimit = (page: number) => {
    const ds = deltas.get(page);
    return ds && ds.length >= 3 ? 1.55 * median(ds) : 2.2 * bodySize;
  };

  const classify = (line: LayoutLine): { kind: LayoutParagraph['kind']; level: 0 | 1 | 2 | 3 } => {
    const r = line.fontSize / bodySize;
    if (line.text.length <= 200) {
      if (r >= 1.6) return { kind: 'heading', level: 1 };
      if (r >= 1.35) return { kind: 'heading', level: 2 };
      if (r >= 1.15) return { kind: 'heading', level: 3 };
    }
    if (LIST_MARKER.test(line.text)) return { kind: 'list', level: 0 };
    return { kind: 'body', level: 0 };
  };

  const paras: LayoutParagraph[] = [];
  let open: (LayoutParagraph & { x: number }) | null = null;

  const flush = () => {
    if (open) {
      const { x: _x, ...rest } = open;
      paras.push(rest);
      open = null;
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const c = classify(line);
    const prev = i > 0 ? lines[i - 1] : null;
    const samePage = prev !== null && prev.page === line.page;

    let startsNew = true;
    if (open && open.kind === 'body' && c.kind === 'body') {
      if (!samePage) {
        // cross-page carry-over: match the open paragraph's indent, skip the gap test
        if (Math.abs(line.x - open.x) <= 1.2 * bodySize) startsNew = false;
      } else {
        const delta = prev!.baselineY - line.baselineY;
        const bigGap = delta > gapLimit(prev!.page);
        const indented = line.x > open.x + 1.2 * bodySize;
        if (!bigGap && !indented) startsNew = false;
      }
    }

    if (startsNew) {
      flush();
      open = { text: line.text, page: line.page, kind: c.kind, level: c.level, fontSize: line.fontSize, x: line.x };
    } else if (open) {
      if (/[a-zA-Z]-$/.test(open.text) && /^[a-z]/.test(line.text)) {
        open.text = open.text.slice(0, -1) + line.text; // dehyphenate, no space
      } else {
        open.text += ` ${line.text}`;
      }
    }
  }
  flush();

  return paras.map((p) => ({ ...p, text: p.text.replace(/\s+([.,;:!?])/g, '$1') }));
}

/**
 * Column x-anchors for the Excel grid: cluster span left edges whose gaps
 * stay within `tolerance` points of the running cluster mean.
 */
export function columnAnchors(spans: LayoutSpan[], tolerance = 6): number[] {
  const xs = spans.map((s) => s.x).sort((a, b) => a - b);
  const anchors: number[] = [];
  let cluster: number[] = [];
  const flushCluster = () => {
    if (cluster.length) anchors.push(cluster.reduce((a, b) => a + b, 0) / cluster.length);
    cluster = [];
  };
  for (const x of xs) {
    const mean = cluster.length ? cluster.reduce((a, b) => a + b, 0) / cluster.length : x;
    if (cluster.length && x - mean > tolerance) flushCluster();
    cluster.push(x);
  }
  flushCluster();
  return anchors;
}
