// Transcript → PDF layout for the Speech-to-PDF tool. The wrapper is pure
// (inject a width-measuring callback) so it stays Node-smoke-testable.
// pdf-lib loads through the lazy gateway — a static import would drag
// fontkit into every page bundle that touches this module.

import { getPdfLib } from '../core/pdfLib';
import { getFontFor } from '../core/fonts';

const PAGE = { width: 595.28, height: 841.89 };
const MARGIN = 56;
const BODY_SIZE = 11.5;
const BODY_LEADING = 17;
const TITLE_SIZE = 18;
const META_SIZE = 9;

/** Greedy word-wrap driven by an injected measure callback. */
export function wrapText(
  text: string,
  measure: (s: string) => number,
  maxWidth: number,
): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split(/\n{2,}/)) {
    let current = '';
    for (const word of paragraph.replace(/\s+/g, ' ').trim().split(' ')) {
      const candidate = current ? `${current} ${word}` : word;
      if (current && measure(candidate) > maxWidth) {
        lines.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
    lines.push(''); // paragraph gap
  }
  while (lines.length && lines.at(-1) === '') lines.pop();
  return lines;
}

export interface TranscriptPdfInput {
  title: string;
  meta: string;
  text: string;
}

/** Render a transcript as a clean multi-page A4 document. */
export async function buildTranscriptPdf({ title, meta, text }: TranscriptPdfInput): Promise<Uint8Array<ArrayBuffer>> {
  const { PDFDocument, StandardFonts, rgb } = await getPdfLib();
  const doc = await PDFDocument.create();
  const bodyFont = await getFontFor(doc, `${title}\n${meta}\n${text}`);
  const titleFont = /[Ā-￿]/.test(title) ? bodyFont : await doc.embedFont(StandardFonts.HelveticaBold);

  const measure = (s: string) => bodyFont.widthOfTextAtSize(s, BODY_SIZE);
  const maxWidth = PAGE.width - MARGIN * 2;
  const lines = wrapText(text, measure, maxWidth);

  let page = doc.addPage([PAGE.width, PAGE.height]);
  let y = PAGE.height - MARGIN;

  page.drawText(title, {
    x: MARGIN,
    y: y - TITLE_SIZE,
    size: TITLE_SIZE,
    font: titleFont,
    color: rgb(0.06, 0.09, 0.16),
  });
  y -= TITLE_SIZE + 14;
  page.drawText(meta, {
    x: MARGIN,
    y: y - META_SIZE,
    size: META_SIZE,
    font: bodyFont,
    color: rgb(0.42, 0.47, 0.55),
  });
  y -= META_SIZE + 24;

  for (const line of lines) {
    if (y < MARGIN + BODY_LEADING) {
      page = doc.addPage([PAGE.width, PAGE.height]);
      y = PAGE.height - MARGIN;
    }
    if (line) {
      page.drawText(line, {
        x: MARGIN,
        y: y - BODY_SIZE,
        size: BODY_SIZE,
        font: bodyFont,
        color: rgb(0.1, 0.13, 0.2),
      });
    }
    y -= BODY_LEADING;
  }

  return doc.save();
}
