// Pure matching for voice "delete <content>" commands in the PDF editor.
// Node-testable (scripts/smoke.mjs §32) — no browser globals, no 'use client',
// no React/pdfjs imports. The editor hands in placed text items and grouped
// original-text lines; this module ranks candidates and decides whether the
// command can act, must ask (ambiguous), or found nothing.

/** Structural subset of the editor's TextSpan (fractions, top-left origin). */
export interface TextSpanLike {
  str: string;
  xFrac: number;
  yFrac: number;
  wFrac: number;
  hFrac: number;
  /** font size as a fraction of page width (carried through when present) */
  fontSizeFrac?: number;
  /** original look of the span — carried through so an editable line keeps
   * it (optional: plain TextSpanLike inputs may omit them) */
  color?: string;
  fontFamily?: 'serif' | 'monospace' | 'sans-serif';
  bold?: boolean;
  italic?: boolean;
  black?: boolean;
  origFontName?: string;
}

export interface MatchBox {
  xFrac: number;
  yFrac: number;
  wFrac: number;
  hFrac: number;
}

export interface PlacedTextInput {
  id: string;
  /** 0-based */
  pageIndex: number;
  text: string;
  /** approximate box for highlight rendering, computed by the caller */
  box?: MatchBox;
}

/** One visual line of original PDF text (spans merged; may cross pdf.js runs). */
export interface OriginalLine {
  /** 0-based */
  pageIndex: number;
  /** spans joined with gap-aware spaces, original casing */
  text: string;
  /** union of member spans */
  box: MatchBox;
  /** x-ordered members, for sub-line localization */
  spans: TextSpanLike[];
  /** largest member font size (fraction of page width), for editable-box creation */
  fontSizeFrac?: number;
}

export type DeleteMatchKind = 'placed' | 'original';

export interface DeleteCandidate {
  kind: DeleteMatchKind;
  /** placed only */
  itemId?: string;
  /** 0-based */
  pageIndex: number;
  /** display text of the matched unit */
  text: string;
  /** 0..1 */
  score: number;
  /** original: localized match box; placed: caller-supplied */
  box?: MatchBox;
  /** original only — the source line, for voice-edit box creation */
  line?: OriginalLine;
}

export type DeleteDecision =
  | { outcome: 'none' }
  | { outcome: 'single'; match: DeleteCandidate }
  | { outcome: 'ambiguous'; matches: DeleteCandidate[] };

/** Lowercase, map `&` to "and", punctuation to spaces, collapse whitespace. */
export function normalizeForMatch(s: string): string {
  return s
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// v1 deliberately does NOT map number words to digits: mapping would make
// "delete one" match a line reading "1".

/**
 * Score an utterance against candidate text, 0..1.
 * Contiguous containment beats scattered tokens: the containment floor (0.80)
 * sits above the token-overlap ceiling (0.75).
 */
export function scoreContentMatch(utterance: string, candidateText: string): number {
  const u = normalizeForMatch(utterance);
  const c = normalizeForMatch(candidateText);
  if (!u || !c) return 0;
  if (u === c) return 1;
  if (c.includes(u)) return 0.8 + 0.15 * (u.length / c.length);
  if (u.includes(c) && c.length >= 4) return 0.55 + 0.15 * (c.length / u.length);
  const tu = u.split(' ');
  const tc = new Set(c.split(' '));
  let hits = 0;
  for (const t of tu) if (tc.has(t)) hits += 1;
  const ratio = hits / tu.length;
  if (ratio >= 0.5) return 0.35 + 0.4 * ratio;
  return 0;
}

export const DELETE_MATCH_MIN_SCORE = 0.6;
export const DELETE_MATCH_STRONG = 0.8;
/** "near-equal" band for the current-page bias in the ranked head */
export const DELETE_MATCH_NEAR = 0.05;

/**
 * Merge pdf.js text runs into visual lines, in page-fraction space (no pdf.js
 * points needed). Runs join a line while their baselines sit within
 * max(0.0025, 0.35 * min(hFrac)); a space is inserted between runs when the x
 * gap exceeds 0.22 * hFrac * aspect (only affects word-boundary guessing).
 */
export function groupSpansIntoLines(
  pageIndex: number,
  spans: TextSpanLike[],
  pageAspect = 1.294,
): OriginalLine[] {
  const byBaseline = [...spans]
    .filter((s) => s.str.trim())
    .sort((a, b) => a.yFrac + a.hFrac - (b.yFrac + b.hFrac) || a.xFrac - b.xFrac);
  const lines: TextSpanLike[][] = [];
  let current: TextSpanLike[] = [];
  const flush = () => {
    if (current.length) lines.push(current);
    current = [];
  };
  for (const span of byBaseline) {
    if (!current.length) {
      current = [span];
      continue;
    }
    const baselines = current.map((s) => s.yFrac + s.hFrac).sort((a, b) => a - b);
    const median = baselines[Math.floor(baselines.length / 2)];
    const tol = Math.max(0.0025, 0.35 * Math.min(...current.map((s) => s.hFrac)));
    if (Math.abs(span.yFrac + span.hFrac - median) <= tol) {
      current.push(span);
    } else {
      flush();
      current = [span];
    }
  }
  flush();

  return lines.map((members) => {
    const xOrdered = [...members].sort((a, b) => a.xFrac - b.xFrac);
    const hRef = Math.max(...xOrdered.map((s) => s.hFrac));
    let text = '';
    let prev: TextSpanLike | null = null;
    for (const s of xOrdered) {
      if (prev) {
        const gap = s.xFrac - (prev.xFrac + prev.wFrac);
        text += gap > 0.22 * hRef * pageAspect ? ' ' : '';
      }
      text += s.str;
      prev = s;
    }
    const x0 = Math.min(...xOrdered.map((s) => s.xFrac));
    const x1 = Math.max(...xOrdered.map((s) => s.xFrac + s.wFrac));
    const y0 = Math.min(...xOrdered.map((s) => s.yFrac));
    const y1 = Math.max(...xOrdered.map((s) => s.yFrac + s.hFrac));
    return {
      pageIndex,
      text,
      box: { xFrac: x0, yFrac: y0, wFrac: x1 - x0, hFrac: y1 - y0 },
      spans: xOrdered,
      fontSizeFrac: Math.max(...xOrdered.map((s) => s.fontSizeFrac ?? s.hFrac)),
    };
  });
}

/**
 * Locate the utterance inside a line and return a proportional sub-box.
 * Partially covered first/last runs are estimated by char offset — approximate,
 * but the committed white-out box stays selectable/resizable in the editor so
 * the user can nudge it. Returns null when the utterance is not found.
 */
export function localizeLineMatch(line: OriginalLine, utterance: string): MatchBox | null {
  const u = normalizeForMatch(utterance);
  if (!u) return null;
  const pieces: string[] = [];
  const ranges: Array<{ start: number; end: number; span: TextSpanLike }> = [];
  let pos = 0;
  for (const span of line.spans) {
    const norm = normalizeForMatch(span.str);
    if (!norm) continue;
    if (pieces.length) {
      pieces.push(' ');
      pos += 1;
    }
    pieces.push(norm);
    ranges.push({ start: pos, end: pos + norm.length, span });
    pos += norm.length;
  }
  const lineNorm = pieces.join('');
  const idx = lineNorm.indexOf(u);
  if (idx === -1) return null;
  const end = idx + u.length;
  const covered = ranges.filter((r) => r.end > idx && r.start < end);
  if (!covered.length) return null;
  const boxes = covered.map((r) => {
    const len = r.end - r.start;
    const from = Math.max(0, (idx - r.start) / len);
    const to = Math.min(1, (end - r.start) / len);
    return {
      x0: r.span.xFrac + from * r.span.wFrac,
      x1: r.span.xFrac + to * r.span.wFrac,
      y0: r.span.yFrac,
      y1: r.span.yFrac + r.span.hFrac,
    };
  });
  const x0 = Math.min(...boxes.map((b) => b.x0));
  const x1 = Math.max(...boxes.map((b) => b.x1));
  const y0 = Math.min(...boxes.map((b) => b.y0));
  const y1 = Math.max(...boxes.map((b) => b.y1));
  const hPad = (y1 - y0) * 0.1;
  const yFrac = Math.max(line.box.yFrac, y0 - hPad);
  const xFrac = Math.max(line.box.xFrac, x0);
  const xEnd = Math.min(line.box.xFrac + line.box.wFrac, x1);
  const yEnd = Math.min(line.box.yFrac + line.box.hFrac + hPad, yFrac + (y1 - y0) + 2 * hPad, 1);
  return { xFrac, yFrac, wFrac: Math.max(0.001, xEnd - xFrac), hFrac: Math.max(0.001, yEnd - yFrac) };
}

/**
 * Score every placed item and original line against the utterance, drop
 * anything under DELETE_MATCH_MIN_SCORE, and rank: candidates within
 * DELETE_MATCH_NEAR of the top score are reordered — current page first,
 * then placed items first (a true, reversible delete beats a white-out
 * cover on ties) — with the rest appended by score.
 */
export function findDeleteMatches(
  utterance: string,
  placed: PlacedTextInput[],
  lines: OriginalLine[],
  currentPage: number,
): DeleteCandidate[] {
  const out: DeleteCandidate[] = [];
  for (const p of placed) {
    const score = scoreContentMatch(utterance, p.text);
    if (score >= DELETE_MATCH_MIN_SCORE) {
      out.push({ kind: 'placed', itemId: p.id, pageIndex: p.pageIndex, text: p.text, score, box: p.box });
    }
  }
  const u = normalizeForMatch(utterance);
  for (const line of lines) {
    const score = scoreContentMatch(utterance, line.text);
    if (score < DELETE_MATCH_MIN_SCORE) continue;
    const localized = normalizeForMatch(line.text).includes(u) ? localizeLineMatch(line, utterance) : null;
    out.push({ kind: 'original', pageIndex: line.pageIndex, text: line.text, score, box: localized ?? line.box, line });
  }
  if (!out.length) return [];
  const sorted = [...out].sort((a, b) => b.score - a.score);
  const top = sorted[0].score;
  const head = sorted.filter((c) => top - c.score <= DELETE_MATCH_NEAR);
  const tail = sorted.filter((c) => top - c.score > DELETE_MATCH_NEAR);
  head.sort((a, b) => {
    const pa = a.pageIndex === currentPage ? 0 : 1;
    const pb = b.pageIndex === currentPage ? 0 : 1;
    if (pa !== pb) return pa - pb;
    const ka = a.kind === 'placed' ? 0 : 1;
    const kb = b.kind === 'placed' ? 0 : 1;
    if (ka !== kb) return ka - kb;
    return b.score - a.score;
  });
  return [...head, ...tail].slice(0, 5);
}

/**
 * Decide what the command should do with a ranked list: act on a lone head
 * candidate (even a mediocre one — it is still the only plausible target),
 * refuse to guess between near-equal candidates, or report nothing found.
 */
export function resolveDeleteDecision(ranked: DeleteCandidate[]): DeleteDecision {
  if (!ranked.length) return { outcome: 'none' };
  const top = ranked[0].score;
  const head = ranked.filter((c) => top - c.score <= DELETE_MATCH_NEAR);
  if (head.length === 1) return { outcome: 'single', match: head[0] };
  return { outcome: 'ambiguous', matches: ranked.slice(0, 5) };
}
