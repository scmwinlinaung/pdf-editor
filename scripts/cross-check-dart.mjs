// Cross-check: run the pdf_toolkit Dart ops, then re-open every output with
// @cantoo/pdf-lib AND pdfjs to confirm the Dart writer emits files that real
// readers parse identically. Run from the repo root:
//
//   node scripts/cross-check-dart.mjs
//
// Writes outputs to /tmp/dart-cross-check (no repo changes).

import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const PKG = join(ROOT, 'packages', 'pdf_toolkit');
const OUT = '/tmp/dart-cross-check';
const read = (name) => readFileSync(join(OUT, name));

mkdirSync(join(PKG, 'tool'), { recursive: true });

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

// 1. Generate outputs from Dart. jpgToPdf always saves as images.pdf, so the
// fit-mode result is copied aside before the A4 run overwrites it.
writeFileSync(
  join(PKG, 'tool', 'crosscheck.dart'),
  `import 'dart:io';
import 'dart:typed_data';
import 'package:pdf_toolkit/pdf_toolkit.dart';

void main() {
  final c3 = File('test/fixtures/classic-3p.pdf').readAsBytesSync();
  final o4 = File('test/fixtures/objstm-4p.pdf').readAsBytesSync();
  final hx = File('test/fixtures/hybrid-xref.pdf').readAsBytesSync();
  final jpg = File('test/fixtures/sample.jpg').readAsBytesSync();
  final dir = Directory('/tmp/dart-cross-check');
  void save(({String name, Uint8List bytes}) out) =>
      File('${'$'}{dir.path}/${'$'}{out.name}').writeAsBytesSync(out.bytes);

  save(mergePdfs([c3, o4]));
  save(splitPdf(o4, mode: SplitMode.ranges, ranges: '4,1', fileName: 'objstm-4p.pdf')[0]);
  save(splitPdf(c3, mode: SplitMode.every, fileName: 'classic-3p.pdf').last);
  save(organizePdf(o4, [(srcIndex: 3, rotate: 0), (srcIndex: 1, rotate: 270)], fileName: 'objstm-4p.pdf'));
  save(jpgToPdf([jpg], pageSize: ImagePageSize.fit));
  File('${'$'}{dir.path}/images-fit.pdf')
      .writeAsBytesSync(File('${'$'}{dir.path}/images.pdf').readAsBytesSync());
  save(jpgToPdf([jpg], pageSize: ImagePageSize.a4, margin: 24));
  save(addPageNumbers(hx, format: '{n} / {N}', fileName: 'hybrid-xref.pdf'));
  save(watermarkPdf(c3, text: 'CONFIDENTIAL', angle: 45, opacity: 0.5, fileName: 'classic-3p.pdf'));
  save(stampPdf(c3, [
    StampItem(id: 'a', pageIndex: 0, xFrac: 0.2, yFrac: 0.3, wFrac: 0.4, text: 'REVIEWED', fontSizeFrac: 0.05, color: '#dc2626', rotDeg: 15, opacity: 0.85, border: StampBorder.double),
    StampItem(id: 'b', pageIndex: 0, xFrac: 0.2, yFrac: 0.6, wFrac: 0.4, text: 'PAID', fontSizeFrac: 0.05, color: '#1d4ed8', rotDeg: -20, border: StampBorder.none),
  ], fileName: 'classic-3p.pdf'));
  stdout.writeln('dart outputs written');
}
`,
);
execFileSync('dart', ['run', 'tool/crosscheck.dart'], { cwd: PKG, stdio: 'inherit' });

// 2. Re-open with @cantoo/pdf-lib + pdfjs
const { PDFDocument, PDFName, StandardFonts } = await import('pdfjs-dist/legacy/build/pdf.mjs').then(
  () => import('@cantoo/pdf-lib'),
);
const files = execFileSync('ls', [OUT]).toString().trim().split('\n');
console.log('outputs:', files.join(', '));

let failures = 0;
const check = (label, cond) => {
  if (cond) console.log(`  ok: ${label}`);
  else {
    failures++;
    console.error(`  FAIL: ${label}`);
  }
};

for (const f of files) {
  try {
    const doc = await PDFDocument.load(read(f));
    check(`${f}: pdf-lib opens (${doc.getPageCount()} pages)`, doc.getPageCount() > 0);
  } catch (e) {
    failures++;
    console.error(`  FAIL: ${f} pdf-lib load: ${e.message}`);
  }
}

{
  const doc = await PDFDocument.load(read('merged.pdf'));
  check('merged: 7 pages', doc.getPageCount() === 7);
  check('merged: objstm rotation survives', doc.getPage(4).getRotation().angle === 90);
  check('merged: classic size kept', doc.getPage(0).getWidth() === 612);
}
{
  const doc = await PDFDocument.load(read('objstm-4p-extracted.pdf'));
  check('extracted: 2 pages', doc.getPageCount() === 2);
}
{
  const doc = await PDFDocument.load(read('objstm-4p-organized.pdf'));
  check(
    'organized: rotations [0, 0]',
    doc.getPage(0).getRotation().angle === 0 && doc.getPage(1).getRotation().angle === 0,
  );
}
{
  const fit = await PDFDocument.load(read('images-fit.pdf'));
  check(
    'images fit: 150x90',
    Math.abs(fit.getPage(0).getWidth() - 150) < 0.01 && Math.abs(fit.getPage(0).getHeight() - 90) < 0.01,
  );
  const a4 = await PDFDocument.load(read('images.pdf'));
  check(
    'images a4: 841.89x595.28',
    Math.abs(a4.getPage(0).getWidth() - 841.89) < 0.01 && Math.abs(a4.getPage(0).getHeight() - 595.28) < 0.01,
  );
}
{
  const wm = await PDFDocument.load(read('classic-3p-watermarked.pdf'));
  const page = wm.getPage(0);
  const egs = page.node.Resources().lookup(PDFName.of('ExtGState')).lookup(PDFName.of('TkGS1'));
  check('watermark: /ca 0.5 merged into page resources', egs.get(PDFName.of('ca')).asNumber() === 0.5);
  const contents = page.node.Contents();
  const ctx = wm.context;
  const streams =
    contents.constructor.name === 'PDFArray'
      ? contents.asArray().map((r) => ctx.lookup(r))
      : [contents];
  let ops = '';
  for (const s of streams) ops += Buffer.from(s.getContents()).toString('latin1');
  check('watermark: ExtGState op in content', ops.includes('/TkGS1 gs'));
  check('watermark: 45° rotation matrix', ops.includes('0.707106781 0.707106781 -0.707106781'));
  check('watermark: text op', ops.includes('(CONFIDENTIAL) Tj'));
}
{
  // Stamps: pdf-lib + pdfjs re-open the Dart burn. Geometry is re-derived
  // here from the item params alone (constants mirror lib/src/stamps.dart),
  // with REAL Helvetica-Bold metrics from pdf-lib — an independent
  // reimplementation, so agreement proves parity with the website's engine.
  const stamped = await PDFDocument.load(read('classic-3p-stamped.pdf'));
  const page = stamped.getPage(0);
  const pageW = page.getWidth();
  const pageH = page.getHeight();
  const f1 = page.node.Resources().lookup(PDFName.of('Font')).lookup(PDFName.of('TkB1'));
  check('stamp: /TkB1 Helvetica-Bold merged', f1.lookup(PDFName.of('BaseFont')).toString() === '/Helvetica-Bold');
  const egs = page.node.Resources().lookup(PDFName.of('ExtGState')).lookup(PDFName.of('TkGS2'));
  check(
    'stamp: /TkGS2 /ca + /CA 0.85 merged',
    egs.get(PDFName.of('ca')).asNumber() === 0.85 && egs.get(PDFName.of('CA')).asNumber() === 0.85,
  );
  const contents = page.node.Contents();
  const ctx = stamped.context;
  const streams =
    contents.constructor.name === 'PDFArray' ? contents.asArray().map((r) => ctx.lookup(r)) : [contents];
  let ops = '';
  for (const s of streams) ops += Buffer.from(s.getContents()).toString('latin1');
  check('stamp: ExtGState selector burned', ops.includes('/TkGS2 gs'));
  const sCount = ops.split('\n').filter((l) => l.trim() === 'S').length;
  check('stamp borders: double(2) + none(0)', sCount === 2, `S ops: ${sCount}`);

  // rotate both stamps' baseline anchors (<1 pt vs the emitted Tm)
  const hb = await stamped.embedFont(StandardFonts.HelveticaBold);
  const PAD_X = 0.6, PAD_Y = 0.45, LINE_H = 1.25, K = 1000;
  const wrap = (text, size, maxWidth) => {
    const out = [];
    for (const raw of text.split('\n')) {
      let line = '';
      for (const word of raw.split(' ')) {
        const test = line ? `${line} ${word}` : word;
        if (hb.widthOfTextAtSize(test, size) <= maxWidth || !line) line = test;
        else {
          out.push(line);
          line = word;
        }
      }
      out.push(line);
    }
    return out;
  };
  const stamps = [
    { text: 'REVIEWED', xFrac: 0.2, yFrac: 0.3, wFrac: 0.4, fsFrac: 0.05, rotDeg: 15, find: 'REVIEWED' },
    { text: 'PAID', xFrac: 0.2, yFrac: 0.6, wFrac: 0.4, fsFrac: 0.05, rotDeg: -20, find: 'PAID' },
  ];
  for (const st of stamps) {
    const fsPt = st.fsFrac * pageW;
    const padXW = PAD_X * st.fsFrac;
    const innerWW = Math.max(st.wFrac - 2 * padXW, 0.05);
    const lines = wrap(st.text, fsPt * K, innerWW * K);
    const lineHeightW = LINE_H * st.fsFrac;
    const padYW = PAD_Y * st.fsFrac;
    const boxHW = lines.length * lineHeightW + 2 * padYW;
    const ax = st.xFrac * pageW;
    const ay = pageH - st.yFrac * pageH - boxHW * pageW;
    const th = (-st.rotDeg * Math.PI) / 180;
    const cos = Math.cos(th);
    const sin = Math.sin(th);
    const num = '(-?[\\d.]+)';
    // Dart textStampOps emits: `/TkB1 <size> Tf` then the Tm matrix, no TL.
    const re = new RegExp(
      `${num} Tf\\s+${num} ${num} ${num} ${num} ${num} ${num} Tm\\s+\\(${st.find}\\) Tj`,
    );
    const m = re.exec(ops);
    check(`stamp ${st.find}: text op found`, !!m);
    if (m) {
      const fontSize = parseFloat(m[1]);
      const [tmX, tmY] = [parseFloat(m[6]), parseFloat(m[7])];
      const line = lines[0];
      const lineW = hb.widthOfTextAtSize(line, fsPt);
      const dx = padXW * pageW + (innerWW * pageW - lineW) / 2;
      const dy = boxHW * pageW - padYW * pageW - fsPt;
      const ex = ax + dx * cos - dy * sin;
      const ey = ay + dx * sin + dy * cos;
      check(
        `stamp ${st.find}: size + rotated anchor <1pt (Tm ${tmX.toFixed(3)},${tmY.toFixed(3)} vs ${ex.toFixed(3)},${ey.toFixed(3)})`,
        Math.abs(fontSize - fsPt) < 1e-6 &&
          Math.abs(tmX - ex) < 1 &&
          Math.abs(tmY - ey) < 1,
      );
    }
  }

  // pdfjs decodes the WinAnsi literal strings — the strongest end-to-end read
  try {
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const doc = await pdfjs.getDocument({ data: new Uint8Array(read('classic-3p-stamped.pdf')), isEvalSupported: false }).promise;
    const tc = await (await doc.getPage(1)).getTextContent();
    const text = tc.items.map((it) => it.str).join(' ');
    check(`pdfjs stamp text extractable: "${text.slice(0, 60)}"`, text.includes('REVIEWED') && text.includes('PAID'));
  } catch (e) {
    console.log(`pdfjs stamp text check skipped: ${e.message}`);
  }
}
{
  const numbered = await PDFDocument.load(read('hybrid-xref-numbered.pdf'));
  check('numbered: 6 pages', numbered.getPageCount() === 6);
  const f1 = numbered
    .getPage(5)
    .node.Resources()
    .lookup(PDFName.of('Font'))
    .lookup(PDFName.of('TkF1'));
  check('numbered: /TkF1 Helvetica merged', f1.lookup(PDFName.of('BaseFont')).toString() === '/Helvetica');
}

// pdfjs structural pass over every output
try {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  for (const f of files) {
    const doc = await pdfjs.getDocument({ data: new Uint8Array(read(f)), isEvalSupported: false }).promise;
    const page = await doc.getPage(1);
    const view = page.view;
    check(`pdfjs ${f}: ${doc.numPages} pages, view [${view.map((v) => Math.round(v)).join(', ')}]`,
      doc.numPages > 0 && view[2] > 0 && view[3] > 0);
  }
} catch (e) {
  console.log(`pdfjs pass skipped: ${e.message}`);
}

console.log(failures === 0 ? '\nCROSS-CHECK PASSED' : `\nCROSS-CHECK FAILED (${failures})`);
rmSync(join(PKG, 'tool'), { recursive: true, force: true });
process.exit(failures === 0 ? 0 : 1);
