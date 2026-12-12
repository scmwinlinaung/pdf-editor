// Headless smoke test for the pdf-lib-based tool engines (Node).
// Canvas-dependent tools (compress raster, pdf-to-jpg, organize thumbs) need a
// real browser and are verified manually on the exported build.
import { PDFDocument, StandardFonts, rgb } from '@cantoo/pdf-lib';

const signal = new AbortController().signal;
const noop = () => {};

async function makeSamplePdf(pages, name = 'sample') {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= pages; i++) {
    const page = doc.addPage([595.28, 841.89]);
    page.drawText(`${name} page ${i}`, { x: 50, y: 750, size: 24, font, color: rgb(0.1, 0.1, 0.1) });
  }
  const bytes = await doc.save();
  return new File([bytes], `${name}.pdf`, { type: 'application/pdf' });
}

const ctx = (files, options) => ({
  files,
  options,
  report: noop,
  signal,
});

const out = [];
function check(label, cond, extra = '') {
  out.push(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? ` — ${extra}` : ''}`);
  if (!cond) process.exitCode = 1;
}

// 1. merge
const { mergePdfs } = await import('../src/lib/tools/merge.ts');
const a = await makeSamplePdf(3, 'alpha');
const b = await makeSamplePdf(2, 'beta');
const merged = await mergePdfs(ctx([a, b], {}));
const mdoc = await PDFDocument.load(new Uint8Array(await merged[0].blob.arrayBuffer()));
check('merge 3+2 pages → 5', mdoc.getPageCount() === 5, `got ${mdoc.getPageCount()}`);

// 2. split — ranges
const { splitPdf } = await import('../src/lib/tools/split.ts');
const extracted = await splitPdf(ctx([a], { mode: 'ranges', ranges: '1-2,3' }));
const edoc = await PDFDocument.load(new Uint8Array(await extracted[0].blob.arrayBuffer()));
check('split extract "1-2,3" → 3 pages', edoc.getPageCount() === 3, `got ${edoc.getPageCount()}`);
const every = await splitPdf(ctx([a], { mode: 'every', ranges: '' }));
check('split every → 3 files', every.length === 3 && every.every((f) => f.name.endsWith('.pdf')), every.map((f) => f.name).join(','));
const badRange = await splitPdf(ctx([a], { mode: 'ranges', ranges: '99' })).catch((e) => e);
check('split rejects out-of-range', badRange instanceof Error, badRange.message);

// 3. page numbers
const { addPageNumbers } = await import('../src/lib/tools/pageNumbers.ts');
const numbered = await addPageNumbers(ctx([a], {
  format: 'Page {n} of {N}', position: 'bottom-center', margin: 28, fontSize: 12,
  startPage: 1, startNumber: 1, pages: '', color: '#334155',
}));
const ndoc = await PDFDocument.load(new Uint8Array(await numbered[0].blob.arrayBuffer()));
check('page numbers kept 3 pages', ndoc.getPageCount() === 3, `got ${ndoc.getPageCount()}`);

// 4. watermark (WinAnsi path)
const { watermarkPdf } = await import('../src/lib/tools/watermark.ts');
const marked = await watermarkPdf(ctx([a], {
  text: 'CONFIDENTIAL', position: 'center', angle: 45, fontSize: 48, opacity: 0.3,
  color: '#dc2626', pages: '',
}));
check('watermark produced output', marked[0].blob.size > 0);
// unicode path (forces Noto embed)
const cjk = await watermarkPdf(ctx([a], {
  text: '同步 Confidential — 𝟏', position: 'center', angle: 0, fontSize: 36, opacity: 0.5,
  color: '#1d4ed8', pages: '1',
})).catch((e) => e);
check('watermark unicode (Noto fallback)', !(cjk instanceof Error), cjk.message ?? '');

// 5. jpg → pdf
const { jpgToPdf } = await import('../src/lib/tools/jpgToPdf.ts');
// 1x1 red PNG
const PNG_1PX = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
const imgFile = new File([PNG_1PX], 'tiny.png', { type: 'image/png' });
const built = await jpgToPdf(ctx([imgFile], { pageSize: 'FIT', margin: 0 }));
const bdoc = await PDFDocument.load(new Uint8Array(await built[0].blob.arrayBuffer()));
check('jpg-to-pdf FIT → 1 page 1x1px', bdoc.getPageCount() === 1 && bdoc.getPage(0).getWidth() < 2, `w=${bdoc.getPage(0)?.getWidth()}`);
const webp = new File([PNG_1PX], 'photo.webp', { type: 'image/webp' });
const rejected = await jpgToPdf(ctx([webp], { pageSize: 'A4', margin: 24 })).catch((e) => e);
check('jpg-to-pdf rejects webp', rejected instanceof Error, rejected.message);

// 6. protect → unlock round-trip
const { protectPdf } = await import('../src/lib/tools/protect.ts');
const { unlockPdf } = await import('../src/lib/tools/unlock.ts');
const { probePdf, loadPdf } = await import('../src/lib/pdf/pdfLib.ts');
const protectedFiles = await protectPdf(ctx([a], {
  password: 'hunter2', allowPrinting: true, allowCopying: false, allowModifying: false, allowAnnotating: true,
}));
const encBytes = new Uint8Array(await protectedFiles[0].blob.arrayBuffer());
const encProbe = await probePdf(encBytes);
check('protect → isEncrypted', encProbe.isEncrypted === true);
const encFile = new File([encBytes], 'protected.pdf', { type: 'application/pdf' });
const wrongPw = await unlockPdf(ctx([encFile], { password: 'wrong' })).catch((e) => e);
check('unlock wrong password → friendly error', wrongPw instanceof Error && /did not unlock/.test(wrongPw.message), wrongPw.message);
const unlocked = await unlockPdf(ctx([encFile], { password: 'hunter2' }));
const plainDoc = await loadPdf(new Uint8Array(await unlocked[0].blob.arrayBuffer()));
check('unlock round-trip → readable, 3 pages', plainDoc.getPageCount() === 3, `got ${plainDoc.getPageCount()}`);

// 7. annotate (edit/sign burn)
const { annotatePdf } = await import('../src/lib/tools/annotate.ts');
const annotated = await annotatePdf(ctx([b], {
  items: [
    { id: 't1', type: 'text', pageIndex: 0, xFrac: 0.1, yFrac: 0.1, text: 'Approved ✓ 同步', fontSizeFrac: 0.03, color: '#111827' },
    { id: 'i1', type: 'image', pageIndex: 0, xFrac: 0.5, yFrac: 0.5, wFrac: 0.3, aspect: 1, src: `data:image/png;base64,${PNG_1PX.toString('base64')}` },
  ],
  outputSuffix: 'edited',
}));
const adoc = await PDFDocument.load(new Uint8Array(await annotated[0].blob.arrayBuffer()));
check('annotate burned text+image', adoc.getPageCount() === 2 && annotated[0].name.includes('edited'), annotated[0].name);

// 8. ranges parser edge cases
const { parsePageRanges } = await import('../src/lib/pdf/ranges.ts');
check('ranges: reversed rejected', parsePageRanges('5-2', 10).error !== undefined);
check('ranges: "all"', parsePageRanges('all', 4).pages.length === 4);
check('ranges: mixed "2,4-5"', JSON.stringify(parsePageRanges('2,4-5', 10).pages) === JSON.stringify([1, 3, 4]));

console.log(out.join('\n'));
console.log(`\n${out.filter((l) => l.startsWith('PASS')).length}/${out.length} passed`);
