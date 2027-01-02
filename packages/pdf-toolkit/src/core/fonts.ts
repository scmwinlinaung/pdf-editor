import type { PDFFont, PDFDocument, PDFDict, PDFRawStream, PDFPageLeaf } from '@cantoo/pdf-lib';
import { getPdfLib } from './pdfLib';
import { assetUrls } from './assets';

// Noto Sans (OFL) covers far more scripts than the WinAnsi standard fonts,
// so it is the fallback for unicode text (accented chars, CJK, etc.).

export type NotoVariant = 'regular' | 'bold' | 'italic' | 'boldItalic' | 'black';

const NOTO_FILES: Record<NotoVariant, string> = {
  regular: 'NotoSans-Regular.ttf',
  bold: 'NotoSans-Bold.ttf',
  italic: 'NotoSans-Italic.ttf',
  boldItalic: 'NotoSans-BoldItalic.ttf',
  black: 'NotoSans-Black.ttf',
};

const notoPromises: Partial<Record<NotoVariant, Promise<Uint8Array>>> = {};

function loadNoto(variant: NotoVariant = 'regular'): Promise<Uint8Array> {
  notoPromises[variant] ??= fetch(assetUrls.font(NOTO_FILES[variant]))
    .then((res) => {
      if (!res.ok) throw new Error(`Font load failed: ${res.status}`);
      return res.arrayBuffer();
    })
    .then((buf) => new Uint8Array(buf));
  return notoPromises[variant]!;
}

/** The standard font matching a span's original generic family (pdf.js
 * `font.fallbackName`). New text boxes omit `family` and get Helvetica. */
export type StandardFamily = 'serif' | 'monospace' | 'sans-serif';

/** Standard-14 variant key: family × weight × slant. All 3×4 combos exist. */
const STANDARD_VARIANTS: Record<string, string> = {
  // serif → Times
  'serif': 'TimesRoman',
  'serif-bold': 'TimesRomanBold',
  'serif-italic': 'TimesRomanItalic',
  'serif-bold-italic': 'TimesRomanBoldItalic',
  // monospace → Courier
  'monospace': 'Courier',
  'monospace-bold': 'CourierBold',
  'monospace-italic': 'CourierOblique',
  'monospace-bold-italic': 'CourierBoldOblique',
  // sans → Helvetica
  'sans-serif': 'Helvetica',
  'sans-serif-bold': 'HelveticaBold',
  'sans-serif-italic': 'HelveticaOblique',
  'sans-serif-bold-italic': 'HelveticaBoldOblique',
};

// CP1252 (WinAnsi) printable repertoire as unicode code points — the
// C1-range specials the standard fonts actually map (€, curly quotes, dashes, …).
const WINANSI_EXTRA = new Set([
  0x20ac, 0x201a, 0x0192, 0x201e, 0x2026, 0x2020, 0x2021, 0x02c6, 0x2030, 0x0160,
  0x2039, 0x0152, 0x017d, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014,
  0x02dc, 0x2122, 0x0161, 0x203a, 0x0153, 0x017e, 0x0178,
]);

/** Can every character of `text` be encoded in WinAnsi (CP1252)? Checked
 * explicitly — pdf-lib's encodeText silently maps unencodable chars to '?'
 * instead of throwing, so a try/catch around it never detects them. */
export function isWinAnsi(text: string): boolean {
  for (const ch of text) {
    const cp = ch.codePointAt(0) as number;
    if (cp >= 0x20 && cp <= 0x7e) continue;
    if (cp >= 0xa0 && cp <= 0xff) continue;
    if (WINANSI_EXTRA.has(cp)) continue;
    if (ch === '\n' || ch === '\r' || ch === '\t') continue; // line handling strips these
    return false;
  }
  return true;
}

/**
 * Embed a font able to encode `text`. When `family` is given (text edited
 * from an existing span), the matching standard-14 variant is used so the
 * replacement keeps the original look — serif stays Times, monospace stays
 * Courier, bold/italic pick their variant. Anything beyond WinAnsi falls
 * back to subsetted Noto Sans via fontkit in the matching weight (script
 * coverage matters more than exact typeface there).
 */
export async function getFontFor(
  pdfDoc: PDFDocument,
  text: string,
  family?: StandardFamily,
  bold?: boolean,
  italic?: boolean,
  black?: boolean,
): Promise<PDFFont> {
  // Weight 900 ("Black"/"Heavy") — the standard-14 have no Black face, so a
  // black request always embeds Noto Sans Black: weight wins over family and
  // slant (there is no BlackItalic either — italic is dropped).
  if (black) {
    const fontkit = (await import('@pdf-lib/fontkit')).default;
    pdfDoc.registerFontkit(fontkit);
    return pdfDoc.embedFont(await loadNoto('black'));
  }
  if (!isWinAnsi(text)) {
    const fontkit = (await import('@pdf-lib/fontkit')).default;
    pdfDoc.registerFontkit(fontkit);
    const variant: NotoVariant = bold && italic ? 'boldItalic' : bold ? 'bold' : italic ? 'italic' : 'regular';
    // subset: false — the cantoo fontkit subsetter crashes on every Noto
    // build ("reading 'pos'", composite-glyph handling), so the full
    // ~600KB program goes into the PDF. Heavy but correct, client-side.
    return pdfDoc.embedFont(await loadNoto(variant));
  }
  const { StandardFonts } = await getPdfLib();
  const key = `${family ?? 'sans-serif'}${bold ? '-bold' : ''}${italic ? '-italic' : ''}`;
  return pdfDoc.embedFont(
    (StandardFonts as Record<string, (typeof StandardFonts)[keyof typeof StandardFonts]>)[STANDARD_VARIANTS[key] ?? 'Helvetica'],
  );
}

/** CSS font stack matching what getFontFor embeds — keeps the editor overlay
 * visually consistent with the exported PDF. `origName` (the span's original
 * /BaseFont, e.g. "WZZSSZ+CenturySchoolbook") is prepended as a literal so a
 * locally-installed copy of the real font shows in the overlay. */
export function cssFontStack(family?: StandardFamily, origName?: string): string | undefined {
  const base =
    family === 'serif'
      ? "'Times New Roman', Times, serif"
      : family === 'monospace'
        ? "'Courier New', Courier, monospace"
        : undefined; // sans → site default stack, matches Helvetica
  const orig = fontFamilyFromName(origName);
  return orig ? `'${orig}', ${base ?? 'sans-serif'}` : base;
}

// --- original-font re-embed ---------------------------------------------------
// Edit Text redraws a span with the font the PDF itself embeds (identical
// look), only falling back to standard fonts when that is impossible.

/** Font programs (/FontFile*) of one PDFDocument, by /BaseFont. The embed is
 * expensive (decode + full fontkit parse), and a document often edits several
 * spans of the same font. */
const origFontCache = new WeakMap<PDFDocument, Map<string, PDFFont | null>>();

/** The subset tag before "+" and the style suffix after "-" are not part of
 * the family name ("WZZSSZ+CenturySchoolbook-Bold" → "Century Schoolbook").
 * camelCase is split so Google Fonts (and locally-installed fonts) resolve;
 * "PTSerif" → "PT Serif". */
export function fontFamilyFromName(name?: string): string | null {
  if (!name) return null;
  let n = name.split('+').pop() ?? '';
  n = n.replace(
    /[- ](Bold|SemiBold|ExtraBold|Black|Heavy|Light|Thin|Medium|Regular|Italic|Oblique)([- ](Italic|Oblique))?$/i,
    '',
  );
  n = n.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z])([A-Z][a-z])/g, '$1 $2').trim();
  return n || null;
}

/** Every /Font dict on the page (its Resources are inheritable — walk up the
 * page tree), matched by /BaseFont, → decoded /FontFile bytes. Type1 files
 * (fontkit can't embed them) yield their bytes but fail later at embedFont. */
async function embeddedFontBytes(
  pdfDoc: PDFDocument,
  baseFontName: string,
): Promise<Uint8Array | null> {
  const { PDFName, PDFArray, decodePDFRawStream } = await getPdfLib();
  const wanted = PDFName.of(baseFontName).toString();
  for (let i = 0; i < pdfDoc.getPageCount(); i += 1) {
    let node: PDFPageLeaf | undefined = pdfDoc.getPage(i).node;
    const seen = new Set<unknown>();
    while (node && !seen.has(node)) {
      seen.add(node);
      const res = pdfDoc.context.lookup(node.get(PDFName.of('Resources'))) as PDFDict | undefined;
      const fonts = pdfDoc.context.lookup(res?.get(PDFName.of('Font'))) as PDFDict | undefined;
      for (const [, fontRef] of fonts?.entries() ?? []) {
        const dict = pdfDoc.context.lookup(fontRef) as PDFDict | undefined;
        if (dict?.get(PDFName.of('BaseFont'))?.toString() !== wanted) continue;
        // composite (Type0/CID) fonts carry the descriptor on the descendant
        // font, not the top-level dict
        const descDicts: PDFDict[] = [dict];
        const descendants = pdfDoc.context.lookup(dict.get(PDFName.of('DescendantFonts')));
        if (descendants instanceof PDFArray) {
          for (let d = 0; d < descendants.size(); d += 1) {
            const child = pdfDoc.context.lookup(descendants.get(d)) as PDFDict | undefined;
            if (child) descDicts.push(child);
          }
        }
        for (const cand of descDicts) {
          const desc = pdfDoc.context.lookup(cand.get(PDFName.of('FontDescriptor'))) as PDFDict | undefined;
          for (const key of ['FontFile', 'FontFile2', 'FontFile3']) {
            const stream = pdfDoc.context.lookup(desc?.get(PDFName.of(key)));
            const contents = (stream as PDFRawStream | undefined)?.contents;
            if (contents instanceof Uint8Array && contents.byteLength > 0) {
              try {
                return decodePDFRawStream(stream as PDFRawStream).decode();
              } catch {
                // exotic filter — treat as unavailable
              }
            }
          }
        }
      }
      node = pdfDoc.context.lookup(node.get(PDFName.of('Parent'))) as PDFPageLeaf | undefined;
    }
  }
  return null;
}

/** Does the embedded font cover every non-whitespace char of `text`? Subset
 * fonts only carry glyphs used somewhere in the document — typing a fresh
 * char against one would draw .notdef boxes. getCharacterSet() is the public
 * window onto the fontkit font (PDFFont doesn't expose `.font`). */
export function fontCoversText(font: PDFFont, text: string): boolean {
  let set: Iterable<number> | undefined;
  try {
    set = font.getCharacterSet();
  } catch {
    return false;
  }
  if (!set) return false;
  const codes = new Set(set);
  for (const ch of text) {
    if (/\s/.test(ch)) continue;
    if (!codes.has(ch.codePointAt(0) as number)) return false;
  }
  return true;
}

/** Group `text` into consecutive runs the font can / can't draw (whitespace
 * counts as drawable — width is all that matters). Embedded SUBSETS often
 * miss a glyph or two (a curly quote whose cmap entry the producer dropped)
 * even though the document itself shows them; burning such a line switches
 * runs to the standard-font fallback instead of degrading the whole line. */
export function splitTextByCoverage(
  font: PDFFont,
  text: string,
): Array<{ text: string; covered: boolean }> {
  let codes: Set<number>;
  try {
    codes = new Set(font.getCharacterSet());
  } catch {
    return [{ text, covered: false }];
  }
  const runs: Array<{ text: string; covered: boolean }> = [];
  for (const ch of text) {
    const covered = /\s/.test(ch) || codes.has(ch.codePointAt(0) as number);
    const last = runs[runs.length - 1];
    if (last && last.covered === covered) last.text += ch;
    else runs.push({ text: ch, covered });
  }
  return runs;
}

/** Fetch the full font for `family` from Google Fonts (css2 API; OFL
 * families only — commercial fonts 404 → null). A plain UA keeps Google
 * serving .ttf URLs, which fontkit can embed (woff2 it cannot). Null on any
 * failure — callers fall back to the standard-14 approximation. */
const fetchedFonts = new Map<string, Promise<Uint8Array | null>>();

export function fetchFontOnline(
  family: string,
  bold?: boolean,
  italic?: boolean,
): Promise<Uint8Array | null> {
  const key = `${family}|${bold ? 'b' : ''}${italic ? 'i' : ''}`;
  fetchedFonts.set(
    key,
    (async () => {
      try {
        const axes: string[] = [];
        if (italic) axes.push('ital');
        if (bold) axes.push('wght');
        const axisSpec = axes.length
          ? `:${axes.join(',')}@${[italic ? '1' : '', bold ? '700' : ''].filter(Boolean).join(',')}`
          : '';
        const css = await fetch(
          `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, '+')}${axisSpec}`,
          { headers: { 'User-Agent': 'curl/8' } },
        );
        if (!css.ok) return null;
        const url = /url\((https:\/\/fonts\.gstatic\.com\/[^)]+\.ttf)\)/.exec(await css.text())?.[1];
        if (!url) return null;
        const res = await fetch(url);
        if (!res.ok) return null;
        return new Uint8Array(await res.arrayBuffer());
      } catch {
        return null;
      }
    })(),
  );
  return fetchedFonts.get(key) as Promise<Uint8Array | null>;
}

/** The original font of an edited span, able to draw `text`: the font bytes
 * embedded in the PDF itself (identical look), or the family fetched from
 * Google Fonts (covers chars missing from an embedded subset). Null when
 * neither is possible — the caller falls back to getFontFor. */
export async function getOriginalFont(
  pdfDoc: PDFDocument,
  baseFontName: string,
  text: string,
  bold?: boolean,
  italic?: boolean,
): Promise<PDFFont | null> {
  let cache = origFontCache.get(pdfDoc);
  if (!cache) origFontCache.set(pdfDoc, (cache = new Map()));
  let embedded = cache.get(baseFontName);
  if (embedded === undefined) {
    embedded = null;
    const bytes = await embeddedFontBytes(pdfDoc, baseFontName);
    if (bytes) {
      const fontkit = (await import('@pdf-lib/fontkit')).default;
      pdfDoc.registerFontkit(fontkit);
      try {
        // subset: false — the fontkit subsetter crashes on some programs
        // (see loadNoto), and the embedded font is already small.
        embedded = await pdfDoc.embedFont(bytes, { subset: false });
      } catch {
        embedded = null; // Type1 etc. — fontkit can't embed it
      }
    }
    cache.set(baseFontName, embedded); // per-call coverage check on later hits
  }
  if (embedded && fontCoversText(embedded, text)) return embedded;
  // embedded subset lacks a needed glyph (or no /FontFile) — full family online
  const family = fontFamilyFromName(baseFontName);
  if (family) {
    const bytes = await fetchFontOnline(family, bold, italic);
    if (bytes) {
      const fontkit = (await import('@pdf-lib/fontkit')).default;
      pdfDoc.registerFontkit(fontkit);
      try {
        return await pdfDoc.embedFont(bytes, { subset: false });
      } catch {
        // unparseable download — standard-font fallback
      }
    }
  }
  return null;
}

/** Load the Caveat handwriting font bytes (for signature "type" mode). */
export async function loadCaveat(): Promise<ArrayBuffer> {
  const res = await fetch(assetUrls.font('Caveat-Regular.ttf'));
  if (!res.ok) throw new Error('Font load failed');
  return res.arrayBuffer();
}

// --- stamp metrics probe -----------------------------------------------------

const stampProbeFonts = new Map<'win' | 'uni', Promise<PDFFont>>();

/** A metrics-only font matching what the stamp burn uses (bold weight):
 * Helvetica-Bold for WinAnsi text, NotoSans-Bold otherwise. Cached — the
 * throwaway doc is never saved. Powers stampLayout in the editor overlay and
 * the StampPad preview so wrap/height match the burn exactly. */
export function getStampFontFor(text: string): Promise<PDFFont> {
  const key = isWinAnsi(text) ? 'win' : 'uni';
  let p = stampProbeFonts.get(key);
  if (!p) {
    p = (async () => {
      const { PDFDocument } = await getPdfLib();
      const probe = await PDFDocument.create();
      return getFontFor(probe, key === 'win' ? 'A' : '同', undefined, true);
    })();
    stampProbeFonts.set(key, p);
  }
  return p;
}
