import { loadPdf } from '../core/pdfLib';
import { fileToUint8Array } from '../core/files';
import { assetsHaveText } from './ocr';
import { ToolSuggestError } from '../errors';
import { getPdfJs } from '../core/pdfjs';
import { extractPageLayout, groupIntoLines, mergeParagraphs, bodyFontSize, orderLines, type LayoutParagraph } from '../core/textLayout';
import type { OutputFile, ToolContext } from '../types';

export interface PdfToWordOptions {
  /** start a new Word page at every PDF page boundary */
  pageBreaks: boolean;
}

const NO_TEXT_MESSAGE =
  'This PDF has no readable text — it looks like a scan. Run it through the OCR PDF tool first, then convert the result to Word.';

interface PageAsset {
  kind: string;
  getText?: () => string;
}

/**
 * Map layout paragraphs onto docx paragraphs: headings → Heading1-3 styles,
 * list items → bullets, body → plain paragraphs. With `pageBreaks`, the first
 * paragraph of every PDF page after the first starts a new Word page.
 * Exported pure (no pdfjs) for the smoke test.
 */
export async function paragraphsToDocx(paragraphs: LayoutParagraph[], pageBreaks: boolean): Promise<Uint8Array> {
  const { Document, Packer, Paragraph, TextRun, HeadingLevel } = await import('docx');
  let lastPage = 0;
  const children: InstanceType<typeof Paragraph>[] = [];
  for (const p of paragraphs) {
    if (!p.text) continue;
    const breakBefore = pageBreaks && lastPage > 0 && p.page !== lastPage;
    lastPage = p.page;
    // docx ≥ 9.21 serializes `pageBreakBefore: false` as <w:pageBreakBefore/>
    // (a hard break!), so the option is only attached when actually true.
    const breakOpt = breakBefore ? { pageBreakBefore: true } : {};
    if (p.kind === 'heading') {
      const level = p.level === 1 ? HeadingLevel.HEADING_1 : p.level === 2 ? HeadingLevel.HEADING_2 : HeadingLevel.HEADING_3;
      children.push(new Paragraph({ text: p.text, heading: level, ...breakOpt }));
    } else if (p.kind === 'list') {
      children.push(new Paragraph({ text: p.text, bullet: { level: 0 }, ...breakOpt }));
    } else {
      children.push(new Paragraph({ children: [new TextRun(p.text)], ...breakOpt }));
    }
  }
  const doc = new Document({
    sections: [{ children: children.length > 0 ? children : [new Paragraph('')] }],
  });
  // Node (smoke tests) gets toBuffer; browsers get toBlob — both documented paths
  if (typeof Buffer !== 'undefined') {
    const buf = await Packer.toBuffer(doc);
    return new Uint8Array(buf);
  }
  const blob = await Packer.toBlob(doc);
  return new Uint8Array(await blob.arrayBuffer());
}

/**
 * Convert a text PDF into an editable Word document: rebuild the text layer
 * as flowing paragraphs with font-size heading detection — entirely in the
 * browser. Scanned PDFs are rejected with a pointer to the OCR tool.
 */
export async function pdfToDocx({ files, options, report, signal }: ToolContext): Promise<OutputFile[]> {
  const opts = options as unknown as PdfToWordOptions;
  const pageBreaks = opts?.pageBreaks === true;
  const file = files[0];
  const base = file.name.replace(/\.pdf$/i, '');

  // 1) classify — pdf-lib text detection (0-indexed), before any heavy import,
  //    so scanned PDFs fail fast with the OCR suggestion
  report({ percent: 2, label: 'Checking the PDF…' });
  const srcDoc = await loadPdf(await fileToUint8Array(file));
  const pageCount = srcDoc.getPageCount();
  let textPages = 0;
  for (let i = 0; i < pageCount; i++) {
    signal.throwIfAborted();
    try {
      const assets = srcDoc.getPage(i).extractContents() as unknown as PageAsset[];
      if (assetsHaveText(assets)) textPages++;
    } catch {
      // unparseable page — counts as scanned
    }
    report({ percent: 2 + ((i + 1) / pageCount) * 5, label: `Checking page ${i + 1} of ${pageCount}` });
  }
  if (textPages === 0) throw new ToolSuggestError(NO_TEXT_MESSAGE, 'ocr-pdf');

  // 2) extract the text layout with pdf.js (1-indexed getPage) — fresh buffer
  //    copy because pdfjs may transfer the ArrayBuffer it is handed
  const pdfjs = await getPdfJs();
  const pdf = await pdfjs.getDocument({ data: await fileToUint8Array(file) }).promise;
  const lines = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    signal.throwIfAborted();
    const page = await pdf.getPage(n);
    const viewport = page.getViewport({ scale: 1 });
    const spans = await extractPageLayout(page, n);
    lines.push(...orderLines(groupIntoLines(spans), viewport.width));
    report({ percent: 7 + (n / pdf.numPages) * 55, label: `Reading page ${n} of ${pdf.numPages}` });
  }
  const paragraphs = mergeParagraphs(lines, bodyFontSize(lines));

  // 3) build the docx (lazy heavy import) and hand back the download
  report({ percent: 64, label: 'Building Word document…' });
  const bytes = await paragraphsToDocx(paragraphs, pageBreaks);
  signal.throwIfAborted();
  report({
    percent: 96,
    label: textPages < pageCount
      ? `Finishing… (${pageCount - textPages} scanned page${pageCount - textPages > 1 ? 's' : ''} skipped)`
      : 'Finishing…',
  });
  return [{
    name: `${base}.docx`,
    blob: new Blob([bytes.buffer as ArrayBuffer], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }),
  }];
}
