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

// 9. image spans (Edit Images detection mapping)
const { toImageSpan } = await import('../src/lib/tools/imageSpans.ts');
const imgDoc = await PDFDocument.create();
const pngImg = await imgDoc.embedPng(PNG_1PX);
const imgPage = imgDoc.addPage([595.28, 841.89]);
imgPage.drawImage(pngImg, { x: 100, y: 200, width: 150, height: 75 });
const imgPdf = await loadPdf(new Uint8Array(await imgDoc.save()));
const imgAssets = (await imgPdf.getPage(0).extractContents()).filter((as) => as.kind === 'image');
check('extractContents found the drawn image', imgAssets.length === 1, `got ${imgAssets.length}`);
const span = toImageSpan(imgAssets[0], 595.28, 841.89);
check(
  'toImageSpan maps page fractions',
  !!span &&
    Math.abs(span.xFrac - 100 / 595.28) < 1e-6 &&
    Math.abs(span.yFrac - (1 - 275 / 841.89)) < 1e-6 &&
    Math.abs(span.wFrac - 150 / 595.28) < 1e-6 &&
    Math.abs(span.hFrac - 75 / 841.89) < 1e-6 &&
    span.mime === 'image/png',
  JSON.stringify(span),
);
// flipped-Y repair: generators painting `cm w 0 0 -h x y+h` report y as the TOP
const flippedFixed = toImageSpan(
  { x: 0, y: 841.89, width: 100, height: 100, drawWidth: 595.28, drawHeight: 841.89, mimeType: 'image/jpeg' },
  595.28,
  841.89,
);
check(
  'toImageSpan repairs flipped-Y full-page image',
  !!flippedFixed && Math.abs(flippedFixed.yFrac) < 1e-6 && Math.abs(flippedFixed.hFrac - 1) < 1e-6,
  JSON.stringify(flippedFixed),
);
check(
  'toImageSpan rejects off-page asset',
  toImageSpan({ x: -5000, y: 0, width: 10, height: 10, drawWidth: 10, drawHeight: 10, mimeType: 'image/png' }, 595.28, 841.89) === null,
);

// 10. OCR helpers + born-digital fast path (no tesseract / pdf.js needed)
const ocr = await import('../src/lib/tools/ocr.ts');
check(
  'wordsToTextLayer maps bboxes to points',
  (() => {
    const ops = ocr.wordsToTextLayer(
      [
        { text: 'Hello', bbox: { x0: 100, y0: 200, x1: 300, y1: 260 } },
        { text: '  ', bbox: { x0: 0, y0: 0, x1: 10, y1: 10 } },
        { text: 'X', bbox: { x0: 50, y0: 50, x1: 52, y1: 50 } }, // zero-height → dropped
      ],
      400, 800, 800, 1600,
    );
    const [op] = ops;
    return (
      ops.length === 1 &&
      op.text === 'Hello' &&
      Math.abs(op.x - 50) < 1e-9 &&
      Math.abs(op.y - (800 - 130)) < 1e-9 &&
      Math.abs(op.size - 25.5) < 1e-9
    );
  })(),
  JSON.stringify(ocr.wordsToTextLayer([{ text: 'H', bbox: { x0: 100, y0: 200, x1: 300, y1: 260 } }], 400, 800, 800, 1600)),
);
check('assetsHaveText detects text assets', ocr.assetsHaveText([{ kind: 'text', getText: () => 'hi ' }]) === true);
check('assetsHaveText ignores whitespace-only', ocr.assetsHaveText([{ kind: 'text', getText: () => '  ' }]) === false);
check('flattenWords traverses null-safe', ocr.flattenWords(null).length === 0 && ocr.flattenWords({ blocks: null }).length === 0);

// fast path: a born-digital PDF with skip=on must finish without pdf.js/tesseract
const ocrTarget = await makeSamplePdf(2, 'alpha');
const ocrOut = await ocr.ocrPdf(ctx([ocrTarget], {
  pages: '', dpi: 200, skipTextPages: true, output: 'both',
}));
check('ocr fast path produces pdf+txt', ocrOut.length === 2 && ocrOut[0].name === 'alpha-ocr.pdf' && ocrOut[1].name === 'alpha-ocr.txt', ocrOut.map((f) => f.name).join(','));
const ocrDoc = await PDFDocument.load(new Uint8Array(await ocrOut[0].blob.arrayBuffer()));
check('ocr fast path keeps page count', ocrDoc.getPageCount() === 2, `got ${ocrDoc.getPageCount()}`);
const ocrTxt = await ocrOut[1].blob.text();
check('ocr txt carries copied-page text', ocrTxt.includes('===== Page 1 =====') && ocrTxt.includes('alpha page 1'), ocrTxt.slice(0, 60));
check('ocr output choice: txt only', (await ocr.ocrPdf(ctx([ocrTarget], { pages: '1', dpi: 200, skipTextPages: true, output: 'txt' }))).length === 1);
check('ocr bad range rejected', await ocr.ocrPdf(ctx([ocrTarget], { pages: '99', dpi: 200, skipTextPages: true, output: 'both' })).catch((e) => e) instanceof Error);

// 11. watermark position calculator (shared by engine + live preview)
const { calcWatermarkPosition } = await import('../src/lib/tools/watermark.ts');
const bl = calcWatermarkPosition('bottom-left', 500, 700, 100, 30);
check('watermark pos: bottom-left margin-anchored', bl.x === 40 && bl.y === 40, JSON.stringify(bl));
const tr = calcWatermarkPosition('top-right', 500, 700, 100, 30);
check('watermark pos: top-right margin-anchored', tr.x === 500 - 100 - 40 && tr.y === 700 - 30 - 40, JSON.stringify(tr));
const ctr = calcWatermarkPosition('center', 500, 700, 100, 30);
check('watermark pos: center centered', ctr.x === 200 && ctr.y === 335, JSON.stringify(ctr));

// 12. ink burn (pencil strokes + cross marks → vector lines)
const inkFile = await makeSamplePdf(1, 'inkbase');
const inkOut = await annotatePdf(ctx([inkFile], {
  items: [
    { id: 'k1', type: 'ink', pageIndex: 0, widthFrac: 0.004, color: '#dc2626', points: [{ xFrac: 0.1, yFrac: 0.1 }, { xFrac: 0.5, yFrac: 0.5 }, { xFrac: 0.8, yFrac: 0.3 }] },
    { id: 'k2', type: 'ink', pageIndex: 0, widthFrac: 0.008, color: '#111827', breaks: [1], points: [{ xFrac: 0.2, yFrac: 0.6 }, { xFrac: 0.4, yFrac: 0.8 }, { xFrac: 0.4, yFrac: 0.6 }, { xFrac: 0.2, yFrac: 0.8 }] },
  ],
  outputSuffix: 'edited',
}));
const idoc = await PDFDocument.load(new Uint8Array(await inkOut[0].blob.arrayBuffer()));
const inkAssets = await idoc.getPage(0).extractContents();
const graphics = inkAssets.filter((as) => as.kind === 'graphics');
check('ink burned as vector graphics', graphics.length > 0, `graphics assets: ${graphics.length}`);
check('ink svg content non-empty', graphics.some((g) => (g.getSvg?.() ?? '').includes('<')), `${graphics.length} assets`);

// 13. stretched image burn (explicit hFrac overrides aspect)
const stOut = await annotatePdf(ctx([a], {
  items: [
    { id: 's1', type: 'image', pageIndex: 0, xFrac: 0.1, yFrac: 0.1, wFrac: 0.5, hFrac: 0.2, aspect: 1, src: `data:image/png;base64,${PNG_1PX.toString('base64')}` },
  ],
  outputSuffix: 'edited',
}));
const sdoc = await PDFDocument.load(new Uint8Array(await stOut[0].blob.arrayBuffer()));
const sImgs = (await sdoc.getPage(0).extractContents()).filter((as) => as.kind === 'image');
check(
  'stretched image burns with explicit height',
  sImgs.length === 1 && Math.abs(sImgs[0].drawHeight - 0.2 * 841.89) < 0.01 && Math.abs(sImgs[0].drawWidth - 0.5 * 595.28) < 0.01,
  JSON.stringify(sImgs.map((im) => ({ w: im.drawWidth, h: im.drawHeight }))),
);

// 14. TTS text helpers (pure — no models loaded)
const ttsText = await import('../src/lib/tts/text.ts');
const sentences = ttsText.splitSentences('Dr. Smith visited Washington. He arrived at 5 p.m. on Tue.');
check(
  'splitSentences abbreviation-safe',
  sentences.length === 2 && sentences[0] === 'Dr. Smith visited Washington.' && sentences[1].startsWith('He arrived'),
  JSON.stringify(sentences),
);
const runOn = 'word '.repeat(200).trim(); // 1000 chars, no terminators
const chunks = ttsText.splitIntoChunks(runOn, 400);
check(
  'splitIntoChunks packs long text ≤ 400 chars',
  chunks.length >= 3 && chunks.every((c) => c.length <= 400) && chunks.join(' ').split(/\s+/).length === 200,
  JSON.stringify(chunks.map((c) => c.length)),
);
check(
  'splitIntoChunks empty → []',
  ttsText.splitIntoChunks('   \n  ').length === 0,
);
check(
  'cleanupForSpeech strips ligatures/soft hyphens/control chars',
  ttsText.cleanupForSpeech('ﬁle­name \u0000x') === 'filename x',
  JSON.stringify(ttsText.cleanupForSpeech('ﬁle­name \u0000x')),
);

// 15. MP3 encoding primitives (lamejs is pure JS — works in Node)
const mp3 = await import('../src/lib/tts/mp3.ts');
const clamped = mp3.floatToInt16(new Float32Array([-2, -0.5, 0, 0.5, 2]));
check(
  'floatToInt16 clamps ±1 and rounds',
  clamped[0] === -32768 && clamped[1] === -16384 && clamped[2] === 0 && clamped[3] === 16384 && clamped[4] === 32767,
  JSON.stringify([...clamped]),
);
const enc = await mp3.Mp3StreamEncoder.create();
enc.addPcm(new Float32Array(24000)); // one second of silence
const mp3Blob = enc.finish();
check(
  'Mp3StreamEncoder produces audio/mpeg blob',
  mp3Blob.type === 'audio/mpeg' && mp3Blob.size > 44,
  `type=${mp3Blob.type} size=${mp3Blob.size}`,
);

// 16. pdfToSpeech error paths (both fire BEFORE any model load)
const tts = await import('../src/lib/tools/pdfToSpeech.ts');
const blankDoc = await PDFDocument.create();
blankDoc.addPage([595.28, 841.89]); // no text drawn
const blankFile = new File([await blankDoc.save()], 'blank.pdf', { type: 'application/pdf' });
const noTextErr = await tts.pdfToSpeech(ctx([blankFile], { voice: 'af_heart', speed: 1 })).catch((e) => e);
check(
  'no-text PDF → ToolSuggestError → ocr-pdf',
  noTextErr instanceof Error && noTextErr.name === 'ToolSuggestError' && noTextErr.suggestSlug === 'ocr-pdf',
  noTextErr.message,
);

// over-cap document (~160k chars) → suggests split-pdf
async function makeLongPdf(totalChars) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const line = 'the quick brown fox jumps over the lazy dog '.repeat(10); // 450 chars
  let remaining = totalChars;
  while (remaining > 0) {
    const page = doc.addPage([595.28, 841.89]);
    for (let l = 0; l < 8 && remaining > 0; l++) {
      page.drawText(line.slice(0, Math.min(line.length, remaining)), { x: 30, y: 780 - l * 24, size: 10, font });
      remaining -= Math.min(line.length, remaining);
    }
  }
  return new File([await doc.save()], 'long.pdf', { type: 'application/pdf' });
}
const longErr = await tts.pdfToSpeech(ctx([await makeLongPdf(160_000)], { voice: 'af_heart', speed: 1 })).catch((e) => e);
check(
  'over-cap document → ToolSuggestError → split-pdf',
  longErr instanceof Error && longErr.name === 'ToolSuggestError' && longErr.suggestSlug === 'split-pdf',
  longErr.message,
);

// 17. phonemizer (espeak-ng pure-JS build — no network, no wasm)
const { phonemizeSentence } = await import('../src/lib/tts/phonemize.ts');
const ipa = await phonemizeSentence('Hello world.', 'a');
check(
  'phonemizeSentence converts to IPA',
  typeof ipa === 'string' && ipa.length > 0 && !/hello/i.test(ipa) && !/world/i.test(ipa),
  ipa,
);
const numPhonemes = await phonemizeSentence('It costs $5 in 1960.', 'a');
check(
  'phonemizeSentence expands money and years',
  !numPhonemes.includes('$') && numPhonemes.length > 10,
  numPhonemes,
);

// 18. transcript → PDF layout (pure wrap + real PDF build)
const transcript = await import('../src/lib/asr/transcript.ts');
const measure = (s) => s.length * 5; // 5px per char → 40-char lines at maxWidth 200
const wrapped = transcript.wrapText(
  'The quick brown fox jumps over the lazy dog.\n\nSecond paragraph here.',
  measure,
  200,
);
check(
  'wrapText wraps and keeps paragraph gap',
  wrapped[0] === 'The quick brown fox jumps over the lazy' && wrapped.at(-1) === 'Second paragraph here.' && wrapped.includes(''),
  JSON.stringify(wrapped),
);
const longWord = transcript.wrapText('supercalifragilistic', measure, 50);
check('wrapText keeps overlong single words', longWord.length === 1 && longWord[0] === 'supercalifragilistic', JSON.stringify(longWord));
const tPdf = await transcript.buildTranscriptPdf({
  title: 'Voice note',
  meta: 'Transcribed on your device · 1 min recording · just now',
  text: 'Hello there. This is a transcription test with a few lines of text to lay out across the page.',
});
const tDoc = await PDFDocument.load(tPdf);
check('buildTranscriptPdf produces A4 pages', tDoc.getPageCount() >= 1 && Math.round(tDoc.getPage(0).getWidth()) === 595, `pages=${tDoc.getPageCount()}`);
const tAssets = await tDoc.getPage(0).extractContents();
check('transcript pdf carries the text', tAssets.some((a) => a.kind === 'text' && (a.getText?.() ?? '').includes('transcription test')));

// 19. ink geometry helpers (extracted from PdfEditor — pure)
const ink = await import('../src/components/editor/inkGeometry.ts');
const approx = (a, b) => Math.abs(a - b) < 1e-9;
const sq = ink.inkBBox([{ xFrac: 0.2, yFrac: 0.2 }, { xFrac: 0.4, yFrac: 0.4 }], 0.04);
check(
  'inkBBox pads by half width around the stroke extent',
  approx(sq.xFrac, 0.18) && approx(sq.yFrac, 0.18) && approx(sq.wFrac, 0.24) && approx(sq.hFrac, 0.24),
  JSON.stringify(sq),
);
const degenerate = ink.inkBBox([{ xFrac: 0.5, yFrac: 0.5 }], 0);
check('inkBBox keeps zero-area strokes non-degenerate', degenerate.wFrac >= 1e-6 && degenerate.hFrac >= 1e-6, JSON.stringify(degenerate));
const segs = ink.inkSegmentPoints([{ xFrac: 0, yFrac: 0 }, { xFrac: 0.5, yFrac: 0 }, { xFrac: 0.5, yFrac: 1 }, { xFrac: 1, yFrac: 1 }], [1]);
check(
  'inkSegmentPoints splits at breaks normalized to the 0..1 box',
  segs.length === 2 && segs[0] === '0,0 0.5,0' && segs[1] === '0.5,1 1,1',
  JSON.stringify(segs),
);
const unbroken = ink.inkSegmentPoints([{ xFrac: 0, yFrac: 0.25 }, { xFrac: 1, yFrac: 0.75 }]);
check('inkSegmentPoints without breaks → one segment', unbroken.length === 1 && unbroken[0] === '0,0 1,1', JSON.stringify(unbroken));

// 20. textLayout — line grouping (pure)
const tl = await import('../src/lib/pdf/textLayout.ts');
const lspan = (text, x, baselineY, fontSize = 11, page = 1, width = text.length * fontSize * 0.5) =>
  ({ text, x, baselineY, width, fontSize, page });
{
  // gap > 0.22em inserts exactly one space; pre-existing spaces are not doubled
  const lines = tl.groupIntoLines([lspan('Hello', 50, 100), lspan('world', 150, 100), lspan('again ', 260, 100), lspan('now', 330, 100)]);
  check('groupIntoLines joins same baseline with one space', lines.length === 1 && lines[0].text === 'Hello world again now', JSON.stringify(lines.map((l) => l.text)));
}
{
  // 6pt baseline offset at 12pt body (tol 4.2) splits; 2pt superscript offset joins
  const split = tl.groupIntoLines([lspan('top', 50, 100, 12), lspan('bottom', 50, 94, 12)]);
  const sup = tl.groupIntoLines([lspan('E', 50, 100, 12), lspan('mc2', 58, 102, 8)]);
  check('groupIntoLines splits 6pt offset, keeps 2pt superscript', split.length === 2 && sup.length === 1 && sup[0].text === 'Emc2', `split=${split.length} sup="${sup.map((l) => l.text).join('|')}"`);
}
{
  // x-order restored from shuffled input; line fontSize = max span size
  const lines = tl.groupIntoLines([lspan('world', 150, 100, 11), lspan('Hello', 50, 100, 18)]);
  check('groupIntoLines orders by x and takes max size', lines[0].text === 'Hello world' && lines[0].fontSize === 18, JSON.stringify(lines[0]));
}

// 21. textLayout — body size + paragraph merging
const body11 = [
  lspan('First regular sentence here.', 50, 800, 11),
  lspan('Second regular sentence here.', 50, 784, 11),
  lspan('Third regular sentence here.', 50, 768, 11),
  lspan('Fourth regular sentence.', 50, 740, 11), // 28pt gap > 1.55 × 16pt leading → new paragraph
  lspan('Fifth continues that paragraph.', 50, 724, 11),
];
check('bodyFontSize = char-weighted mode', tl.bodyFontSize([...body11, lspan('Big heading', 50, 700, 20), lspan('Another heading', 50, 680, 20)]) === 11, String(tl.bodyFontSize(body11)));
const paras = tl.mergeParagraphs(tl.orderLines(body11.map((s) => ({ text: s.text, x: s.x, baselineY: s.baselineY, fontSize: s.fontSize, width: s.width, page: s.page })), 595), 11);
check('mergeParagraphs gap rule splits paragraphs', paras.length === 2 && paras[0].text.startsWith('First regular') && paras[1].text.startsWith('Fourth regular'), JSON.stringify(paras.map((p) => p.text)));
{
  const indented = [
    lspan('No indent start of text.', 50, 800),
    lspan('  Indented continuation splits off.', 70, 784), // 20pt > 1.2 × 11pt indent
  ];
  const p = tl.mergeParagraphs(indented, 11);
  check('mergeParagraphs indent rule splits', p.length === 2, JSON.stringify(p.map((x) => x.text)));
}
{
  const listed = [lspan('- first bullet point', 50, 800), lspan('and it keeps flowing on', 50, 784), lspan('1. numbered item', 50, 768)];
  const p = tl.mergeParagraphs(listed, 11);
  check('mergeParagraphs list markers never merge', p.length === 3 && p[0].kind === 'list' && p[1].kind === 'body' && p[2].kind === 'list', JSON.stringify(p.map((x) => `${x.kind}:${x.text}`)));
}
{
  const heads = [lspan('Heading one', 50, 800, 20), lspan('Heading two', 50, 780, 16), lspan('Heading three', 50, 760, 13.5), lspan('Body size text', 50, 744, 11.5)];
  const p = tl.mergeParagraphs(heads, 11);
  const lv = p.map((x) => x.level);
  check('mergeParagraphs heading levels by size ratio', JSON.stringify(lv) === '[1,2,3,0]', JSON.stringify(lv));
}
{
  const long = lspan('L'.repeat(300), 50, 800, 16);
  const p = tl.mergeParagraphs([long], 11);
  check('mergeParagraphs keeps 300-char large text as body', p.length === 1 && p[0].kind === 'body' && p[0].level === 0, JSON.stringify(p[0]?.kind));
}
{
  const hyphen = [lspan('it was a docu-', 50, 800), lspan('ment of record.', 50, 784)];
  const p = tl.mergeParagraphs(hyphen, 11);
  check('mergeParagraphs dehyphenates across lines', p.length === 1 && p[0].text === 'it was a document of record.', JSON.stringify(p));
}
{
  const carry = [lspan('Page one ends mid-thought', 50, 800), lspan('page two resumes it here', 50, 810, 11, 2)];
  const p = tl.mergeParagraphs(carry, 11);
  check('mergeParagraphs carries open body across pages', p.length === 1 && p[0].text === 'Page one ends mid-thought page two resumes it here', JSON.stringify(p));
}

// 22. textLayout — column anchors
check('columnAnchors clusters within 6pt', JSON.stringify(tl.columnAnchors([lspan('a', 20, 0), lspan('b', 24, 0), lspan('c', 220, 0), lspan('d', 424, 0), lspan('e', 420, 0)])) === '[22,220,422]', JSON.stringify(tl.columnAnchors([lspan('a', 20, 0), lspan('b', 24, 0), lspan('c', 220, 0), lspan('d', 424, 0), lspan('e', 420, 0)])));
check('columnAnchors empty → []', tl.columnAnchors([]).length === 0);
{
  // two-column guard: narrow lines in two x-clusters → left column first
  const col = (x, ys) => ys.map((y, i) => ({ text: `L${i}`, x, baselineY: y, fontSize: 11, width: 100, page: 1 }));
  const twoCol = [...col(50, [800, 780, 760]), ...col(350, [790, 770, 750])];
  const ordered = tl.orderLines(twoCol, 595);
  check('orderLines column guard emits left column first', ordered.slice(0, 3).every((l) => l.x === 50) && ordered.slice(3).every((l) => l.x === 350), JSON.stringify(ordered.map((l) => l.x)));
  const wide = [...col(50, [800, 780, 760]), { text: 'W'.repeat(400), x: 50, baselineY: 700, fontSize: 11, width: 500, page: 1 }];
  check('orderLines skips column guard when a line is wide', tl.orderLines(wide, 595).length === wide.length, 'ok');
}

// 23. minimalXlsx — pure builders
const xl = await import('../src/lib/xlsx/minimalXlsx.ts');
check(
  'colName covers A→Z→AA→AZ→AAA',
  xl.colName(1) === 'A' && xl.colName(26) === 'Z' && xl.colName(27) === 'AA' && xl.colName(52) === 'AZ' && xl.colName(703) === 'AAA',
  `${xl.colName(1)},${xl.colName(27)},${xl.colName(703)}`,
);
check('cellRef composes col+row', xl.cellRef(27, 3) === 'AA3', xl.cellRef(27, 3));
check(
  'escapeXml escapes XML specials',
  xl.escapeXml(`<&>"'`) === '&lt;&amp;&gt;&quot;&apos;',
  xl.escapeXml(`<&>"'`),
);
check(
  'numberLike: numbers → number, currency/percent → string',
  xl.numberLike('1,234.5') === 1234.5 && xl.numberLike('-42') === -42 && xl.numberLike('+7') === 7 && xl.numberLike('50%') === null && xl.numberLike('$5') === null && xl.numberLike('3.2.1') === null,
  `50%→${xl.numberLike('50%')}`,
);

// 24. minimalXlsx — buildXlsx round-trip through jszip
const JSZip = (await import('jszip')).default;
{
  const blob = await xl.buildXlsx([
    { name: 'Data', rows: [[{ type: 'string', value: 'Name & <rank>' }, { type: 'number', value: 42 }], [{ type: 'string', value: 'Ada' }]] },
    { name: 'Page 2', rows: [[{ type: 'number', value: 1.5 }]] },
  ]);
  check('buildXlsx returns spreadsheetml blob', blob.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' && blob.size > 0, blob.type);
  const zip = await JSZip.loadAsync(await blob.arrayBuffer());
  for (const part of ['[Content_Types].xml', '_rels/.rels', 'xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml', 'xl/worksheets/sheet1.xml', 'xl/worksheets/sheet2.xml']) {
    check(`xlsx part present: ${part}`, zip.file(part) !== null);
  }
  const sheet1 = await zip.file('xl/worksheets/sheet1.xml').async('string');
  check(
    'sheet1 has inlineStr at A1 (escaped) + number cell at B1',
    sheet1.includes('<c r="A1" t="inlineStr">') && sheet1.includes('Name &amp; &lt;rank&gt;') && sheet1.includes('<c r="B1"><v>42</v></c>'),
    sheet1.slice(0, 200),
  );
  const workbook = await zip.file('xl/workbook.xml').async('string');
  check('workbook names both sheets', workbook.includes('name="Data"') && workbook.includes('name="Page 2"'), workbook.slice(-150));
}

// 25/27. convert error paths — scanned/blank PDFs suggest OCR before heavy imports
const d2w = await import('../src/lib/tools/pdfToDocx.ts');
const d2x = await import('../src/lib/tools/pdfToXlsx.ts');
const docxErr = await d2w.pdfToDocx(ctx([blankFile], { pageBreaks: false })).catch((e) => e);
check(
  'no-text PDF → pdfToDocx ToolSuggestError → ocr-pdf',
  docxErr instanceof Error && docxErr.name === 'ToolSuggestError' && docxErr.suggestSlug === 'ocr-pdf',
  docxErr.message,
);
const xlsxErr = await d2x.pdfToXlsx(ctx([blankFile], { layout: 'single-sheet' })).catch((e) => e);
check(
  'no-text PDF → pdfToXlsx ToolSuggestError → ocr-pdf',
  xlsxErr instanceof Error && xlsxErr.name === 'ToolSuggestError' && xlsxErr.suggestSlug === 'ocr-pdf',
  xlsxErr.message,
);

// 26. docx assembly — headings, bullets, page breaks land in document.xml
{
  const bytes = await d2w.paragraphsToDocx(
    [
      { text: 'Report title', page: 1, kind: 'heading', level: 1, fontSize: 20 },
      { text: 'Body text flows here.', page: 1, kind: 'body', level: 0, fontSize: 11 },
      { text: '- item one', page: 2, kind: 'list', level: 0, fontSize: 11 },
      { text: 'Second section', page: 2, kind: 'heading', level: 2, fontSize: 16 },
    ],
    true,
  );
  const zip = await JSZip.loadAsync(bytes);
  const xml = await zip.file('word/document.xml').async('string');
  check(
    'docx has Heading1/2 styles, bullet, body text, page break',
    xml.includes('Heading1') && xml.includes('Heading2') && xml.includes('numPr') && xml.includes('Body text flows here.') && /pageBreakBefore/i.test(xml),
    `${xml.length} bytes`,
  );
}

// 28. xlsx grid assembly — anchors, numbers, column preservation
{
  const rows = d2x.spansToRows(
    [
      [lspan('Item', 50, 100), lspan('Qty', 200, 100)],
      [lspan('Apples', 52, 84), lspan('4', 202, 84)],
      [lspan('Bananas', 48, 68), lspan('12.5', 198, 68)],
    ],
    [50, 200],
  );
  check(
    'spansToRows maps columns by anchor and types numbers',
    rows.length === 3 && rows[0][0]?.value === 'Item' && rows[0][1]?.value === 'Qty' && rows[1][1]?.type === 'number' && rows[1][1]?.value === 4 && rows[2][1]?.value === 12.5 && rows[1][0]?.type === 'string',
    JSON.stringify(rows),
  );
  const gap = d2x.spansToRows([[lspan('a', 50, 100), lspan('b', 300, 100)]], [50, 175, 300]);
  check('spansToRows keeps column gaps', gap[0][0]?.value === 'a' && gap[0][1] === undefined && gap[0][2]?.value === 'b', JSON.stringify(gap));
  const noAnchors = d2x.spansToRows([[lspan('only', 50, 100)]], []);
  check('spansToRows with no anchors → single column', noAnchors[0][0]?.value === 'only', JSON.stringify(noAnchors));
}

// 29. full happy path in Node — real sample PDF through both run fns
{
  const sample = await makeSamplePdf(2, 'conv'); // has real text
  const docxOut = await d2w.pdfToDocx(ctx([sample], { pageBreaks: true }));
  check(
    'pdfToDocx happy path → sample.docx with correct mime',
    docxOut.length === 1 && docxOut[0].name === 'conv.docx' && docxOut[0].blob.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    `${docxOut[0]?.name} ${docxOut[0]?.blob.type}`,
  );
  const dzip = await JSZip.loadAsync(await docxOut[0].blob.arrayBuffer());
  const dxml = await dzip.file('word/document.xml').async('string');
  // the two sample lines are same-size body text at the same indent, so the
  // designed cross-page carry-over flows them into one paragraph — a hard page
  // break between them would be wrong; §26 covers pageBreakBefore explicitly
  check('docx carries the sample text', dxml.includes('conv page 1') && dxml.includes('conv page 2'), dxml.slice(0, 120));
  const noBreakOut = await d2w.pdfToDocx(ctx([sample], { pageBreaks: false }));
  const nbxml = await (await JSZip.loadAsync(await noBreakOut[0].blob.arrayBuffer())).file('word/document.xml').async('string');
  check('pageBreaks off → no page break in docx', !/pageBreakBefore/i.test(nbxml));

  const xlsxOut = await d2x.pdfToXlsx(ctx([sample], { layout: 'single-sheet' }));
  check(
    'pdfToXlsx happy path → sample.xlsx with correct mime',
    xlsxOut.length === 1 && xlsxOut[0].name === 'conv.xlsx' && xlsxOut[0].blob.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    `${xlsxOut[0]?.name} ${xlsxOut[0]?.blob.type}`,
  );
  const xzip = await JSZip.loadAsync(await xlsxOut[0].blob.arrayBuffer());
  const sheet1 = await xzip.file('xl/worksheets/sheet1.xml').async('string');
  check('xlsx sheet carries the sample text', sheet1.includes('conv page 1') && sheet1.includes('conv page 2'), sheet1.slice(0, 200));
  const xpp = await d2x.pdfToXlsx(ctx([sample], { layout: 'sheet-per-page' }));
  const xzip2 = await JSZip.loadAsync(await xpp[0].blob.arrayBuffer());
  const workbook2 = await xzip2.file('xl/workbook.xml').async('string');
  check('sheet-per-page emits two named sheets', workbook2.includes('name="Page 1"') && workbook2.includes('name="Page 2"'), workbook2.slice(-200));
}

// 32. voice command grammar (pure)
const voice = await import('../src/lib/voice/commands.ts');
{
  const cases = [
    ['go to page 3', 'go-to-page', 3],
    ['jump to page twelve', 'go-to-page', 12],
    ['Please go to page 7.', 'go-to-page', 7], // normalization: filler + punctuation
    ['next page', 'next-page'],
    ['go to next page', 'next-page'],
    ['previous page', 'prev-page'],
    ['go back a page', 'prev-page'],
    ['zoom in', 'zoom-in'],
    ['zoom out', 'zoom-out'],
    ['reset zoom', 'zoom-reset'],
    ['zoom to normal', 'zoom-reset'],
    ['undo that', 'undo'],
    ['redo it', 'redo'],
    ['again', 'redo'],
    ['add text', 'add-text'],
    ['add text hello world', 'add-text-saying'],
    ['add text saying Invoice total', 'add-text-saying'],
    ['search for invoice', 'search-for'],
    ['search the document for total due', 'search-for'],
    ['close search', 'close-search'],
    ['delete this', 'delete-selected'],
    ['remove the selection', 'delete-selected'],
    ['download', 'download'],
    ['save', 'download'],
    ['help', 'help'],
    ['what can you do', 'help'],
    ['show commands', 'help'],
  ];
  const bad = cases.filter(([phrase, id]) => {
    const m = voice.parseVoiceCommand(phrase);
    return !m || m.id !== id;
  });
  check(`parseVoiceCommand matches all ${cases.length} canonical phrases`, bad.length === 0, JSON.stringify(bad));
}
{
  const m = voice.parseVoiceCommand('add text hello world');
  check('add-text-saying priority over add-text + args', m.id === 'add-text-saying' && m.args.text === 'hello world', JSON.stringify(m));
  const n = voice.parseVoiceCommand('jump to page twelve');
  check('number words resolve in go-to-page', n.id === 'go-to-page' && n.args.page === 12, JSON.stringify(n));
  const q = voice.parseVoiceCommand('search for  Total Due !');
  check('search query normalized (lowercased, punctuation stripped)', q.args.query === 'total due', q.args.query);
  check('unknown phrase → null', voice.parseVoiceCommand('make me a sandwich') === null);
  check('go to page banana → null', voice.parseVoiceCommand('go to page banana') === null);
  check('empty transcript → null', voice.parseVoiceCommand('   ') === null);
}
{
  const ok = voice.resolveFeedback('zoom in', { id: 'zoom-in', args: {}, transcript: 'zoom in' }, 'Zoomed to 125%');
  const noAction = voice.resolveFeedback('zoom in', { id: 'zoom-in', args: {}, transcript: 'zoom in' }, null);
  const unknown = voice.resolveFeedback('gibberish stuff', null, null);
  check(
    'resolveFeedback messages per outcome',
    ok === '→ Zoomed to 125%' && /couldn't do that/.test(noAction) && /not a command I know/.test(unknown),
    `${ok} | ${noAction} | ${unknown}`,
  );
}

// 30. registry integrity — every tool resolves, cross-links and icons exist
{
  const { TOOLS, getTool } = await import('../src/lib/tools.ts');
  const { ICONS } = await import('../src/components/layout/ToolIcon.tsx');
  const slugs = TOOLS.map((t) => t.slug);
  const uniq = new Set(slugs);
  const brokenRelated = TOOLS.flatMap((t) => t.related.filter((r) => !getTool(r)).map((r) => `${t.slug}→${r}`));
  const badIcons = TOOLS.filter((t) => !ICONS[t.icon]).map((t) => t.slug);
  const badFaqs = TOOLS.filter((t) => t.faqs.length < 4 || t.faqs.length > 6 || t.howTo.length !== 3).map((t) => t.slug);
  check(
    `registry integrity (${TOOLS.length} tools, unique slugs, related+icons+faq/howTo shapes)`,
    slugs.length === 17 && uniq.size === slugs.length && brokenRelated.length === 0 && badIcons.length === 0 && badFaqs.length === 0,
    JSON.stringify({ brokenRelated, badIcons, badFaqs }),
  );
  const word = getTool('pdf-to-word');
  const excel = getTool('pdf-to-excel');
  check(
    'new convert tools registered with expected shapes',
    word?.category === 'convert' && excel?.category === 'convert' && word?.extensions[0] === '.pdf' && excel?.extensions[0] === '.pdf',
    `${word?.slug}, ${excel?.slug}`,
  );
  const ttsTool = getTool('pdf-to-speech');
  check('pdf-to-speech accepts .txt', ttsTool?.extensions.includes('.txt') && ttsTool?.accept.includes('.txt'), ttsTool?.accept);
}

// 31. OG images exist on disk for every tool slug
{
  const { TOOLS } = await import('../src/lib/tools.ts');
  const { existsSync } = await import('node:fs');
  const missing = TOOLS.filter((t) => !existsSync(`public/og/${t.slug}.png`)).map((t) => t.slug);
  check('OG image on disk for every tool', missing.length === 0, JSON.stringify(missing));
}

// 33. pdf-to-speech reads .txt uploads directly (no pdf-lib path)
{
  const t = await import('../src/lib/tools/pdfToSpeech.ts');
  const txtFile = new File([new TextEncoder().encode('Hello spoken words.\nSecond line.')], 'notes.txt', { type: 'text/plain' });
  const { pageTexts, scannedPages } = await t.readSpeechSource(txtFile, noop, signal);
  check(
    'readSpeechSource decodes .txt content',
    pageTexts.length === 1 && pageTexts[0].includes('Hello spoken words.') && scannedPages === 0,
    JSON.stringify(pageTexts),
  );
  const emptyTxt = new File([new TextEncoder().encode('   ')], 'empty.txt', { type: 'text/plain' });
  const emptyErr = await t.readSpeechSource(emptyTxt, noop, signal).catch((e) => e);
  check('readSpeechSource rejects empty .txt', emptyErr instanceof Error && /empty/.test(emptyErr.message), emptyErr.message);
}

console.log(out.join('\n'));
console.log(`\n${out.filter((l) => l.startsWith('PASS')).length}/${out.length} passed`);
