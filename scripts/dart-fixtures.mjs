// Generates committed binary fixtures for the Dart pdf_toolkit test suite
// (packages/pdf_toolkit/test/fixtures/). Uses the same @cantoo/pdf-lib the
// website's engines use, so the fixtures exercise exactly the real-world
// structures the Dart parser must handle (classic xref, object streams +
// xref streams, AES-256 encryption, embedded JPEGs).
//
//   node scripts/dart-fixtures.mjs
//
// Re-run whenever you need to regenerate fixtures; keep expected.json in
// sync with any fixture changes (Dart tests assert against both).

import { PDFDocument, StandardFonts, degrees, rgb } from '@cantoo/pdf-lib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'packages', 'pdf_toolkit', 'test', 'fixtures');
mkdirSync(OUT, { recursive: true });

async function textPage(doc, font, label, size = [612, 792]) {
  const page = doc.addPage(size);
  page.drawText(`${label} — fixture page for pdf_toolkit`, { x: 72, y: 700, size: 14, font, color: rgb(0.1, 0.1, 0.1) });
  page.drawText(`Lorem ipsum dolor sit amet ${label}`, { x: 72, y: 660, size: 11, font, color: rgb(0.2, 0.2, 0.2) });
  return page;
}

async function main() {
  // 1. classic-3p.pdf — classic xref table, no object streams (useObjectStreams: false)
  {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    for (const label of ['Alpha', 'Beta', 'Gamma']) await textPage(doc, font, label);
    writeFileSync(join(OUT, 'classic-3p.pdf'), await doc.save({ useObjectStreams: false }));
  }

  // 2. objstm-4p.pdf — default save: xref stream + object streams (PDF 1.5+ norm), one rotated page
  {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const pages = [];
    for (const label of ['One', 'Two', 'Three', 'Four']) pages.push(await textPage(doc, font, label));
    pages[1].setRotation(degrees(90));
    writeFileSync(join(OUT, 'objstm-4p.pdf'), await doc.save());
  }

  // 3. image-2p.pdf — text page + a page embedding a JPEG (DCTDecode XObject)
  {
    const { default: sharp } = await import('sharp');
    const jpg = await sharp({
      create: { width: 200, height: 120, channels: 3, background: { r: 200, g: 60, b: 30 } },
    })
      .jpeg({ quality: 80 })
      .toBuffer();
    writeFileSync(join(OUT, 'sample.jpg'), jpg);
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    await textPage(doc, font, 'TextFirst');
    const img = await doc.embedJpg(jpg);
    const page = doc.addPage([400, 300]);
    page.drawImage(img, { x: 40, y: 40, width: 200, height: 120 });
    writeFileSync(join(OUT, 'image-2p.pdf'), await doc.save({ useObjectStreams: false }));
  }

  // 4. encrypted.pdf — AES-256 exactly as engines/protect.ts encrypts
  {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    await textPage(doc, font, 'Secret');
    doc.encrypt({
      userPassword: 'hunter2',
      ownerPassword: 'hunter2',
      permissions: { printing: 'highResolution', copying: true, modifying: false, annotating: true },
    });
    writeFileSync(join(OUT, 'encrypted.pdf'), await doc.save());
  }

  // 5. hybrid-xref.pdf — object streams + plain objects mixed, 6 pages (real-world modern PDF shape)
  {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const font2 = await doc.embedFont(StandardFonts.TimesRoman);
    for (let i = 0; i < 6; i++) {
      const page = doc.addPage([595, 842]); // A4
      page.drawText(`Hybrid page ${i + 1}`, { x: 60, y: 780, size: 13, font: i % 2 ? font2 : font });
    }
    writeFileSync(join(OUT, 'hybrid-xref.pdf'), await doc.save());
  }

  // 6. expected.json — golden facts the Dart tests assert against
  const expected = {
    'classic-3p.pdf': { pages: 3, sizes: [[612, 792], [612, 792], [612, 792]], rotations: [0, 0, 0] },
    'objstm-4p.pdf': { pages: 4, sizes: [[612, 792], [612, 792], [612, 792], [612, 792]], rotations: [0, 90, 0, 0] },
    'image-2p.pdf': { pages: 2, sizes: [[612, 792], [400, 300]], rotations: [0, 0], images: [0, 1] },
    'hybrid-xref.pdf': { pages: 6, sizes: [[595, 842]], rotations: [0, 0, 0, 0, 0, 0] },
    'encrypted.pdf': { pages: 1 },
  };
  writeFileSync(join(OUT, 'expected.json'), JSON.stringify(expected, null, 2));
  console.log(`fixtures written to ${OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
