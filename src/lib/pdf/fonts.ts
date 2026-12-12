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

/**
 * Embed a font able to encode `text`. Standard Helvetica is used whenever the
 * text fits WinAnsi (small PDF, renders everywhere); anything else falls back
 * to subsetted Noto Sans via fontkit.
 */
export async function getFontFor(pdfDoc: PDFDocument, text: string): Promise<PDFFont> {
  const { StandardFonts } = await getPdfLib();
  const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
  try {
    helvetica.encodeText(text);
    return helvetica;
  } catch {
    // non-WinAnsi characters present — embed Noto
    const fontkit = (await import('@pdf-lib/fontkit')).default;
    pdfDoc.registerFontkit(fontkit);
    return pdfDoc.embedFont(await loadNoto(), { subset: true });
  }
}

/** Load the Caveat handwriting font bytes (for signature "type" mode). */
export async function loadCaveat(): Promise<ArrayBuffer> {
  const res = await fetch('/fonts/Caveat-Regular.ttf');
  if (!res.ok) throw new Error('Font load failed');
  return res.arrayBuffer();
}
