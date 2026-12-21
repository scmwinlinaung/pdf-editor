import type { PDFFont, PDFDocument } from '@cantoo/pdf-lib';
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
 * visually consistent with the exported PDF. */
export function cssFontStack(family?: StandardFamily): string | undefined {
  return family === 'serif'
    ? "'Times New Roman', Times, serif"
    : family === 'monospace'
      ? "'Courier New', Courier, monospace"
      : undefined; // sans → site default stack, matches Helvetica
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
