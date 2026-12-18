import type { PDFFont, PDFDocument } from '@cantoo/pdf-lib';
import { getPdfLib } from './pdfLib';

// Noto Sans (OFL) covers far more scripts than the WinAnsi standard fonts,
// so it is the fallback for unicode text (accented chars, CJK, etc.).

let notoPromise: Promise<Uint8Array> | null = null;

function loadNoto(): Promise<Uint8Array> {
  notoPromise ??= fetch('/fonts/NotoSans-Regular.ttf')
    .then((res) => {
      if (!res.ok) throw new Error(`Font load failed: ${res.status}`);
      return res.arrayBuffer();
    })
    .then((buf) => new Uint8Array(buf));
  return notoPromise;
}

/** The standard font matching a span's original generic family (pdf.js
 * `font.fallbackName`). New text boxes omit `family` and get Helvetica. */
export type StandardFamily = 'serif' | 'monospace' | 'sans-serif';

/**
 * Embed a font able to encode `text`. When `family` is given (text edited
 * from an existing span), the matching standard font is used so the
 * replacement keeps the original look — serif stays Times, monospace stays
 * Courier. Anything non-WinAnsi falls back to subsetted Noto Sans via
 * fontkit (sans-only — its script coverage matters more than the category).
 */
export async function getFontFor(pdfDoc: PDFDocument, text: string, family?: StandardFamily): Promise<PDFFont> {
  const { StandardFonts } = await getPdfLib();
  const standard = await pdfDoc.embedFont(
    family === 'serif' ? StandardFonts.TimesRoman : family === 'monospace' ? StandardFonts.Courier : StandardFonts.Helvetica,
  );
  try {
    standard.encodeText(text);
    return standard;
  } catch {
    // non-WinAnsi characters present — embed Noto
    const fontkit = (await import('@pdf-lib/fontkit')).default;
    pdfDoc.registerFontkit(fontkit);
    return pdfDoc.embedFont(await loadNoto(), { subset: true });
  }
}

/** CSS font stack matching what getFontFor embeds — keeps the editor overlay
 * visually consistent with the exported PDF. */
export function cssFontStack(family?: StandardFamily): string | undefined {
  return family === 'serif'
    ? "'Times New Roman', Times, serif"
    : family === 'monospace'
      ? "'Courier New', Courier, monospace"
      : family === 'sans-serif'
        ? undefined // site default (sans) — matches Helvetica
        : undefined;
}


/** Load the Caveat handwriting font bytes (for signature "type" mode). */
export async function loadCaveat(): Promise<ArrayBuffer> {
  const res = await fetch('/fonts/Caveat-Regular.ttf');
  if (!res.ok) throw new Error('Font load failed');
  return res.arrayBuffer();
}
