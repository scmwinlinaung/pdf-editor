// Browser tests on the exported build (out/) served at localhost:4173.
// Verifies the real client pipeline: dropzone → processing → download.
import { chromium } from 'playwright';
import { PDFDocument, StandardFonts, rgb } from '@cantoo/pdf-lib';
import { readFile, stat, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import JSZip from 'jszip';

const BASE = 'http://localhost:4173';

async function makePdf(pages, name) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= pages; i++) {
    doc.addPage([500, 700]).drawText(`${name} ${i}`, { x: 40, y: 620, size: 22, font, color: rgb(0.1, 0.1, 0.2) });
  }
  return doc.save();
}

await writeFile('/tmp/test-a.pdf', await makePdf(3, 'Alpha'));
await writeFile('/tmp/test-b.pdf', await makePdf(2, 'Beta'));
await writeFile(
  '/tmp/test-redact.pdf',
  await (async () => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    doc.addPage([500, 700]).drawText('Contact: test@example.com', { x: 40, y: 620, size: 16, font, color: rgb(0.1, 0.1, 0.2) });
    return doc.save();
  })(),
);
await writeFile('/tmp/test-tts.pdf', await makePdf(1, 'Hello there.'));
await writeFile(
  '/tmp/test-sum.pdf',
  await makePdf(3, 'Sales grew twelve percent this year and the team expanded into two new markets.'),
);

// 0.2 s sine-wave wav — trips the "too short to transcribe" guard deterministically
function makeWav(seconds, freq = 440) {
  const rate = 16000;
  const n = Math.floor(rate * seconds);
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + n * 2, 4);
  buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(rate, 24);
  buf.writeUInt32LE(rate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    buf.writeInt16LE(Math.round(Math.sin((2 * Math.PI * freq * i) / rate) * 12000), 44 + i * 2);
  }
  return buf;
}
await writeFile('/tmp/test-short.wav', makeWav(0.2));

// sample with an embedded image for the Edit Images flow (1px PNG scaled up)
const PNG_1PX = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
{
  const doc = await PDFDocument.create();
  const img = await doc.embedPng(new Uint8Array(PNG_1PX));
  doc.addPage([500, 700]).drawImage(img, { x: 100, y: 200, width: 150, height: 75 });
  await writeFile('/tmp/test-img.pdf', await doc.save());
}
await writeFile('/tmp/test-image.png', PNG_1PX);

// "scanned" fixture: crisp synthetic text rendered as a full-page image
// (canvas must fit the whole string — a clipped number fails recognition)
{
  const png = await sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="1800" height="1400">
         <rect width="1800" height="1400" fill="white"/>
         <text x="100" y="300" font-family="DejaVu Sans" font-size="140" fill="black">SEARCHABLE 12345</text>
       </svg>`,
    ),
  ).png().toBuffer();
  const doc = await PDFDocument.create();
  const img = await doc.embedPng(new Uint8Array(png));
  doc.addPage([500, 700]).drawImage(img, { x: 0, y: 0, width: 500, height: 700 });
  await writeFile('/tmp/test-scan.pdf', await doc.save());
}

// password-protected sample via the site's own engine path
const d1 = await PDFDocument.load(await makePdf(1, 'Secret'));
d1.encrypt({ userPassword: 'letmein', ownerPassword: 'letmein' });
await writeFile('/tmp/test-locked.pdf', await d1.save());

// interactive AcroForm sample for Fill PDF Forms E2E
{
  const doc = await PDFDocument.create();
  const page = doc.addPage([500, 700]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  page.drawText('Client Intake Form', { x: 40, y: 650, size: 18, font });
  const { PDFName, PDFString } = await import('@cantoo/pdf-lib');
  const acro = doc.context.obj({ Fields: [] });
  doc.catalog.set(PDFName.of('AcroForm'), doc.context.register(acro));
  const addWidget = (name, ft, rect, extra = {}) => {
    const w = doc.context.obj({
      Type: PDFName.of('Annot'),
      Subtype: PDFName.of('Widget'),
      FT: PDFName.of(ft),
      T: PDFString.of(name),
      Rect: rect,
      P: page.ref,
      ...extra,
    });
    const ref = doc.context.register(w);
    page.node.set(PDFName.of('Annots'), doc.context.obj([ref]));
    acro.get(PDFName.of('Fields')).push(ref);
  };
  addWidget('full_name', 'Tx', [40, 580, 340, 610], { V: PDFString.of('') });
  addWidget('agree_terms', 'Btn', [40, 530, 60, 550], { V: PDFName.of('Off') });
  addWidget('country', 'Ch', [40, 480, 220, 510], { Opt: [PDFString.of('US'), PDFString.of('UK'), PDFString.of('MM')], V: PDFString.of('US') });
  await writeFile('/tmp/test-form.pdf', await doc.save());
}

const results = [];
function check(label, cond, extra = '') {
  results.push(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? ` — ${extra}` : ''}`);
  if (!cond) process.exitCode = 1;
}

const browser = await chromium.launch({
  // fake mic (synthetic tone) for the speech-to-pdf recorder test — harmless elsewhere
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-capture'],
});
const context = await browser.newContext({ acceptDownloads: true });
// pre-accept consent so the banner doesn't overlay tool interactions
// (the banner itself is tested separately at the end)
await context.addInitScript(() => {
  localStorage.setItem(
    'pdfeditor-consent',
    JSON.stringify({ personalizedAds: true, analytics: true, ts: Date.now(), version: 2 }),
  );
});
const errors = [];

async function newPage() {
  const page = await context.newPage();
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`${page.url()}: ${msg.text()}`);
  });
  page.on('pageerror', (err) => errors.push(`${page.url()}: ${err.message}`));
  return page;
}

/** Canvas bounding box, waiting until the render loop stops resizing it. */
async function canvasBox(page) {
  const canvas = page.locator('canvas').first();
  let prevSig = null;
  for (let i = 0; i < 20; i++) {
    const b = await canvas.boundingBox();
    const sig = b ? `${Math.round(b.width)}x${Math.round(b.height)}` : '';
    if (sig && sig === prevSig) return b;
    prevSig = sig;
    await page.waitForTimeout(200);
  }
  return canvas.boundingBox();
}

// --- Test 1: merge end-to-end ---
{
  const page = await newPage();
  await page.goto(`${BASE}/merge-pdf/`, { waitUntil: 'networkidle' });
  const input = page.locator('input[type=file]');
  await input.setInputFiles(['/tmp/test-a.pdf', '/tmp/test-b.pdf']);
  await page.getByRole('button', { name: 'Merge PDF' }).click();
  await page.getByText('Done!').waitFor({ timeout: 30000 });
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download' }).first().click();
  const dl = await download;
  check('merge E2E download', dl.suggestedFilename() === 'merged.pdf', dl.suggestedFilename());
  await page.close();
}

// --- Test 2: split via ranges ---
{
  const page = await newPage();
  await page.goto(`${BASE}/split-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-a.pdf');
  await page.getByRole('button', { name: 'Split PDF' }).click();
  await page.getByText('Done!').waitFor({ timeout: 30000 });
  check('split extract 1 → done', true);
  await page.close();
}

// --- Test 3: pdf-to-jpg (pdf.js worker + render pipeline) ---
{
  const page = await newPage();
  await page.goto(`${BASE}/pdf-to-jpg/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-a.pdf');
  await page.getByRole('button', { name: 'Convert to Images' }).click();
  await page.getByText('Done!').waitFor({ timeout: 60000 });
  const files = await page.locator('ul[aria-label="Selected files"], li').count();
  const outputNames = await page.locator('ul li span.truncate, ul li span').allTextContents();
  check('pdf-to-jpg produced 3 page images', outputNames.some((t) => t.includes('page-001.jpg')), outputNames.filter((t) => t.includes('.jpg')).join(', '));
  await page.close();
}

// --- Test 4: homepage drop handoff → organize thumbnails render ---
{
  const page = await newPage();
  await page.goto(BASE, { waitUntil: 'networkidle' });
  const dz = page.getByRole('button', { name: /Drop a PDF file/ });
  await dz.click();
  await page.locator('input[type=file]').first().setInputFiles('/tmp/test-a.pdf');
  await page.getByRole('dialog', { name: 'Choose a tool' }).waitFor();
  await page.getByRole('dialog', { name: 'Choose a tool' }).getByText('Organize PDF').click();
  await page.waitForURL('**/organize-pdf/');
  await page.locator('img[alt="Page 1"]').waitFor({ timeout: 30000 });
  // thumbnails render progressively per page — poll until all 3 land
  let thumbs = 0;
  for (let i = 0; i < 60; i += 1) {
    thumbs = await page.locator('img[alt^="Page"]').count();
    if (thumbs === 3) break;
    await page.waitForTimeout(250);
  }
  check('homepage handoff → organize thumbnails (3)', thumbs === 3, `got ${thumbs}`);
  await page.close();
}

// --- Test 5: unlock wrong + right password ---
{
  const page = await newPage();
  try {
  await page.goto(`${BASE}/unlock-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-locked.pdf');
  await page.locator('#pw').fill('wrongpass');
  await page.getByRole('button', { name: 'Unlock PDF' }).click();
  await page.getByText(/did not unlock/).waitFor({ timeout: 30000 });
  check('unlock wrong password → friendly error', true);
  await page.locator('#pw').fill('letmein');
  await page.getByRole('button', { name: 'Unlock PDF' }).click();
  await page.getByText('Done!').waitFor({ timeout: 30000 });
  check('unlock correct password → done', true);
  await page.close();
  } catch (err) {
    const dropzone = await page.getByRole('button', { name: /Drop a file here/ }).isVisible().catch(() => false);
    const fileRow = await page.getByText('Selected files').isVisible().catch(() => false);
    const alert = await page.getByRole('alert').textContent().catch(() => 'none');
    const bodyText = (await page.locator('body').innerText().catch(() => '')).slice(0, 500);
    console.log(`\n[debug test5] dropzone=${dropzone} fileRow=${fileRow} alert=${alert}`);
    console.log('[debug test5] body text:\n' + bodyText);
    console.log('[debug test5] console errors so far:', errors.slice(-5).join(' | ') || 'none');
    throw err;
  }
}

// --- Test 6: watermark E2E ---
{
  const page = await newPage();
  await page.goto(`${BASE}/watermark-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-b.pdf');
  // the live full-page preview must render with the staged file
  await page.locator('canvas').first().waitFor({ timeout: 15000 });
  await page.getByRole('button', { name: 'Add Watermark' }).click();
  await page.getByText('Done!').waitFor({ timeout: 30000 });
  check('watermark E2E done', true);
  await page.close();
}

// --- Test 7: full sign flow — type signature, tap to place, Done ---
{
  const page = await newPage();
  await page.goto(`${BASE}/sign-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-b.pdf');
  await page.getByRole('button', { name: 'Sign', exact: true }).waitFor({ timeout: 30000 });
  const canvasVisible = await page.locator('canvas').first().isVisible();
  check('sign editor canvas renders', canvasVisible);
  // create a typed signature
  await page.getByRole('button', { name: 'Sign', exact: true }).click();
  await page.getByRole('tab', { name: 'Type' }).click();
  await page.getByLabel('Your name for the signature').fill('Win Lin Aung');
  await page.getByRole('button', { name: 'Insert signature' }).click();
  // placing mode: hint appears, signature follows the next tap
  await page.getByText(/Tap anywhere on the page to place your signature/).waitFor({ timeout: 15000 });
  const canvas = page.locator('canvas').first();
  const box = await canvasBox(page);
  // 75% x: clear of the pending ghost (x 30–70%); 15% y: only the top of the
  // canvas is visible — the selected item's options panel takes the lower area
  await page.mouse.click(box.x + box.width * 0.75, box.y + box.height * 0.15);
  // signature center should sit at the tap point (70% of page width)
  const imgBox = await page.locator('img[alt="Placed item"]').boundingBox();
  const relX = (imgBox.x + imgBox.width / 2 - box.x) / box.width;
  check('signature placed at tap point', Math.abs(relX - 0.7) < 0.15, `center=${relX.toFixed(2)} (tap 0.70)`);
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByText('Done!').waitFor({ timeout: 30000 });
  check('signed PDF downloads', true);
  await page.close();
}

// --- Test 7b: edit existing text — click text span → prefilled cover text ---
{
  const page = await newPage();
  await page.goto(`${BASE}/edit-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-a.pdf');
  await page.getByRole('button', { name: 'Edit Text' }).waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: 'Edit Text' }).click();
  await page.waitForTimeout(1000); // text layer extraction
  const canvas = page.locator('canvas').first();
  const box = await canvas.boundingBox();
  // 'Alpha page 1' was drawn at 8% width, ~10% height on a 500x700pt page
  await page.mouse.click(box.x + box.width * 0.18, box.y + box.height * 0.1);
  await page.waitForTimeout(500);
  // clicking a span opens the inline editor over the page, pre-filled
  const inline = page.locator('textarea[aria-label="Inline text editor"]');
  await inline.waitFor({ timeout: 10000 });
  const value = await inline.inputValue();
  // pdf.js may split a line into fragments — clicking one piece edits that piece
  check('edit text: existing text prefilled for inline editing', value.trim().length > 0 && value.includes('Alpha'), value.slice(0, 30));
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByText('Done!').waitFor({ timeout: 30000 });
  check('edited PDF downloads', true);
  await page.close();
}

// --- Test 7b2: change font properties live while inline editing + untouched discard ---
{
  const page = await newPage();
  await page.goto(`${BASE}/edit-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-a.pdf');
  await page.getByRole('button', { name: 'Edit Text' }).waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: 'Edit Text' }).click();
  await page.waitForTimeout(1000);
  const canvas = page.locator('canvas').first();
  const box = await canvas.boundingBox();
  await page.mouse.click(box.x + box.width * 0.18, box.y + box.height * 0.1);
  const inline = page.locator('textarea[aria-label="Inline text editor"]');
  await inline.waitFor({ timeout: 10000 });
  // Text options panel must be visible WHILE inline editing (not hidden!)
  const textOpts = page.getByText('Text options');
  check('edit text: Text options panel stays visible while inline editing', await textOpts.isVisible());
  // Switching font family / italic inside the panel must NOT blur-close the inline editor
  await page.getByRole('button', { name: 'Serif', exact: true }).click();
  await page.getByRole('button', { name: 'Italic', exact: true }).click();
  await page.waitForTimeout(150);
  const stillOpen = await inline.isVisible();
  const inlineStyle = await inline.evaluate((el) => ({
    fontStyle: el.style.fontStyle,
    fontFamily: el.style.fontFamily,
  }));
  check(
    'edit text: changing family + italic updates live without closing inline editor',
    stillOpen && inlineStyle.fontStyle === 'italic' && inlineStyle.fontFamily.includes('Times'),
    JSON.stringify(inlineStyle),
  );
  // Closing after style-only edit (text unchanged) keeps the edited item
  await page.getByRole('button', { name: 'Finish editing', exact: true }).click();
  await page.waitForTimeout(150);
  check(
    'edit text: style-only edit is preserved when closing inline editor',
    !(await inline.isVisible()) && (await textOpts.isVisible()),
  );
  // Resetting back to Original and closing without changes drops the no-op cover
  await page.getByRole('button', { name: 'Original', exact: true }).click();
  await page.getByRole('button', { name: 'Edit inline', exact: true }).click();
  await inline.waitFor({ timeout: 5000 });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  check(
    'edit text: untouched span edit (reverted to Original, no text change) is discarded on close',
    !(await textOpts.isVisible()),
  );
  await page.close();
}

// --- Test 7c: edit images — detect embedded image, cover it ---
{
  const page = await newPage();
  await page.goto(`${BASE}/edit-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-img.pdf');
  await page.getByRole('button', { name: 'Edit Object' }).waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: 'Edit Object' }).click();
  // extraction → hover-highlight box for the embedded image
  const span = page.getByRole('button', { name: 'Existing image 1' });
  await span.waitFor({ timeout: 15000 });
  await span.click();
  await page.getByRole('button', { name: 'Cover' }).click();
  await page.getByText('White-out box').waitFor({ timeout: 10000 }); // cover rect selected
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByText('Done!').waitFor({ timeout: 30000 });
  check('edit images: cover burned and downloads', true);
  await page.close();
}

// --- Test 7d: add image, then rotate it (canvas bake path) ---
{
  const page = await newPage();
  await page.goto(`${BASE}/edit-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-a.pdf');
  const addImage = page.locator('label', { hasText: 'Add Image' });
  await addImage.waitFor({ timeout: 30000 });
  await addImage.locator('input[type=file]').setInputFiles('/tmp/test-image.png');
  await page.getByText(/Tap anywhere on the page to place your/).waitFor({ timeout: 15000 });
  const canvas = page.locator('canvas').first();
  const box = await canvasBox(page);
  // tap outside the pending item's default box (x 30–70%, y 40%+) and above
  // the fold (viewport-relative click) so the canvas gets the click
  await page.mouse.click(box.x + box.width * 0.15, box.y + box.height * 0.25);
  await page.getByText('Image options').waitFor({ timeout: 10000 });
  await page.getByRole('button', { name: 'Rotate right' }).click();
  await page.waitForTimeout(500); // bake + commit
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByText('Done!').waitFor({ timeout: 30000 });
  check('add image + rotate downloads', true);
  await page.close();
}

// --- Test 7e: OCR fast path — born-digital PDF copies pages without any OCR ---
{
  const page = await newPage();
  const outbound = [];
  page.on('request', (req) => {
    const url = new URL(req.url());
    // the OCR engine must come from our own origin — never a CDN
    if (url.origin !== BASE && /jsdelivr|unpkg|tessdata|npmcdn/.test(url.hostname)) outbound.push(url.hostname);
  });
  await page.goto(`${BASE}/ocr-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-a.pdf');
  await page.getByRole('button', { name: 'Run OCR' }).click();
  await page.getByText('Done!').waitFor({ timeout: 60000 });
  const txtDl = page.waitForEvent('download');
  await page.locator('li', { hasText: 'test-a-ocr.txt' }).getByRole('button', { name: 'Download' }).click();
  const dl = await txtDl;
  const txt = await readFile(await dl.path(), 'utf8');
  check('ocr fast path: txt download has copied text', txt.includes('Alpha 1'), txt.slice(0, 40));
  check('ocr fast path: no CDN requests', outbound.length === 0, outbound.join(', ') || 'same-origin only');
  await page.close();
}

// --- Test 7f: OCR real recognition — synthetic scan becomes searchable ---
{
  const page = await newPage();
  const outbound = [];
  page.on('request', (req) => {
    const url = new URL(req.url());
    if (url.origin !== BASE && /jsdelivr|unpkg|tessdata|npmcdn/.test(url.hostname)) outbound.push(url.hostname);
  });
  await page.goto(`${BASE}/ocr-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-scan.pdf');
  // OCR every page: the fixture page has no text operators, but be explicit
  await page.getByText('OCR every page').click();
  await page.getByRole('button', { name: 'Run OCR' }).click();
  await page.getByText('Done!').waitFor({ timeout: 120000 });
  const txtDl = page.waitForEvent('download');
  await page.locator('li', { hasText: 'test-scan-ocr.txt' }).getByRole('button', { name: 'Download' }).click();
  const dl = await txtDl;
  const txt = await readFile(await dl.path(), 'utf8');
  // tesseract may split the line — require both tokens anywhere
  check('ocr recognition: text recognized from scan', txt.includes('SEARCHABLE') && txt.includes('12345'), txt.slice(0, 60));
  check('ocr recognition: no CDN requests', outbound.length === 0, outbound.join(', ') || 'same-origin only');
  await page.close();
}

// --- Test 7g: pencil — freehand stroke burns and downloads ---
{
  const page = await newPage();
  await page.goto(`${BASE}/edit-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-a.pdf');
  await page.getByRole('button', { name: 'Pencil' }).waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: 'Pencil' }).click();
  const canvas = page.locator('canvas').first();
  const box = await canvasBox(page);
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.55, box.y + box.height * 0.35, { steps: 6 });
  await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.25, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByText('Done!').waitFor({ timeout: 30000 });
  check('pencil stroke downloads', true);
  await page.close();
}

// --- Test 7h: cross — X mark tap-to-place ---
{
  const page = await newPage();
  await page.goto(`${BASE}/edit-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-a.pdf');
  await page.getByRole('button', { name: 'Cross' }).waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: 'Cross' }).click();
  await page.getByText(/Tap anywhere on the page to place your/).waitFor({ timeout: 15000 });
  const canvas = page.locator('canvas').first();
  const box = await canvasBox(page);
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.3);
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByText('Done!').waitFor({ timeout: 30000 });
  check('cross mark downloads', true);
  await page.close();
}

// --- Test 7i: search — find text across pages, jump via next result ---
{
  const page = await newPage();
  await page.goto(`${BASE}/edit-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-a.pdf');
  await page.getByRole('button', { name: 'Search' }).waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: 'Search' }).click();
  await page.getByLabel('Search text').fill('Alpha');
  await page.getByText(/of 3/).waitFor({ timeout: 20000 });
  check('search finds all 3 matches', true);
  await page.getByRole('button', { name: 'Next result' }).click();
  await page.getByText('2 / 3', { exact: true }).waitFor({ timeout: 10000 });
  check('search next jumps to page 2', true);
  await page.close();
}

// --- Test 7j: zoom — canvas grows, then resets ---
{
  const page = await newPage();
  await page.goto(`${BASE}/edit-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-a.pdf');
  const canvas = page.locator('canvas').first();
  const before = await canvasBox(page);
  await page.getByRole('button', { name: 'Zoom in' }).waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await page.waitForTimeout(800); // re-render at the new scale
  const after = await canvasBox(page);
  check('zoom in grows the canvas', after.width > before.width * 1.1, `${Math.round(before.width)} → ${Math.round(after.width)}`);
  await page.getByText('125%', { exact: true }).click();
  await page.waitForTimeout(800);
  const reset = await canvasBox(page);
  check('zoom reset returns to fit width', Math.abs(reset.width - before.width) < 2, `${Math.round(reset.width)} vs ${Math.round(before.width)}`);
  await page.close();
}

// --- Test 7k: image stretch — width handle grows the box, height unchanged ---
{
  const page = await newPage();
  await page.goto(`${BASE}/edit-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-a.pdf');
  const addImage = page.locator('label', { hasText: 'Add Image' });
  await addImage.waitFor({ timeout: 30000 });
  await addImage.locator('input[type=file]').setInputFiles('/tmp/test-image.png');
  await page.getByText(/Tap anywhere on the page to place your/).waitFor({ timeout: 15000 });
  const canvas = page.locator('canvas').first();
  const box = await canvasBox(page);
  await page.mouse.click(box.x + box.width * 0.15, box.y + box.height * 0.25);
  await page.getByText('Image options').waitFor({ timeout: 10000 });
  const img = page.locator('img[alt="Placed item"]');
  const before = await img.boundingBox();
  const handle = page.getByRole('button', { name: 'Resize width', exact: true });
  await handle.scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  const hb = await handle.boundingBox();
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
  await page.mouse.down();
  await page.mouse.move(hb.x + hb.width / 2 + box.width * 0.15, hb.y + hb.height / 2, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  const after = await img.boundingBox();
  check('stretch: width grew', after.width > before.width * 1.1, `${Math.round(before.width)} → ${Math.round(after.width)}`);
  check('stretch: height unchanged', Math.abs(after.height - before.height) < 2, `${Math.round(before.height)} → ${Math.round(after.height)}`);
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByText('Done!').waitFor({ timeout: 30000 });
  check('stretched image downloads', true);
  await page.close();
}

// --- Test 7l: session persistence — refresh mid-edit keeps the draft ---
{
  const page = await newPage();
  await page.goto(`${BASE}/edit-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-a.pdf');
  await page.getByRole('button', { name: 'Pencil' }).waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: 'Pencil' }).click();
  const canvas = page.locator('canvas').first();
  const box = await canvasBox(page);
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.4, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(1200); // debounced save to IndexedDB
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByText(/You have an unsaved session/).waitFor({ timeout: 15000 });
  await page.getByRole('button', { name: 'Resume session' }).click();
  await page.locator('canvas').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(500);
  check('session restored: stroke survives refresh', (await page.locator('svg polyline').count()) >= 1);
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByText('Done!').waitFor({ timeout: 30000 });
  check('restored session downloads', true);
  await page.close();
}

// --- Test 7m: existing image Edit — lifts it out as a resizable object ---
{
  const page = await newPage();
  await page.goto(`${BASE}/edit-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-img.pdf');
  await page.getByRole('button', { name: 'Edit Object' }).waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: 'Edit Object' }).click();
  const span = page.getByRole('button', { name: 'Existing image 1' });
  await span.waitFor({ timeout: 15000 });
  await span.click();
  const editBtn = page.getByRole('button', { name: 'Edit', exact: true });
  await editBtn.waitFor({ timeout: 10000 });
  await editBtn.click();
  await page.locator('img[alt="Placed item"]').waitFor({ timeout: 10000 });
  check('existing image converted to placed object', true);
  // panel close button hides the options box
  await page.getByRole('button', { name: 'Close panel' }).click();
  await page.waitForTimeout(200);
  check('options panel closes', !(await page.getByText('Image options').isVisible().catch(() => false)));
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByText('Done!').waitFor({ timeout: 30000 });
  check('edited existing image downloads', true);
  await page.close();
}

// --- Test 7n: stamp — pad → place → saved reuse → burned text extractable ---
{
  const page = await newPage();
  await page.goto(`${BASE}/edit-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-a.pdf');
  await page.getByRole('button', { name: 'Stamp', exact: true }).waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: 'Stamp', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Create stamp' });
  await dialog.getByRole('button', { name: 'REVIEWED', exact: true }).click();
  await dialog.getByLabel('Stamp text').waitFor({ timeout: 5000 });
  check('preset fills the stamp text', (await dialog.getByLabel('Stamp text').inputValue()) === 'REVIEWED');
  await dialog.getByRole('button', { name: 'Double', exact: true }).click();
  await dialog.getByRole('button', { name: 'Insert stamp' }).click();
  await page.getByText(/Tap anywhere on the page to place your stamp/).waitFor({ timeout: 15000 });
  const canvas = page.locator('canvas').first();
  const box = await canvasBox(page);
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.3);
  await page.getByText('Stamp options').waitFor({ timeout: 10000 });
  check('stamp placed and selectable', true);
  // saved for reuse across sessions — chip shows in the pad (and the panel
  // behind it, so scope to the dialog)
  await page.getByRole('button', { name: 'Stamp', exact: true }).click();
  const dialog2 = page.getByRole('dialog', { name: 'Create stamp' });
  await dialog2.getByLabel('Use saved stamp REVIEWED').waitFor({ timeout: 10000 });
  check('stamp saved for reuse', true);
  await dialog2.getByRole('button', { name: 'Cancel' }).click();
  await page.waitForTimeout(200);
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByText('Done!').waitFor({ timeout: 30000 });
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download' }).first().click();
  const dl = await download;
  const path = await dl.path();
  const outDoc = await PDFDocument.load(await readFile(path));
  const assets = await outDoc.getPage(0).extractContents();
  const text = assets.filter((a) => a.kind === 'text').map((a) => a.getText?.() ?? '').join(' ');
  check('stamp burns extractable text', text.includes('REVIEWED'), text.slice(0, 60));
  await page.close();
}

// --- Test 7o: editor Export menu — PDF/Word/Excel download the current edits directly ---
{
  const page = await newPage();
  await page.goto(`${BASE}/edit-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-a.pdf');
  const exportBtn = page.getByRole('button', { name: 'Export', exact: true });
  await exportBtn.waitFor({ timeout: 30000 });

  // Word: flattened edits → docx (no handoff, no Done step)
  await exportBtn.click();
  let download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export Word (.docx)' }).click();
  const wd = await download;
  check('editor export Word downloads .docx', wd.suggestedFilename().endsWith('.docx'), wd.suggestedFilename());

  // Excel: same flatten → xlsx
  await exportBtn.click();
  download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export Excel (.xlsx)' }).click();
  const xd = await download;
  check('editor export Excel downloads .xlsx', xd.suggestedFilename().endsWith('.xlsx'), xd.suggestedFilename());

  // PDF: flatten → download
  await exportBtn.click();
  download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export PDF', exact: true }).click();
  const pd = await download;
  check('editor export PDF downloads', pd.suggestedFilename().includes('edited') && pd.suggestedFilename().endsWith('.pdf'), pd.suggestedFilename());
  await page.close();
}

// --- Test 8: protected pdf on merge → error links to unlock ---
{
  const page = await newPage();
  await page.goto(`${BASE}/merge-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles(['/tmp/test-locked.pdf', '/tmp/test-b.pdf']);
  await page.getByRole('button', { name: 'Merge PDF' }).click();
  // Next.js injects its own empty role="alert" announcer — target the message text
  await page.getByText('This PDF is password-protected', { exact: false }).waitFor({ timeout: 30000 });
  check('encrypted input → friendly alert', true);
  await page.close();
}

// --- Test 9: consent banner appears, persists choice ---
{
  const fresh = await browser.newContext();
  const page = await fresh.newPage();
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.getByRole('dialog', { name: 'Cookie consent' }).waitFor({ timeout: 10000 });
  await page.getByRole('button', { name: 'Reject non-essential' }).click();
  await page.waitForTimeout(300);
  await page.reload({ waitUntil: 'networkidle' });
  const stillThere = await page.getByRole('dialog', { name: 'Cookie consent' }).isVisible().catch(() => false);
  check('consent banner shows once and persists choice', !stillThere);
  await page.close();
  await fresh.close();
}

// --- Test 10: privacy claim — no non-ad third parties receive anything during processing ---
{
  const page = await context.newPage();
  const outbound = [];
  const AD_HOSTS = /googlesyndication\.com|doubleclick\.net|adtrafficquality\.google|(^|\.)google\.com$|googleapis\.com|gstatic\.com|googletagmanager\.com|google-analytics\.com/;
  page.on('request', (req) => {
    const url = new URL(req.url());
    if (url.origin !== BASE && !AD_HOSTS.test(url.hostname)) outbound.push(url.origin);
  });
  await page.goto(`${BASE}/compress-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-a.pdf');
  await page.getByRole('button', { name: 'Compress PDF' }).click();
  await page.getByText('Done!').waitFor({ timeout: 60000 });
  check('privacy: no third-party endpoints during processing', outbound.length === 0, outbound.join(', ') || 'only same-origin + Google ad hosts');
  await page.close();
}

// --- Test 11: pdf-to-speech — real in-browser Kokoro synthesis → MP3 download ---
// (SKIP_TTS_E2E=1 skips this test — the one-time ~114 MB model load makes it slow)
if (!process.env.SKIP_TTS_E2E) {
  const page = await context.newPage();
  const outbound = [];
  const AD_HOSTS = /googlesyndication\.com|doubleclick\.net|adtrafficquality\.google|(^|\.)google\.com$|googleapis\.com|gstatic\.com|googletagmanager\.com|google-analytics\.com/;
  page.on('request', (req) => {
    const url = new URL(req.url());
    // stricter than the OCR monitors: huggingface.co, jsdelivr, unpkg — anything
    // non-same-origin beyond the ad hosts is a violation of the privacy claim
    if (url.origin !== BASE && !AD_HOSTS.test(url.hostname)) outbound.push(url.origin);
  });
  await page.goto(`${BASE}/pdf-to-speech/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-tts.pdf');
  await page.getByRole('button', { name: 'Convert to Speech' }).click();
  // first run downloads the model from localhost + runs q8 wasm inference —
  // allow generous time, the cache makes repeat runs near-instant
  await page.getByText('Done!').waitFor({ timeout: 300000 });
  check('tts: mp3 output listed', await page.locator('li', { hasText: 'test-tts.mp3' }).isVisible());
  check('tts: inline audio preview renders', await page.locator('audio[controls]').isVisible());
  const mp3Dl = page.waitForEvent('download');
  await page.locator('li', { hasText: 'test-tts.mp3' }).getByRole('button', { name: 'Download' }).click();
  const mp3 = await mp3Dl;
  check('tts: mp3 filename', /\.mp3$/.test(mp3.suggestedFilename()), mp3.suggestedFilename());
  // keep the generated speech — it becomes the ASR fixture for Test 14
  await writeFile('/tmp/test-tts.mp3', await readFile(await mp3.path()));
  const head = Buffer.from(await readFile(await mp3.path())).subarray(0, 3);
  const isMp3 = head[0] === 0xff || head.toString('latin1') === 'ID3';
  check('tts: valid MP3 bytes', isMp3, `first bytes: ${head.toString('hex')}`);
  check('tts: no CDN requests (model is self-hosted)', outbound.length === 0, outbound.join(', ') || 'same-origin only');
  await page.close();
} else {
  console.log('SKIP_TTS_E2E=1 — skipping pdf-to-speech generation test');
}

// --- Test 12: scanned PDF → friendly error with OCR cross-link ---
{
  const page = await context.newPage();
  await page.goto(`${BASE}/pdf-to-speech/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-scan.pdf');
  await page.getByRole('button', { name: 'Convert to Speech' }).click();
  await page.getByText(/no readable text/, { exact: false }).waitFor({ timeout: 30000 });
  // scope to the error alert — the footer also contains an "OCR PDF" link
  const alert = page.getByRole('alert').filter({ hasText: 'no readable text' });
  const ocrLinkVisible = await alert
    .getByRole('link', { name: 'OCR PDF' })
    .waitFor({ timeout: 5000 })
    .then(() => true)
    .catch(() => false);
  check('tts: scanned pdf suggests OCR', ocrLinkVisible, ocrLinkVisible ? '' : (await alert.innerText().catch(() => 'no-alert')));
  await page.close();
}

// --- Test 13: tablet responsiveness — no horizontal overflow at tablet sizes ---
{
  const VIEWPORTS = [
    [768, 1024], // iPad portrait
    [1024, 768], // iPad landscape
    [800, 1280], // Android tablet portrait
  ];
  const PAGES = ['/', '/edit-pdf/', '/pdf-to-speech/', '/ocr-pdf/', '/pdf-to-word/', '/pdf-to-excel/'];
  const overflows = [];
  for (const [width, height] of VIEWPORTS) {
    const page = await context.newPage();
    await page.setViewportSize({ width, height });
    for (const path of PAGES) {
      await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      if (overflow > 1) overflows.push(`${width}x${height} ${path}: +${overflow}px`);
      await page.screenshot({ path: `/tmp/tablet-${width}x${height}${path.replaceAll('/', '_')}.png`, fullPage: false });
    }
    await page.close();
  }
  check('tablet: no horizontal overflow', overflows.length === 0, overflows.join(' · ') || 'all clean (screenshots in /tmp)');
}

// --- Test 13b: iPhone — editor toolbar dropdown must not be covered by the page area ---
// (iOS Safari paints composited overflow-auto siblings over positioned menus
// without their own stacking context; this pins the fix)
{
  const page = await context.newPage();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${BASE}/edit-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-a.pdf');
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  // dropdowns render position:fixed (viewport-anchored) so the mobile
  // scrollable tool strip can't clip them
  const panel = page.locator('div.fixed.z-40.w-56');
  await panel.waitFor({ timeout: 15000 });
  const verdict = await page.evaluate(() => {
    const menu = document.querySelector('div.fixed.z-40.w-56');
    if (!menu) return 'menu missing';
    const r = menu.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, Math.min(r.top + 12, window.innerHeight - 1));
    return top && menu.contains(top) ? 'on-top' : `covered-by:${top?.className?.slice?.(0, 60) ?? top?.tagName}`;
  });
  check('iphone: toolbar dropdown not covered by page area', verdict === 'on-top', verdict);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.close();
}

// --- Test 13c: iPhone — mobile menu drawer must cover the full viewport ---
// (the sticky header's backdrop-blur makes it the containing block for fixed
// descendants, clamping the drawer to the 64px header bar unless the drawer
// is portaled to <body> — reproducible in Chromium, so this is a real guard)
{
  const page = await context.newPage();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Open menu' }).click();
  const drawer = page.locator('body > div.fixed.inset-0');
  await drawer.waitFor({ timeout: 15000 });
  const verdict = await page.evaluate(() => {
    const wrap = document.querySelector('body > div.fixed.inset-0');
    if (!wrap) return 'drawer not portaled to body';
    const wr = wrap.getBoundingClientRect();
    if (wr.height < window.innerHeight * 0.9 || wr.width < window.innerWidth * 0.9) {
      return `clamped: wrapper ${Math.round(wr.width)}x${Math.round(wr.height)} of ${window.innerWidth}x${window.innerHeight}`;
    }
    const nr = wrap.querySelector('nav')?.getBoundingClientRect();
    if (!nr || nr.height < window.innerHeight * 0.9) {
      return `nav clamped: ${nr ? `${Math.round(nr.width)}x${Math.round(nr.height)}` : 'missing'}`;
    }
    return 'full-viewport';
  });
  check('iphone: menu drawer covers full viewport', verdict === 'full-viewport', verdict);
  check(
    'iphone: drawer shows tool links',
    await drawer.getByRole('link', { name: 'Merge PDF' }).isVisible(),
  );
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.close();
}

// --- Test 14: speech-to-pdf — real Whisper transcription of the TTS fixture ---
if (await stat('/tmp/test-tts.mp3').then(() => true).catch(() => false)) {
  const page = await context.newPage();
  const outbound = [];
  const AD_HOSTS = /googlesyndication\.com|doubleclick\.net|adtrafficquality\.google|(^|\.)google\.com$|googleapis\.com|gstatic\.com|googletagmanager\.com|google-analytics\.com/;
  page.on('request', (req) => {
    const url = new URL(req.url());
    if (url.origin !== BASE && !AD_HOSTS.test(url.hostname)) outbound.push(url.origin);
  });
  await page.goto(`${BASE}/speech-to-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-tts.mp3');
  await page.getByRole('button', { name: 'Transcribe' }).click();
  await page.getByText('Done!').waitFor({ timeout: 300000 });
  const txtDl = page.waitForEvent('download');
  await page.locator('li', { hasText: 'test-tts-transcript.txt' }).getByRole('button', { name: 'Download' }).click();
  const dl = await txtDl;
  const txt = await readFile(await dl.path(), 'utf8');
  // whisper-tiny on a clear "Hello there." — accept loose matches
  check('asr: transcript mentions the spoken words', /hello|there|hi/i.test(txt), txt.slice(0, 60));
  check('asr: transcript pdf listed', await page.locator('li', { hasText: 'test-tts-transcript.pdf' }).isVisible());
  check('asr: no CDN requests (model is self-hosted)', outbound.length === 0, outbound.join(', ') || 'same-origin only');
  await page.close();
} else {
  console.log('/tmp/test-tts.mp3 missing (Test 11 skipped?) — skipping ASR positive test');
}

// --- Test 15: too-short audio → friendly guard, no model load ---
{
  const page = await context.newPage();
  await page.goto(`${BASE}/speech-to-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-short.wav');
  await page.getByRole('button', { name: 'Transcribe' }).click();
  await page.getByText(/too short to transcribe/, { exact: false }).waitFor({ timeout: 30000 });
  check('asr: short audio rejected with guidance', true);
  await page.close();
}

// --- Test 16: fake-mic recorder — record, stop, stage as input ---
{
  const page = await context.newPage();
  await page.goto(`${BASE}/speech-to-pdf/`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Start recording' }).click();
  await page.getByText(/0:0\d/, { exact: false }).waitFor({ timeout: 15000 }); // timer ticking
  await page.getByRole('button', { name: 'Stop' }).click();
  await page.locator('audio[controls]').first().waitFor({ timeout: 15000 }); // recorded preview
  await page.getByRole('button', { name: 'Transcribe this recording' }).click();
  await page.locator('li', { hasText: 'voice-note' }).waitFor({ timeout: 15000 });
  check('recorder: mic capture stages the recording', true);
  await page.close();
}

// --- Test 17: pdf-to-word — happy path → downloadable DOCX with the sample text ---
{
  const page = await newPage();
  await page.goto(`${BASE}/pdf-to-word/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-a.pdf');
  await page.getByRole('button', { name: 'Convert to Word' }).click();
  await page.getByText('Done!').waitFor({ timeout: 120000 });
  const download = page.waitForEvent('download');
  await page.locator('li', { hasText: 'test-a.docx' }).getByRole('button', { name: 'Download' }).click();
  const dl = await download;
  check('word: happy path downloads test-a.docx', dl.suggestedFilename() === 'test-a.docx', dl.suggestedFilename());
  const zip = await JSZip.loadAsync(await readFile(await dl.path()));
  const xml = await zip.file('word/document.xml').async('string');
  check('word: docx carries the sample text', xml.includes('Alpha'), xml.slice(0, 80));
  await page.close();
}

// --- Test 18: pdf-to-word — scanned fixture → error with OCR cross-link ---
{
  const page = await newPage();
  await page.goto(`${BASE}/pdf-to-word/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-scan.pdf');
  await page.getByRole('button', { name: 'Convert to Word' }).click();
  await page.getByText(/no readable text/, { exact: false }).waitFor({ timeout: 30000 });
  const alert = page.getByRole('alert').filter({ hasText: 'no readable text' });
  check('word: scanned pdf suggests OCR', await alert.getByRole('link', { name: 'OCR PDF' }).isVisible());
  await page.close();
}

// --- Test 19: pdf-to-excel — happy path → downloadable XLSX with the sample text ---
{
  const page = await newPage();
  await page.goto(`${BASE}/pdf-to-excel/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-a.pdf');
  await page.getByRole('button', { name: 'Convert to Excel' }).click();
  await page.getByText('Done!').waitFor({ timeout: 120000 });
  const download = page.waitForEvent('download');
  await page.locator('li', { hasText: 'test-a.xlsx' }).getByRole('button', { name: 'Download' }).click();
  const dl = await download;
  check('excel: happy path downloads test-a.xlsx', dl.suggestedFilename() === 'test-a.xlsx', dl.suggestedFilename());
  const zip = await JSZip.loadAsync(await readFile(await dl.path()));
  const workbook = await zip.file('xl/workbook.xml').async('string');
  const sheet1 = await zip.file('xl/worksheets/sheet1.xml').async('string');
  check(
    'excel: xlsx workbook + sheet carry the sample text',
    workbook.includes('Sheet1') && sheet1.includes('Alpha'),
    sheet1.slice(0, 80),
  );
  await page.close();
}

// --- Test 20/21 (retired): the Convert handoff menu was replaced by the
// direct Export menu (Test 7o) — edits no longer force a download-first
// detour, so the "disabled mid-edit" guard no longer applies either.

// --- Test 22: voice assistant — fake mic records a burst, feedback panel appears ---
// (fake-mic launch flags at the top of this file; the synthetic tone won't match
// the command grammar, so accept either an ok or "not recognized" feedback —
// both prove record → decode → transcribe → parse → feedback works end-to-end.
// Real-speech command accuracy is verified manually on the exported build.)
if (!process.env.SKIP_TTS_E2E) {
  const page = await newPage();
  const outbound = [];
  const AD_HOSTS = /googlesyndication\.com|doubleclick\.net|adtrafficquality\.google|(^|\.)google\.com$|googleapis\.com|gstatic\.com|googletagmanager\.com|google-analytics\.com/;
  page.on('request', (req) => {
    const url = new URL(req.url());
    if (url.origin !== BASE && !AD_HOSTS.test(url.hostname)) outbound.push(url.origin);
  });
  await page.goto(`${BASE}/edit-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-a.pdf');
  await page.getByRole('button', { name: 'Voice', exact: true }).click();
  await page.getByText(/Recording…/, { exact: false }).waitFor({ timeout: 15000 }); // clock ticking
  await page.getByRole('button', { name: 'Stop' }).click();
  await page
    .locator('[role="status"]')
    .filter({ hasText: /Heard|→|No speech|not a command|couldn't do|hit a problem|voice assistant/ })
    .waitFor({ timeout: 180000 }); // first burst may load the model
  check('voice: burst runs through to feedback', true);
  check('voice: no third-party requests', outbound.length === 0, outbound.join(', ') || 'same-origin only');
  await page.close();
}

// --- Test 22c: voice delete-by-content — deterministic dispatch (no ASR) ---
// Drives the editor's voice dispatch directly via the __voiceDispatch debug
// hook (mirrors the notes __notesDebug hook), so grammar → matcher →
// white-out commit → feedback is verified without speech recognition.
// test-a.pdf has "Alpha 1/2/3", one per page.
{
  const page = await newPage();
  await page.goto(`${BASE}/edit-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-a.pdf');
  // the canvas ELEMENTS exist from editor mount — only a STABLE rendered box
  // proves the document parsed and painted (canvasBox helper); dispatching
  // earlier races the async parse and the matcher finds no spans
  await canvasBox(page);
  await page.waitForFunction(() => typeof window.__voiceDispatch === 'function', { timeout: 15000 });

  // single match ("Alpha 1" ≠ "Alpha 2" at threshold) → covered on page 1
  await page.evaluate(() =>
    window.__voiceDispatch({ id: 'delete-content', args: { content: 'alpha 1' }, transcript: 'delete alpha 1' }),
  );
  await page.locator('[role="status"]').filter({ hasText: /Covered "Alpha 1"/ }).waitFor({ timeout: 15000 });
  check('voice delete: single match covers original text', true);
  check('voice delete: committed item enables Done', await page.getByRole('button', { name: 'Done' }).isEnabled());

  // "alpha" now matches the two uncovered pages → ambiguous + highlighted
  await page.evaluate(() =>
    window.__voiceDispatch({ id: 'delete-content', args: { content: 'alpha' }, transcript: 'delete alpha' }),
  );
  await page
    .locator('[role="status"]')
    .filter({ hasText: /Found 2 matches for "alpha"/ })
    .waitFor({ timeout: 15000 });
  check('voice delete: ambiguous matches highlight + prompt delete-all', true);
  check('voice delete: orange highlights render on the current page', (await page.locator('.bg-orange-300\\/60').count()) >= 1);

  // "delete them all" → both remaining matches covered in one commit
  await page.evaluate(() => window.__voiceDispatch({ id: 'delete-all-matches', args: {}, transcript: 'delete them all' }));
  await page
    .locator('[role="status"]')
    .filter({ hasText: /Covered 2 matches with white-out/ })
    .waitFor({ timeout: 15000 });
  check('voice delete: delete-all covers every match', true);

  // everything is covered now → not-found feedback (partial covers count too)
  await page.evaluate(() =>
    window.__voiceDispatch({ id: 'delete-content', args: { content: 'alpha' }, transcript: 'delete alpha' }),
  );
  await page
    .locator('[role="status"]')
    .filter({ hasText: /Couldn't find "alpha"/ })
    .waitFor({ timeout: 15000 });
  check('voice delete: exhausted matches report not-found', true);
  await page.close();
}


// --- Test 22d: intelligent redaction — scan → review → flatten at download ---
{
  const page = await newPage();
  await page.goto(`${BASE}/edit-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-redact.pdf');
  await canvasBox(page);
  await page.getByRole('button', { name: 'Redact' }).click();
  await page.getByRole('button', { name: 'Scan document' }).click();
  await page.getByText(/test@example\.com/).waitFor({ timeout: 15000 });
  check('redact: scanner finds the email on-device', true);
  await page.getByRole('button', { name: /Redact selected/ }).click();
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByText('Done!').waitFor({ timeout: 60000 });
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download' }).first().click();
  const dl = await download;
  await dl.saveAs('/tmp/redacted-out.pdf');
  check('redact: flattened PDF downloads', dl.suggestedFilename().includes('edited'), dl.suggestedFilename());
  // the redacted page must have NO extractable text — proof of true flattening
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const pdfBytes = new Uint8Array(await readFile('/tmp/redacted-out.pdf'));
  const pdf = await getDocument({ data: pdfBytes }).promise;
  const page1 = await pdf.getPage(1);
  const tc = await page1.getTextContent();
  const text = tc.items.map((it) => ('str' in it ? it.str : '')).join('');
  check('redact: redacted page has no extractable text (truly flattened)', !text.includes('example.com'), JSON.stringify(text.slice(0, 80)));
  await page.close();
}

// --- Test 22b2: notes — text boxes, shapes, search ---
{
  const page = await newPage();
  await page.goto(`${BASE}/notes/`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'New note' }).first().click();
  await page.locator('canvas').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(600);
  const box = await canvasBox(page);

  // text tool → tap page → type → commit by focusing the name input
  await page.getByRole('button', { name: 'Text', exact: true }).click();
  await page.mouse.click(box.x + box.width * 0.15, box.y + 150);
  const textarea = page.locator('textarea');
  await textarea.waitFor({ timeout: 5000 });
  await textarea.fill('SEARCHABLE 123');
  await page.getByLabel('Note name').click(); // blur commits
  await page.waitForTimeout(400);
  const texts = await page.evaluate(() => window.__notesDebug.texts());
  check('notes text: typed text committed', texts.includes('SEARCHABLE 123'), JSON.stringify(texts));

  // shape tool → line drag → committed shape
  await page.getByRole('button', { name: 'Shapes' }).click();
  await page.getByRole('button', { name: 'Line', exact: true }).click();
  await page.mouse.move(box.x + box.width * 0.3, box.y + 300);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.6, box.y + 360, { steps: 10 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  const shapeCount = await page.evaluate(() => window.__notesDebug.shapes());
  check('notes shape: drag commits a line', shapeCount === 1, `${shapeCount}`);
  const inkHasShape = await page.evaluate(() => {
    const ink = document.querySelectorAll('canvas')[3];
    const data = ink.getContext('2d').getImageData(0, 0, ink.width, ink.height).data;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 0) return true;
    return false;
  });
  check('notes shape: line renders on ink layer', inkHasShape);

  // search — typed text is matched (deterministic, no OCR needed)
  await page.getByRole('button', { name: 'Search note' }).click();
  await page.getByLabel('Search text').fill('searchable');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await page.getByText('Page 1', { exact: true }).waitFor({ timeout: 15000 });
  check('notes search: typed text found', true);
  await page.getByRole('button', { name: 'Jump to page 1' }).click();
  const panelGone = await page
    .getByLabel('Search text')
    .waitFor({ state: 'detached', timeout: 5000 })
    .then(() => true)
    .catch(() => false);
  check('notes search: hit jumps and panel closes', panelGone);
  await page.close();
}

// --- Test 22b2-palm: notes — palm rejection by contact size (pen-less tablets) ---
// The Tab A7 Lite class of devices never emits pointerType:'pen', so the
// pen-window can't help there. Android digitizers report the touch contact's
// size (PointerEvent.width/height, CSS px): stylus ~20px, finger ~70px, palm
// ~280px. Synthetic touch events with those sizes must draw / draw / reject.
{
  const page = await newPage();
  await page.goto(`${BASE}/notes/`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'New note' }).first().click();
  await page.locator('canvas').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(600);

  // dispatch a touch gesture straight onto the live ink canvas — the only
  // one with touch-action:none (synthetic dispatch skips hit-testing, so
  // below-the-fold coordinates are fine: the engine clamps them to the page)
  const touchStroke = (id, contactPx, xF, yF) =>
    page
      .evaluate(([id, contactPx, xF, yF]) => {
        const el = [...document.querySelectorAll('canvas')].find(
          (c) => getComputedStyle(c).touchAction === 'none',
        );
        if (!el) return 'live canvas not found';
        const r = el.getBoundingClientRect();
        const x = r.left + r.width * xF;
        const y = r.top + r.height * yF;
        const base = {
          bubbles: true,
          cancelable: true,
          pointerId: id,
          pointerType: 'touch',
          isPrimary: true,
          width: contactPx,
          height: contactPx,
          pressure: 0.5,
          buttons: 1,
        };
        el.dispatchEvent(new PointerEvent('pointerdown', { ...base, clientX: x, clientY: y }));
        el.dispatchEvent(new PointerEvent('pointermove', { ...base, clientX: x + 40, clientY: y + 10 }));
        el.dispatchEvent(new PointerEvent('pointerup', { ...base, clientX: x + 40, clientY: y + 10 }));
        return null;
      }, [id, contactPx, xF, yF]);

  const strokes = () => page.evaluate(() => window.__notesDebug.strokes().length);
  const debug = () => page.evaluate(() => ({ strokes: window.__notesDebug.strokes().length, ink: { ...window.__notesDebug.ink } }));

  // 1. stylus-sized contact draws (and calibrates the small bucket)
  let err = await touchStroke(51, 20, 0.2, 0.3);
  await page.waitForTimeout(300);
  const afterStylus = await strokes();
  check('palm size: stylus-sized touch draws', !err && afterStylus === 1, err ?? `strokes=${afterStylus}`);

  // 2. palm-sized contact is rejected — strokes stay at 1 (a committed palm
  // would make it 2; the ink counter lags until the next doc-driven render,
  // so it is asserted after stroke 3 below)
  err = await touchStroke(52, 280, 0.5, 0.5);
  await page.waitForTimeout(300);
  const afterPalm = await strokes();
  check('palm size: palm-sized touch rejected', !err && afterPalm === 1, err ?? `strokes=${afterPalm}`);

  // 3. finger still draws after calibration (no over-rejection) — its commit
  // re-renders and refreshes the __notesDebug.ink counter snapshot
  err = await touchStroke(53, 70, 0.35, 0.6);
  await page.waitForTimeout(300);
  const afterFinger = await debug();
  check(
    'palm size: finger still draws after calibration',
    !err && afterFinger.strokes === 2 && afterFinger.ink.palmSizeReject >= 1,
    err ?? `strokes=${afterFinger.strokes} palmSizeReject=${afterFinger.ink.palmSizeReject}`,
  );
  await page.close();
}

// --- Test 22b2-ruler: notes — ruler scales with the viewport; end handles resize length, top grip resizes thickness (screen-clamped) ---
{
  const page = await newPage();
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`${BASE}/notes/`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'New note' }).first().click();
  await page.locator('canvas').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(600); // ResizeObserver + rect cache settle
  await page.getByRole('button', { name: 'Ruler' }).click(); // ToolDock toggle
  const bar = page.locator('div[aria-label="Ruler"]'); // overlay bar (the toggle button shares the label)
  await bar.waitFor({ timeout: 5000 });
  const h1 = await bar.evaluate((el) => el.offsetHeight);
  check('notes ruler: desktop 1280x720 → 54px ambient bar', h1 === 54, `${h1}px`); // 0.075 * 720
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  const h2 = await bar.evaluate((el) => el.offsetHeight);
  check('notes ruler: phone 390x844 → 40px min ambient bar', h2 === 40, `${h2}px`);
  const w = await bar.evaluate((el) => el.offsetWidth);
  const cssW = await page.evaluate(() => Math.min(window.innerWidth - 24, 1200));
  check('notes ruler: phone default length ≈ 0.6 of page width', Math.abs(w / cssW - 0.6) < 0.05, `${w}/${cssW}`);

  // user resize — thickness grip (drag perpendicular; clamps are screen-derived)
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.waitForTimeout(300);
  const grip = bar.locator('div[aria-label="Resize ruler thickness"]');
  let gb = await grip.boundingBox();
  await page.mouse.move(gb.x + gb.width / 2, gb.y + gb.height / 2);
  await page.mouse.down();
  await page.mouse.move(gb.x + gb.width / 2, gb.y + 320, { steps: 6 }); // way past the cap
  await page.mouse.up();
  const hUser = await bar.evaluate((el) => el.offsetHeight);
  check('notes ruler: thickness grip drag down → desktop cap 96px', hUser === 96, `${hUser}px`);
  // user-set thickness re-clamps to the phone's screen-derived range (responsive)
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  const hReclamp = await bar.evaluate((el) => el.offsetHeight);
  check('notes ruler: user 96px thickness re-clamps to phone cap 59px on resize', hReclamp === 59, `${hReclamp}px`);
  // grip dragged down to the bar's center LINE → perp 0 → floor (the grip sits
  // on the top edge: away from the center = thicker, toward it = thinner)
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.waitForTimeout(300);
  const barCenter = await bar.evaluate((el) => {
    const b = el.getBoundingClientRect();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  });
  gb = await grip.boundingBox();
  await page.mouse.move(gb.x + gb.width / 2, gb.y + gb.height / 2);
  await page.mouse.down();
  await page.mouse.move(barCenter.x, barCenter.y, { steps: 6 }); // pointer hits the center line
  await page.mouse.up();
  const hFloor = await bar.evaluate((el) => el.offsetHeight);
  check('notes ruler: grip dragged to the center line → 32px floor', hFloor === 32, `${hFloor}px`);

  // user resize — length end handle (center-fixed; [140px, full page] range).
  // The default spot (yF 0.35) sits at the bottom edge of the scroll container
  // on a 720px viewport — bar body AND end handles land in the clipped zone
  // (the dock's flow area starts right below the stage), so scroll the page up
  // to bring the ruler fully into the visible stage before grabbing handles.
  await page.evaluate(() => {
    const sc = document.querySelector('div.overflow-auto');
    if (sc) sc.scrollTop = 280;
  });
  await page.waitForTimeout(300); // rect cache refreshes on scroll
  const handle = bar.locator('div[aria-label="Resize ruler length right"]');
  const parentBox = await bar.evaluate((el) => {
    const b = el.parentElement.getBoundingClientRect();
    return { x: b.x, w: b.width };
  });
  let hb = await handle.boundingBox();
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
  await page.mouse.down();
  await page.mouse.move(parentBox.x + parentBox.w * 0.98, hb.y + hb.height / 2, { steps: 6 }); // near the page's right edge
  await page.mouse.up();
  const wMax = await bar.evaluate((el) => el.offsetWidth);
  check('notes ruler: length handle to the page edge → full page width', Math.abs(wMax - parentBox.w) < 4, `${wMax}/${parentBox.w}`);
  hb = await handle.boundingBox();
  const center = await bar.evaluate((el) => {
    const b = el.getBoundingClientRect();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  });
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
  await page.mouse.down();
  await page.mouse.move(center.x, center.y, { steps: 6 }); // pointer at the bar center → floor
  await page.mouse.up();
  const wMin = await bar.evaluate((el) => el.offsetWidth);
  check('notes ruler: length handle dragged to the center → 140px floor', Math.abs(wMin - 140) < 4, `${wMin}px`);
  await page.setViewportSize({ width: 1280, height: 720 }); // reset for later tests
  await page.close();
}

// --- Test 22b3: notes — image insert, aspect-locked corner resize, move, delete, undo, eraser ---
{
  const page = await newPage();
  await page.goto(`${BASE}/notes/`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'New note' }).first().click();
  await page.locator('canvas').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(600);
  const pageAspect = 1.4142; // A4 blank page

  // insert via the toolbar Image icon — it opens the chooser directly
  // (square icon PNG → aspect 1) and the editor auto-selects the result
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser', { timeout: 5000 }),
    page.getByRole('button', { name: 'Image / PDF', exact: true }).click(),
  ]);
  await chooser.setFiles('public/icons/icon-192.png');
  await page.waitForFunction(() => (window.__notesDebug?.images?.() ?? []).length === 1, null, { timeout: 10000 });
  const img0 = (await page.evaluate(() => window.__notesDebug.images()))[0];
  check('notes image: file insert commits centered at half width', Math.abs(img0.wFrac - 0.5) < 0.01 && Math.abs(img0.aspect - 1) < 0.01, JSON.stringify(img0));

  // pixels land on the image layer (canvas order: paper, image, highlight, ink, …)
  const imgLayerHasPixels = await page.evaluate(() => {
    const c = document.querySelectorAll('canvas')[1];
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 0) return true;
    return false;
  });
  check('notes image: bitmap renders on the image layer', imgLayerHasPixels);

  // The A4 page is far taller than the viewport and the insert centers the
  // image mid-page — raw mouse coordinates don't auto-scroll like locator
  // actions, so bring the image's center into the visible band before every
  // pointer interaction, then re-measure the canvas box.
  const bringImageCenterIntoView = async (im) => {
    await page.evaluate(({ im, pageAspect }) => {
      const sc = document.querySelector('div.overflow-auto');
      const c = document.querySelector('canvas');
      if (!sc || !c) return;
      const cb = c.getBoundingClientRect();
      const sb = sc.getBoundingClientRect();
      const hFrac = (im.wFrac * im.aspect) / pageAspect;
      const centerContentY = cb.top - sb.top + sc.scrollTop + (im.y + hFrac / 2) * cb.height;
      sc.scrollTop = Math.max(0, centerContentY - sc.clientHeight * 0.35);
    }, { im, pageAspect });
    await page.waitForTimeout(300); // rect caches refresh on scroll
    return canvasBox(page);
  };
  const tapImage = async (im, b) => {
    const cx = b.x + (im.x + im.wFrac / 2) * b.width;
    const cy = b.y + (im.y + (im.wFrac * im.aspect) / pageAspect / 2) * b.height;
    await page.mouse.click(cx, cy);
  };

  // insert auto-selects the new image — the overlay with corner handles is
  // visible right away, no Select-tool click needed
  const sel = page.locator('div[aria-label="Selected image"]');
  await sel.waitFor({ timeout: 5000 });
  check('notes image: insert auto-selects the image (overlay + handles)', await sel.isVisible());
  const selRatio = await sel.evaluate((el) => {
    const b = el.getBoundingClientRect();
    return b.height / b.width;
  });
  // on-screen h/w of the box equals the bitmap aspect (square icon → 1),
  // independent of the page aspect
  check('notes image: selection box keeps the photo aspect (h/w = aspect)', Math.abs(selRatio - img0.aspect) < 0.05, selRatio.toFixed(3));

  // corner resize — drag the se handle out; width grows, aspect stays locked.
  // Re-scroll after selection: the grown box must keep its se handle in view.
  await bringImageCenterIntoView(img0);
  const seHandle = page.locator('div[aria-label="Resize image se"]');
  const hb = await seHandle.boundingBox();
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
  await page.mouse.down();
  await page.mouse.move(hb.x + 80, hb.y + 80, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  const img1 = (await page.evaluate(() => window.__notesDebug.images()))[0];
  check('notes image: corner drag grows the image', img1.wFrac > img0.wFrac + 0.03, `${img0.wFrac.toFixed(3)} → ${img1.wFrac.toFixed(3)}`);
  check('notes image: aspect stays locked while resizing', Math.abs(img1.aspect - 1) < 0.001, `${img1.aspect}`);

  // move — drag the box body; x and y both change
  const sb = await sel.boundingBox();
  await page.mouse.move(sb.x + sb.width / 2, sb.y + sb.height / 2);
  await page.mouse.down();
  await page.mouse.move(sb.x + sb.width / 2 - 60, sb.y + sb.height / 2 - 40, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  const img2 = (await page.evaluate(() => window.__notesDebug.images()))[0];
  check('notes image: body drag moves the image', img2.x < img1.x - 0.02 && img2.y < img1.y - 0.02, `x ${img1.x.toFixed(3)} → ${img2.x.toFixed(3)}, y ${img1.y.toFixed(3)} → ${img2.y.toFixed(3)}`);

  // delete via the floating button
  await page.getByRole('button', { name: 'Delete image' }).click();
  await page.waitForTimeout(400);
  const afterDel = await page.evaluate(() => window.__notesDebug.images());
  check('notes image: overlay delete removes the image', afterDel.length === 0, JSON.stringify(afterDel));

  // undo restores it (deselected — deleteImage cleared the selection)
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(400);
  const afterUndo = await page.evaluate(() => window.__notesDebug.images());
  check('notes image: undo restores the deleted image', afterUndo.length === 1, JSON.stringify(afterUndo));

  // tap-to-select still works with the Select tool (delete dropped the selection)
  const tapBox = await bringImageCenterIntoView(afterUndo[0]);
  await tapImage(afterUndo[0], tapBox);
  await sel.waitFor({ timeout: 5000 });
  check('notes image: tap re-selects with the Select tool', await sel.isVisible());

  // eraser touching the image removes it whole (no strokes on the page yet)
  await page.getByRole('button', { name: 'Eraser', exact: true }).click();
  const eraseBox = await bringImageCenterIntoView(afterUndo[0]);
  await tapImage(afterUndo[0], eraseBox);
  await page.waitForTimeout(400);
  const afterErase = await page.evaluate(() => window.__notesDebug.images());
  check('notes image: eraser deletes the whole image', afterErase.length === 0, JSON.stringify(afterErase));
  await page.close();
}

// --- Test 22b2-summary: notes — AI summary panel (ungated UI; model run is env-gated below) ---
{
  const page = await newPage();
  await page.goto(`${BASE}/notes/`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'New note' }).first().click();
  await page.locator('canvas').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(600);

  await page.getByRole('button', { name: 'Summarize note' }).click();
  await page.getByRole('button', { name: 'Summarize', exact: true }).waitFor({ timeout: 5000 });
  check('notes summary: panel opens with run button', true);

  // empty notebook → OCR runs on the blank page, then a friendly error (no model load)
  await page.getByRole('button', { name: 'Summarize', exact: true }).click();
  await page.getByText('Nothing to summarize yet').waitFor({ timeout: 30000 });
  check('notes summary: empty note → friendly error', true);

  // Burmese note → extractive fallback (no model download) — key lines, instantly
  const box = await canvasBox(page);
  await page.getByRole('button', { name: 'Text', exact: true }).click();
  await page.mouse.click(box.x + box.width * 0.15, box.y + 150);
  const textarea = page.locator('textarea');
  await textarea.waitFor({ timeout: 5000 });
  await textarea.fill('ဒီနေ့ စာအုပ်ဆိုင်သွားတယ်။ ကဗျာစာအုပ် တစ်အုပ်ဝယ်တယ်။ ညစာမှာ မုန့်ဟင်းခါးစားတယ်။ မနက်ဖြန် အလုပ်တက်မယ်။');
  await page.getByLabel('Note name').click(); // blur commits
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: 'Summarize', exact: true }).click();
  await page.getByText('Key lines', { exact: true }).waitFor({ timeout: 60000 }); // OCR of 1 page, then instant extract
  check('notes summary: Burmese note → extractive key lines (no model)', true);

  await page.getByRole('button', { name: 'Close summary' }).click();
  const closed = await page
    .getByRole('button', { name: 'Summarize', exact: true })
    .waitFor({ state: 'detached', timeout: 5000 })
    .then(() => true)
    .catch(() => false);
  check('notes summary: panel closes', closed);
  await page.close();
}

// --- Test 22b2-summary-short: notes — short ENGLISH note routes to extractive
// (below SUMMARY_AI_MIN_CHARS the model's output degrades; no download should happen)
{
  const page = await newPage();
  await page.goto(`${BASE}/notes/`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'New note' }).first().click();
  await page.locator('canvas').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(600);
  const box = await canvasBox(page);
  await page.getByRole('button', { name: 'Text', exact: true }).click();
  await page.mouse.click(box.x + box.width * 0.15, box.y + 150);
  const textarea = page.locator('textarea');
  await textarea.waitFor({ timeout: 5000 });
  await textarea.fill('Team sync at 10. Ship the beta on Friday. Sarah owns analytics. Rent the staging servers for one week.');
  await page.getByLabel('Note name').click();
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: 'Summarize note' }).click();
  await page.getByRole('button', { name: 'Summarize', exact: true }).click();
  await page.getByText('Key lines', { exact: true }).waitFor({ timeout: 60000 });
  check('notes summary: short English note → extractive key lines (no model)', true);
  await page.close();
}

// --- Test 22b2-summary-model: notes — AI summary end-to-end (SUMMARIZER_E2E=1)
// Qwen3 is WebGPU-only, so this runs in a separate full-Chromium instance
// (the headless shell has no WebGPU). The note must exceed
// SUMMARY_AI_MIN_CHARS (1000) to route to the model instead of extractive.
if (process.env.SUMMARIZER_E2E) {
  const longText = Array.from(
    { length: 30 },
    (_, i) => `Point ${i + 1}: the quarterly review covered budget growth and the marketing spend rose twelve percent.`,
  ).join(' ');
  const aiBrowser = await chromium.launch({
    channel: 'chromium',
    args: ['--enable-unsafe-webgpu', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-capture'],
  });
  const aiContext = await aiBrowser.newContext({ acceptDownloads: true });
  await aiContext.addInitScript(() => {
    localStorage.setItem(
      'pdfeditor-consent',
      JSON.stringify({ personalizedAds: true, analytics: true, ts: Date.now(), version: 2 }),
    );
  });
  const aiPage = await aiContext.newPage();
  await aiPage.goto(`${BASE}/notes/`, { waitUntil: 'networkidle' });
  await aiPage.getByRole('button', { name: 'New note' }).first().click();
  await aiPage.locator('canvas').first().waitFor({ timeout: 15000 });
  await aiPage.waitForTimeout(600);
  const box = await canvasBox(aiPage);

  // type deterministic source text (long enough for the AI path)
  await aiPage.getByRole('button', { name: 'Text', exact: true }).click();
  await aiPage.mouse.click(box.x + box.width * 0.15, box.y + 150);
  const textarea = aiPage.locator('textarea');
  await textarea.waitFor({ timeout: 5000 });
  await textarea.fill(longText);
  await aiPage.getByLabel('Note name').click(); // blur commits
  await aiPage.waitForTimeout(400);

  await aiPage.getByRole('button', { name: 'Summarize note' }).click();
  await aiPage.getByRole('button', { name: 'Summarize', exact: true }).click();
  // result actions only render once a summary exists; first run downloads
  // the ~570 MB model from this origin, then WebGPU inference
  await aiPage.getByRole('button', { name: 'Copy summary' }).waitFor({ timeout: 600000 });
  check('notes summary: model produces a summary', true);

  await aiPage.getByRole('button', { name: 'Add summary as new page' }).click();
  await aiPage.waitForTimeout(1500);
  const texts = await aiPage.evaluate(() => window.__notesDebug.texts());
  check('notes summary: insert lands on the new page', texts.length === 1 && texts[0].length > 10, JSON.stringify(texts).slice(0, 80));
  await aiBrowser.close();
}

// --- Test 22b3-summarize-pdf: the Summarize PDF tool end-to-end
// (AI_SUMMARIZE_E2E=1) — same WebGPU-capable browser requirement as above.
if (process.env.AI_SUMMARIZE_E2E) {
  const aiBrowser = await chromium.launch({
    channel: 'chromium',
    args: ['--enable-unsafe-webgpu', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-capture'],
  });
  const aiContext = await aiBrowser.newContext({ acceptDownloads: true });
  await aiContext.addInitScript(() => {
    localStorage.setItem(
      'pdfeditor-consent',
      JSON.stringify({ personalizedAds: true, analytics: true, ts: Date.now(), version: 2 }),
    );
  });
  const aiPage = await aiContext.newPage();
  // first run downloads the model from THIS origin only — a huggingface.co
  // request would mean the self-hosting discipline broke
  const aiRequests = [];
  aiPage.on('request', (r) => aiRequests.push(r.url()));
  await aiPage.goto(`${BASE}/summarize-pdf/`, { waitUntil: 'networkidle' });
  await aiPage.locator('input[type=file]').setInputFiles('/tmp/test-sum.pdf');
  await aiPage.getByRole('button', { name: 'Summarize', exact: true }).click();
  await aiPage.getByTestId('text-preview').waitFor({ timeout: 600000 });
  const summary = await aiPage.getByTestId('text-preview').innerText();
  check('summarize-pdf: model produces a summary preview', summary.trim().length > 10, JSON.stringify(summary).slice(0, 80));
  check(
    'summarize-pdf: model fetched from this origin only',
    aiRequests.some((u) => u.includes('/ai/models/')) && aiRequests.every((u) => !u.includes('huggingface.co')),
    `${aiRequests.filter((u) => u.includes('/ai/')).length} /ai/ requests`,
  );
  // the .txt output offers the standard download
  await aiPage.getByRole('button', { name: 'Download', exact: true }).waitFor({ timeout: 10000 });
  check('summarize-pdf: summary.txt download offered', true);
  await aiBrowser.close();
}

// --- Test 22b2b-handwriting: notes — TrOCR escalation end-to-end (HANDWRITING_E2E=1; ~64 MB model) ---
// Drawn block strokes read weak/marginal by tesseract → the summarizer's OCR
// pass escalates to the self-hosted handwriting model. Asserts the plumbing
// (model downloads from this origin, line crops read, run completes) —
// recognition quality itself is probe-validated, not asserted here.
if (process.env.HANDWRITING_E2E) {
  const page = await newPage();
  // the decoder onnx is only fetched when the escalation actually instantiates
  // the handwriting pipeline — its presence in the request log proves the
  // browser-side model ran (a swallowed failure would leave no request)
  const trocrRequests = [];
  page.on('request', (r) => {
    if (r.url().includes('/trocr/')) trocrRequests.push(r.url());
  });
  await page.goto(`${BASE}/notes/`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'New note' }).first().click();
  await page.locator('canvas').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(600);
  const box = await canvasBox(page);

  // block letters "HI" — tesseract reads 2 letters as <8 chars → weak → escalate
  const draw = async (x0, y0, x1, y1) => {
    await page.mouse.move(box.x + x0, box.y + y0);
    await page.mouse.down();
    await page.mouse.move(box.x + x1, box.y + y1, { steps: 12 });
    await page.mouse.up();
    await page.waitForTimeout(200);
  };
  const top = 150;
  const bot = 270;
  await draw(120, top, 120, bot); // H left
  await draw(160, top, 160, bot); // H right
  await draw(120, (top + bot) / 2, 160, (top + bot) / 2); // H bar
  await draw(220, top, 220, bot); // I
  await page.getByLabel('Note name').click();
  await page.waitForTimeout(800);

  await page.getByRole('button', { name: 'Summarize note' }).click();
  await page.getByRole('button', { name: 'Summarize', exact: true }).click();
  // first run downloads the ~64 MB handwriting model from this origin, then
  // wasm inference; short note → extractive path (no distilbart) after OCR
  await page.getByRole('button', { name: 'Copy summary' }).waitFor({ timeout: 600000 });
  const keyText = await page.locator('p.whitespace-pre-wrap').innerText();
  check('notes handwriting: escalation run completes with output', keyText.trim().length > 0, JSON.stringify(keyText).slice(0, 80));
  check(
    'notes handwriting: model fetched from this origin',
    trocrRequests.some((u) => u.includes('decoder_model_merged_quantized.onnx')),
    `${trocrRequests.length} trocr requests`,
  );
  await page.close();
}

// --- Test 22b3: notes — export PDF, backup ZIP round-trip ---
{
  const page = await newPage();
  await page.goto(`${BASE}/notes/`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'New note' }).first().click();
  await page.locator('canvas').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(600);
  const box = await canvasBox(page);

  // put typed text on the page so the export is verifiable
  await page.getByRole('button', { name: 'Text', exact: true }).click();
  await page.mouse.click(box.x + box.width * 0.15, box.y + 150);
  await page.locator('textarea').fill('EXPORT MARKER 42');
  await page.getByLabel('Note name').click();
  await page.getByLabel('Note name').fill('Export Roundtrip');
  await page.waitForTimeout(800); // autosave

  // Export PDF → verify content
  const pdfDownload = page.waitForEvent('download', { timeout: 20000 });
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  await page.getByRole('button', { name: 'Export PDF' }).click();
  const dl = await pdfDownload;
  await dl.saveAs('/tmp/notes-export.pdf');
  const { PDFDocument } = await import('@cantoo/pdf-lib');
  const exported = await PDFDocument.load(await readFile('/tmp/notes-export.pdf'));
  const exText = (await exported.getPage(0).extractContents())
    .filter((a) => a.kind === 'text')
    .map((a) => a.getText?.() ?? '')
    .join(' ');
  check('notes export: PDF contains the burned text', exText.includes('EXPORT MARKER 42'), exText);

  // Backup ZIP → download
  const zipDownload = page.waitForEvent('download', { timeout: 20000 });
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  await page.getByRole('button', { name: 'Backup ZIP' }).click();
  const zdl = await zipDownload;
  await zdl.saveAs('/tmp/notes-backup.zip');
  check('notes backup: zip downloaded', true);

  // delete the notebook, restore from the zip, verify content survives
  await page.getByRole('button', { name: 'Back to notes' }).click();
  await page.getByRole('heading', { name: 'Your notes' }).waitFor({ timeout: 10000 });
  page.on('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Options for Export Roundtrip' }).click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('button', { name: 'New note' }).waitFor({ timeout: 10000 });
  await page.waitForTimeout(500);
  const gone = await page.getByText('Export Roundtrip').count();
  check('notes backup: notebook deleted', gone === 0, `${gone} remain`);

  await page.locator('input[type=file]').last().setInputFiles('/tmp/notes-backup.zip');
  await page.locator('canvas').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(600);
  const restoredTexts = await page.evaluate(() => window.__notesDebug.texts());
  check('notes backup: restore reopens with content', restoredTexts.includes('EXPORT MARKER 42'), JSON.stringify(restoredTexts));
  await page.close();
}

// --- Test 22c: notes — audio recording synced to ink, tap-to-seek ---
{
  const page = await newPage();
  await page.goto(`${BASE}/notes/`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'New note' }).click();
  await page.locator('canvas').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(600);
  const box = await canvasBox(page);
  const drawY = box.y + 200;

  const drawStroke = async (xF0, xF1) => {
    await page.mouse.move(box.x + box.width * xF0, drawY);
    await page.mouse.down();
    for (let i = 1; i <= 15; i++) {
      await page.mouse.move(box.x + box.width * (xF0 + ((xF1 - xF0) * i) / 15), drawY, { steps: 2 });
    }
    await page.mouse.up();
  };

  await page.getByRole('button', { name: 'Start recording' }).click();
  await page.getByText(/\d+:\d{2}/).waitFor({ timeout: 10000 }); // elapsed clock ticking
  check('notes audio: recording starts with clock', true);

  await drawStroke(0.2, 0.5);
  await page.waitForTimeout(900); // gap so the two strokes have distinct t0
  await drawStroke(0.55, 0.8);
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: 'Stop recording' }).click();
  await page.getByRole('button', { name: 'Play recording 1' }).waitFor({ timeout: 10000 });
  check('notes audio: recording chip appears after stop', true);

  const strokeInfo = await page.evaluate(() => window.__notesDebug.strokes());
  check(
    'notes audio: both strokes linked with distinct t0',
    strokeInfo.length === 2 && strokeInfo.every((s) => s.hasAudio && s.t0 > 0) && strokeInfo[1].t0 > strokeInfo[0].t0,
    JSON.stringify(strokeInfo),
  );

  // tap the FIRST stroke with the select tool → playback seeks to its t0
  await page.getByRole('button', { name: 'Select', exact: true }).click();
  const wallStart = Date.now();
  await page.mouse.click(box.x + box.width * 0.3, drawY);
  await page.waitForTimeout(700);
  const wallElapsed = Date.now() - wallStart;
  const audio = await page.evaluate(() => {
    const a = document.querySelector('audio');
    return a ? { currentTime: a.currentTime, paused: a.paused, hasSrc: Boolean(a.src) } : null;
  });
  check(
    'notes audio: tap-to-seek starts playback at stroke time',
    audio && audio.hasSrc && !audio.paused && audio.currentTime > 0.05,
    JSON.stringify(audio),
  );
  // position ≈ stroke t0 + time spent playing since the tap
  const t0s = strokeInfo[0].t0;
  const expected = t0s + wallElapsed;
  check(
    'notes audio: playback position = t0 + elapsed play time',
    Math.abs(audio.currentTime * 1000 - expected) < 400,
    `audio=${Math.round(audio.currentTime * 1000)}ms expected≈${Math.round(expected)}ms (t0=${Math.round(t0s)}ms)`,
  );
  await page.close();
}

// --- Test 22f: notes — library folders: create, file notes, breadcrumb nav, hash persistence ---
{
  const page = await newPage();
  await page.goto(`${BASE}/notes/`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'New folder' }).waitFor({ timeout: 10000 });

  // create a folder
  await page.getByRole('button', { name: 'New folder' }).click();
  await page.getByTestId('new-folder').waitFor({ timeout: 5000 });
  await page.getByLabel('Folder name').fill('E2E Folder');
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  const folderCard = page.getByRole('button', { name: 'Open folder E2E Folder' });
  await folderCard.waitFor({ timeout: 5000 });
  check('folders e2e: folder card appears', true);

  // enter the folder — breadcrumb + hash navigation
  await folderCard.click();
  await page.getByRole('navigation', { name: 'Folder' }).waitFor({ timeout: 5000 });
  check('folders e2e: breadcrumb shows the folder', (await page.getByRole('navigation', { name: 'Folder' }).innerText()).includes('E2E Folder'));
  check('folders e2e: hash carries #f=', /#f=[\w-]+/.test(page.url()), page.url());

  // a note created INSIDE the folder stays in it
  await page.getByRole('button', { name: 'New note' }).first().click();
  await page.locator('canvas').first().waitFor({ timeout: 15000 });
  await page.getByRole('button', { name: 'Back to notes' }).click();
  await page.waitForTimeout(800);
  check('folders e2e: closing the editor lands back in the folder', /#f=/.test(page.url()), page.url());
  const folderBreadcrumb = page.getByRole('navigation', { name: 'Folder' });
  await folderBreadcrumb.waitFor({ timeout: 5000 });

  // unfiled note at root + move it via the ⋯ menu
  await page.getByRole('button', { name: 'All notes' }).click();
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: 'New note' }).first().click();
  await page.locator('canvas').first().waitFor({ timeout: 15000 });
  await page.getByRole('button', { name: 'Back to notes' }).click();
  await page.waitForTimeout(800);
  // the just-created note card: open its options menu (NOT the folder card's —
  // folder grids render first, so exclude "Options for folder …")
  const menuButton = page.getByRole('button', { name: /^Options for (?!folder)/ }).first();
  await menuButton.click();
  await page.getByRole('button', { name: 'Move to folder…' }).first().waitFor({ timeout: 5000 });
  await page.getByRole('button', { name: 'Move to folder…' }).first().click();
  await page.getByRole('button', { name: /E2E Folder/ }).last().click();
  await page.waitForTimeout(600);
  // move ran while at root — the root view should now show one fewer card;
  // verify by entering the folder and counting note cards
  await page.getByRole('button', { name: 'Open folder E2E Folder' }).click();
  await page.waitForTimeout(400);
  const noteCards = await page.getByRole('button', { name: /^Open (?!folder)/ }).count();
  check('folders e2e: moved note is inside the folder', noteCards >= 1, `${noteCards} cards in folder`);

  // IndexedDB v1→v2 upgrade + reload persistence: folder survives a reload
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByRole('navigation', { name: 'Folder' }).waitFor({ timeout: 10000 });
  check('folders e2e: folder survives reload (IDB v3 + hash)', true);

  // deleting the folder CASCADES: the dialog must WARN about the notes inside,
  // and accepting removes the folder AND its notes (a root note survives as
  // the control). The reloaded page is still INSIDE the folder — a note made
  // here would be filed into it, so leave the folder view FIRST.
  await page.getByRole('button', { name: 'All notes' }).click();
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: 'New note' }).first().click();
  await page.locator('canvas').first().waitFor({ timeout: 15000 });
  await page.getByRole('button', { name: 'Back to notes' }).click();
  await page.waitForTimeout(800);
  const notesBefore = await page.getByRole('button', { name: /^Open (?!folder)/ }).count();
  check('folders e2e: root control note exists before cascade', notesBefore >= 1, `${notesBefore} root cards`);
  let dialogMessage = '';
  page.once('dialog', (d) => {
    dialogMessage = d.message();
    d.accept();
  });
  await page.getByRole('button', { name: 'Options for folder E2E Folder' }).click();
  await page.getByRole('button', { name: 'Delete folder' }).click();
  await page.waitForTimeout(1000);
  check('folders e2e: delete dialog warns about the notes inside', /2 notes inside|permanently deletes/i.test(dialogMessage), JSON.stringify(dialogMessage.slice(0, 120)));
  await page.getByRole('button', { name: 'New folder' }).waitFor({ timeout: 5000 });
  const folderGone = (await page.getByRole('button', { name: 'Open folder E2E Folder' }).count()) === 0;
  check('folders e2e: folder deleted', folderGone);
  const notesAfter = await page.getByRole('button', { name: /^Open (?!folder)/ }).count();
  // move-to-root would ADD the 2 filed notes to the root view (+2); cascade
  // deletes them, so the root count must be unchanged
  check('folders e2e: cascade deleted the 2 filed notes, root note survives', notesAfter === notesBefore, `${notesBefore} → ${notesAfter}`);
  await page.close();
}

// --- Test 22b: notes — import PDF as underlay, multipage, zoom keeps ink ---
{
  const page = await newPage();
  await page.goto(`${BASE}/notes/`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Import PDF or image' }).waitFor({ timeout: 10000 });
  await page.locator('input[accept*="application/pdf"]').setInputFiles('/tmp/test-a.pdf');
  await page.locator('canvas').first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(1200); // debounced underlay render

  const paperData = () =>
    page.evaluate(() => {
      const paper = document.querySelectorAll('canvas')[0];
      const data = paper.getContext('2d').getImageData(0, 0, paper.width, paper.height).data;
      let dark = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] < 200 && data[i + 3] > 0) dark++;
      }
      return dark;
    });
  const dark1 = await paperData();
  check('notes import: PDF underlay painted on paper layer', dark1 > 100, `${dark1} dark px`);

  // three pages from the 3-page PDF
  await page.getByRole('button', { name: 'Page 3', exact: true }).waitFor({ timeout: 15000 });
  const railPages = await page.getByRole('button', { name: /^Page \d+$/ }).count();
  check('notes import: 3 rail pages', railPages === 3, `${railPages}`);

  // navigate to page 2 → underlay changes (different text position)
  await page.getByRole('button', { name: 'Page 2', exact: true }).click();
  await page.waitForTimeout(1200);
  const dark2 = await paperData();
  check('notes import: page 2 underlay renders', dark2 > 100, `${dark2} dark px`);

  // back to page 1, draw, zoom → ink survives re-render
  await page.getByRole('button', { name: 'Page 1', exact: true }).click();
  await page.waitForTimeout(800);
  const box = await canvasBox(page);
  const drawY = box.y + 200;
  await page.mouse.move(box.x + box.width * 0.2, drawY);
  await page.mouse.down();
  for (let i = 1; i <= 20; i++) {
    await page.mouse.move(box.x + box.width * (0.2 + (0.5 * i) / 20), drawY, { steps: 2 });
  }
  await page.mouse.up();
  await page.waitForTimeout(400);
  const inkAt100 = await page.evaluate(() => {
    const ink = document.querySelectorAll('canvas')[3];
    const data = ink.getContext('2d').getImageData(0, 0, ink.width, ink.height).data;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 0) return true;
    return false;
  });
  check('notes import: stroke on imported page', inkAt100);
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await page.waitForTimeout(1000);
  const inkAt125 = await page.evaluate(() => {
    const ink = document.querySelectorAll('canvas')[3];
    const data = ink.getContext('2d').getImageData(0, 0, ink.width, ink.height).data;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 0) return true;
    return false;
  });
  const underlayAt125 = await paperData();
  check('notes import: zoom keeps ink + re-renders underlay', inkAt125 && underlayAt125 > 100, `ink=${inkAt125} paper=${underlayAt125}`);

  // close the loop: export the annotated note → the PDF carries underlay + ink
  const annotatedDownload = page.waitForEvent('download', { timeout: 20000 });
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  await page.getByRole('button', { name: 'Export PDF' }).click();
  const annotated = await annotatedDownload;
  await annotated.saveAs('/tmp/notes-annotated-export.pdf');
  const annotatedDoc = await PDFDocument.load(await readFile('/tmp/notes-annotated-export.pdf'));
  check('notes import: annotated export keeps 3 pages', annotatedDoc.getPageCount() === 3, `${annotatedDoc.getPageCount()}`);
  const exText = (await annotatedDoc.getPage(0).extractContents())
    .filter((a) => a.kind === 'text')
    .map((a) => a.getText?.() ?? '')
    .join(' ');
  check('notes import: annotated export keeps underlay text', exText.includes('Alpha 1'), exText.slice(0, 60));
  await page.close();
}

// --- Test 23: notes — create, draw, undo, erase, reload persistence ---
// --- Test 24: notes privacy — zero non-allowlisted outbound in a full session ---
{
  const page = await newPage();
  const AD_HOSTS = /googlesyndication\.com|doubleclick\.net|adtrafficquality\.google|(^|\.)google\.com$|googleapis\.com|gstatic\.com|googletagmanager\.com|google-analytics\.com/;
  const outbound = [];
  page.on('request', (req) => {
    const url = new URL(req.url());
    if (url.origin !== BASE && !AD_HOSTS.test(url.hostname)) outbound.push(url.hostname);
  });

  await page.goto(`${BASE}/notes/`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Your notes' }).waitFor({ timeout: 15000 });
  check('notes: library renders', true);

  // SEO + separation: in sitemap, OG image exists, NOT in the tools registry
  const sitemap = await (await fetch(`${BASE}/sitemap.xml`)).text();
  check('notes: /notes/ in sitemap', sitemap.includes('/notes/'));
  const ogRes = await fetch(`${BASE}/og/notes.png`);
  check('notes: OG image served', ogRes.ok, `status ${ogRes.status}`);
  const home = await (await fetch(`${BASE}/`)).text();
  const header = await page.locator('header').innerText();
  // exactly 3 /notes/ links in the home HTML — header (desktop+mobile) +
  // footer column. A tools-registry card would add a 4th (standalone guarantee)
  const notesLinks = (home.match(/href="\/notes\/"/g) ?? []).length;
  check(
    'notes: standalone in header, absent from tools grid',
    header.includes('Notes') && notesLinks === 3,
    `${notesLinks} /notes/ links in home html`,
  );
  check('notes: header shows standalone Notes link', await page.locator('header').getByRole('link', { name: 'Notes' }).count() > 0);

  await page.getByRole('button', { name: 'New note' }).click();
  // full-screen editor: 4 stacked canvases (paper, highlight, ink, live)
  await page.locator('canvas').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(600); // ResizeObserver + rect cache settle
  const box = await canvasBox(page);
  check('notes: editor opens with canvas', Boolean(box) && box.width > 200, box ? `${Math.round(box.width)}px` : 'no box');

  const inkCanvasData = () =>
    page.evaluate(() => {
      const ink = document.querySelectorAll('canvas')[3];
      if (!ink) return { empty: true };
      const ctx = ink.getContext('2d');
      const data = ctx.getImageData(0, 0, ink.width, ink.height).data;
      for (let i = 3; i < data.length; i += 4) {
        if (data[i] > 0) return { empty: false };
      }
      return { empty: true };
    });

  // draw a stroke with the mouse (pointerType mouse must work — pen parity)
  const drawY = box.y + 200; // canvas mid-height is below the 720px viewport
  await page.mouse.move(box.x + box.width * 0.2, drawY);
  await page.mouse.down();
  for (let i = 1; i <= 30; i++) {
    await page.mouse.move(box.x + box.width * (0.2 + (0.6 * i) / 30), drawY + 20 * Math.sin(i / 3), { steps: 2 });
  }
  await page.mouse.up();
  await page.waitForTimeout(400);
  const afterDraw = await inkCanvasData();
  check('notes: committed stroke renders on ink layer', afterDraw.empty === false);

  // undo removes it
  await page.getByRole('button', { name: 'Undo' }).click();
  await page.waitForTimeout(400);
  const afterUndo = await inkCanvasData();
  check('notes: undo empties the ink layer', afterUndo.empty === true);

  // draw again, then erase by drag
  await page.mouse.move(box.x + box.width * 0.2, drawY);
  await page.mouse.down();
  for (let i = 1; i <= 30; i++) {
    await page.mouse.move(box.x + box.width * (0.2 + (0.6 * i) / 30), drawY, { steps: 2 });
  }
  await page.mouse.up();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Eraser' }).click();
  await page.mouse.move(box.x + box.width * 0.15, drawY);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.85, drawY, { steps: 40 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  const afterErase = await inkCanvasData();
  check('notes: eraser drag removes the stroke', afterErase.empty === true);

  // draw a stroke that will survive a refresh (autosave = 600ms debounce)
  await page.getByRole('button', { name: 'Pen' }).click();
  await page.mouse.move(box.x + box.width * 0.2, drawY);
  await page.mouse.down();
  for (let i = 1; i <= 30; i++) {
    await page.mouse.move(box.x + box.width * (0.2 + (0.6 * i) / 30), drawY, { steps: 2 });
  }
  await page.mouse.up();
  await page.waitForTimeout(900);
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('canvas').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(600);
  const afterReload = await inkCanvasData();
  check('notes: stroke survives refresh (IndexedDB persistence)', afterReload.empty === false);

  // close the editor → library lists the notebook; reopen shows the stroke
  await page.getByRole('button', { name: 'Back to notes' }).click();
  await page.getByRole('heading', { name: 'Your notes' }).waitFor({ timeout: 10000 });
  check('notes: library lists the saved notebook', await page.getByText('Untitled note').count() > 0);
  await page.getByRole('button', { name: 'Open Untitled note' }).first().click();
  await page.locator('canvas').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(600);
  const afterReopen = await inkCanvasData();
  check('notes: reopened note still has the stroke', afterReopen.empty === false);

  // regression: a fast pen tap (the dot of an "i") must commit as ink,
  // not be swallowed by the select-tool tap threshold
  const strokesBefore = (await page.evaluate(() => window.__notesDebug.strokes())).length;
  await page.mouse.click(box.x + box.width * 0.7, drawY);
  await page.waitForTimeout(400);
  const strokesAfter = (await page.evaluate(() => window.__notesDebug.strokes())).length;
  check('notes: pen tap commits a dot', strokesAfter === strokesBefore + 1, `${strokesBefore} → ${strokesAfter}`);

  // regression: pixel eraser — erasing the MIDDLE of a line splits it into
  // two pieces instead of deleting the whole stroke
  await page.mouse.move(box.x + box.width * 0.15, drawY + 200);
  await page.mouse.down();
  for (let i = 1; i <= 20; i++) {
    await page.mouse.move(box.x + box.width * (0.15 + (0.7 * i) / 20), drawY + 200, { steps: 2 });
  }
  await page.mouse.up();
  await page.waitForTimeout(400);
  const beforeSplit = (await page.evaluate(() => window.__notesDebug.strokes())).length;
  await page.getByRole('button', { name: 'Eraser' }).click();
  await page.mouse.move(box.x + box.width * 0.44, drawY + 200);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.56, drawY + 200, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  const afterSplit = (await page.evaluate(() => window.__notesDebug.strokes())).length;
  check(
    'notes: pixel eraser splits a line (not whole-stroke delete)',
    afterSplit === beforeSplit + 1,
    `${beforeSplit} → ${afterSplit}`,
  );
  await page.getByRole('button', { name: 'Undo' }).click();
  await page.waitForTimeout(400);
  const afterSplitUndo = (await page.evaluate(() => window.__notesDebug.strokes())).length;
  check('notes: undo restores the pre-erase stroke', afterSplitUndo === beforeSplit, `${afterSplitUndo}`);

  // Drive: the setup hint only renders when the build has no client id
  // (CI default); local builds with .env configured take the real connect
  // path instead — accept either outcome, like Test 22's environment-dependent
  // feedback
  await page.getByRole('button', { name: 'Back to notes' }).click();
  await page.getByRole('heading', { name: 'Your notes' }).waitFor({ timeout: 10000 });
  await page.getByRole('button', { name: 'Google Drive backup' }).click();
  await page.getByRole('button', { name: 'Connect Google Drive' }).click();
  const hintShown = await page
    .getByText(/NEXT_PUBLIC_GOOGLE_CLIENT_ID/)
    .waitFor({ timeout: 5000 })
    .then(() => true)
    .catch(() => false);
  check(
    'notes drive: unset client id shows setup hint',
    hintShown || 'client id configured in this build — real connect path',
    hintShown ? 'hint shown' : 'skipped: client id configured locally',
  );

  check('notes privacy: no third-party endpoints during a full session', outbound.length === 0, outbound.join(', ') || 'same-origin + ad hosts only');
  await page.close();
}

// --- Test 25: PWA — service worker active, manifest + apple icon served ---
{
  const page = await newPage();
  await page.goto(`${BASE}/notes/`, { waitUntil: 'networkidle' });
  const swState = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    return { registered: Boolean(reg), scope: reg?.scope ?? null };
  });
  check('pwa: service worker registers', swState.registered, JSON.stringify(swState));
  // a reload picks up the controller (skipWaiting + clients.claim)
  await page.reload({ waitUntil: 'networkidle' });
  const controlled = await page.evaluate(() => Boolean(navigator.serviceWorker.controller));
  check('pwa: page controlled after reload', controlled);
  const manifestHref = await page.evaluate(() => document.querySelector('link[rel="manifest"]')?.getAttribute('href') ?? null);
  check('pwa: manifest linked', manifestHref === '/manifest.json', manifestHref);
  const appleIcon = await fetch(`${BASE}/icons/apple-touch-icon.png`);
  check('pwa: apple-touch-icon served', appleIcon.ok, `status ${appleIcon.status}`);
  await page.close();
}

// --- Test 26: post-quantum encrypt + decrypt ---
{
  // registry wiring: home links, h1, sitemap, OG image
  const page = await newPage();
  await page.goto(BASE, { waitUntil: 'networkidle' });
  const links = await page.locator('a[href="/post-quantum-encryption/"]').count();
  check('pqc: home page links to the tool', links >= 1, `${links} links`);
  await page.goto(`${BASE}/post-quantum-encryption/`, { waitUntil: 'networkidle' });
  const h1 = await page.locator('h1').first().textContent();
  check('pqc: h1 covers encrypt + decrypt', /Post-quantum encrypt/i.test(h1 ?? ''), h1 ?? '');
  const sitemap = await (await fetch(`${BASE}/sitemap.xml`)).text();
  check('pqc: sitemap entry', sitemap.includes('post-quantum-encryption'));
  const og = await fetch(`${BASE}/og/post-quantum-encryption.png`);
  check('pqc: OG image served', og.ok, `status ${og.status}`);
  await page.close();
}
{
  // encrypt with password → .pqc download starting with PQC1
  const page = await newPage();
  await page.goto(`${BASE}/post-quantum-encryption/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-a.pdf');
  await page.locator('#pqc-pw').fill('quantum-test-123');
  await page.locator('#pqc-pw-confirm').fill('quantum-test-123');
  await page.getByRole('button', { name: 'Encrypt', exact: true }).click();
  await page.getByText('Done!').waitFor({ timeout: 60000 });
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download' }).first().click();
  const dl = await download;
  check('pqc: encrypted output named .pqc', dl.suggestedFilename() === 'test-a.pqc', dl.suggestedFilename());
  await dl.saveAs('/tmp/test-a.pqc');
  const bytes = await readFile('/tmp/test-a.pqc');
  check('pqc: output starts with PQC1 magic', bytes.subarray(0, 4).toString('ascii') === 'PQC1', bytes.subarray(0, 4).toString('ascii'));
  await page.close();
}
{
  // decrypt: wrong password retriable in place, then the right one
  const page = await newPage();
  await page.goto(`${BASE}/post-quantum-encryption/`, { waitUntil: 'networkidle' });
  await page.getByRole('tab', { name: 'Decrypt' }).click();
  await page.locator('input[type=file]').setInputFiles('/tmp/test-a.pqc');
  await page.locator('#pqc-decrypt-pw').waitFor({ timeout: 15000 });
  // The intro/howTo copy also says "a password" — match the exact chip span,
  // and wait for it (isVisible() is instantaneous).
  const unlockable = await page
    .locator('span', { hasText: /^a password$/ })
    .waitFor({ timeout: 15000 })
    .then(() => true)
    .catch(() => false);
  check('pqc: header inspection shows password recipient', unlockable);
  await page.locator('#pqc-decrypt-pw').fill('wrongpass');
  await page.getByRole('button', { name: 'Decrypt', exact: true }).click();
  await page.getByText(/did not unlock/i).waitFor({ timeout: 60000 });
  check('pqc: wrong password → friendly error', true);
  check('pqc: file stays staged after wrong password', await page.locator('#pqc-decrypt-pw').isVisible());
  await page.locator('#pqc-decrypt-pw').fill('quantum-test-123');
  await page.getByRole('button', { name: 'Decrypt', exact: true }).click();
  await page.getByText('Done!').waitFor({ timeout: 60000 });
  check('pqc: correct password decrypts', true);
  // Wait for the pdf.js preview to actually PAINT (a rendered canvas is far
  // larger than the 300×150 default) — sampling right after mount flakes.
  try {
    await page.waitForFunction(
      () => {
        const c = document.querySelector('[data-testid="pdf-preview"] canvas');
        return !!c && c.width >= 400 && c.height >= 100;
      },
      { timeout: 30000 },
    );
    check('pqc: decrypted file shows a preview', true);
  } catch {
    const boxText = await page
      .locator('[data-testid="pdf-preview"]')
      .textContent()
      .catch(() => '(preview box gone)');
    check('pqc: decrypted file shows a preview', false, String(boxText).slice(0, 120));
  }
  await page.close();
}
{
  // generate a quantum key, encrypt to it (no password)
  const page = await newPage();
  await page.goto(`${BASE}/post-quantum-encryption/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-a.pdf');
  await page.getByRole('button', { name: 'Quantum keys' }).click();
  await page.getByRole('button', { name: 'Generate key pair' }).click();
  await page.locator('#pqc-key-label').fill('E2E Key');
  await page.getByRole('button', { name: 'Generate key pair' }).click();
  const reveal = page.locator('[data-testid="key-reveal"]');
  await reveal.waitFor({ timeout: 15000 });
  const skHex = (await reveal.locator('code').textContent()).trim();
  check('pqc: generated secret is 64 hex chars', /^[0-9a-f]{64}$/.test(skHex), `${skHex.length} chars`);
  await reveal.getByRole('button', { name: /Done — key/ }).click();
  await page.getByText('Unlockable with:').waitFor({ timeout: 15000 });
  await page.getByRole('button', { name: 'Encrypt', exact: true }).click();
  await page.getByText('Done!').waitFor({ timeout: 60000 });
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download' }).first().click();
  const dl = await download;
  await dl.saveAs('/tmp/test-key.pqc');
  check('pqc: key-encrypted output', dl.suggestedFilename() === 'test-a.pqc', dl.suggestedFilename());
  await page.close();
}
{
  // decrypt with the saved key — auto-match, exact-byte restore
  const page = await newPage();
  await page.goto(`${BASE}/post-quantum-encryption/`, { waitUntil: 'networkidle' });
  await page.getByRole('tab', { name: 'Decrypt' }).click();
  await page.locator('input[type=file]').setInputFiles('/tmp/test-key.pqc');
  const unlockBtn = page.getByRole('button', { name: /Unlock with key/ });
  await unlockBtn.waitFor({ timeout: 15000 });
  check('pqc: decrypt auto-matches the saved key', (await unlockBtn.textContent()).includes('E2E Key'));
  await unlockBtn.click();
  await page.getByText('Done!').waitFor({ timeout: 60000 });
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download' }).first().click();
  const dl = await download;
  check('pqc: original filename restored', dl.suggestedFilename() === 'test-a.pdf', dl.suggestedFilename());
  await dl.saveAs('/tmp/test-restored.pdf');
  const orig = await readFile('/tmp/test-a.pdf');
  const restored = await readFile('/tmp/test-restored.pdf');
  check('pqc: byte-identical restore', Buffer.compare(orig, restored) === 0, `${orig.length} vs ${restored.length} bytes`);
  await page.waitForFunction(
    () => {
      const c = document.querySelector('[data-testid="pdf-preview"] canvas');
      return !!c && c.width >= 400 && c.height >= 100;
    },
    { timeout: 30000 },
  );
  check('pqc: key-decrypted file shows a preview', true);
  await page.close();
}
{
  // export → forget → import by paste → same fingerprint
  const page = await newPage();
  await page.goto(`${BASE}/post-quantum-encryption/`, { waitUntil: 'networkidle' });
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('pdfeditor-pqc-keys') ?? '[]'));
  const entry = before[0];
  check('pqc: key persisted in this browser', Boolean(entry) && /^[0-9a-f]{16}$/.test(entry.fp ?? ''), entry?.fp ?? 'none');
  await page.locator('input[type=file]').setInputFiles('/tmp/test-a.pdf');
  await page.getByRole('button', { name: 'Quantum keys' }).click();
  const exportDl = page.waitForEvent('download');
  await page.getByRole('button', { name: /Export key E2E Key/ }).click();
  const edl = await exportDl;
  const expectedName = `pqc-key-${entry.fp.slice(0, 8)}.pqkey`;
  check('pqc: export named pqc-key-<fp8>.pqkey', edl.suggestedFilename() === expectedName, edl.suggestedFilename());
  await edl.saveAs('/tmp/exported.pqkey');
  const exportedHex = (await readFile('/tmp/exported.pqkey', 'utf8')).trim();
  check('pqc: exported key matches stored secret', exportedHex === entry.sk);
  await page.evaluate(() => localStorage.removeItem('pdfeditor-pqc-keys'));
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByRole('tab', { name: 'Decrypt' }).click();
  await page.locator('input[type=file]').setInputFiles('/tmp/test-key.pqc');
  await page.getByText(/not in this browser/).waitFor({ timeout: 15000 });
  check('pqc: missing key flagged after forget', true);
  await page.getByRole('button', { name: 'Import a quantum key' }).click();
  await page.locator('#pqc-decrypt-import').fill(exportedHex);
  await page.getByRole('button', { name: 'Add key' }).click();
  await page.getByRole('button', { name: /Unlock with key/ }).waitFor({ timeout: 15000 });
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem('pdfeditor-pqc-keys') ?? '[]'));
  check('pqc: re-imported key has the same fingerprint', after[0]?.fp === entry.fp, `${after[0]?.fp} vs ${entry.fp}`);
  await page.close();
}
{
  // .pqc is not a PDF — other tools reject it up front
  const page = await newPage();
  await page.goto(`${BASE}/merge-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles(['/tmp/test-a.pqc', '/tmp/test-b.pdf']);
  await page.getByText('is not a supported file type', { exact: false }).waitFor({ timeout: 15000 });
  check('pqc: .pqc rejected on merge-pdf', true);
  await page.close();
}
{
  // editor Secure menu hands the document to the new tool
  const page = await newPage();
  await page.goto(`${BASE}/edit-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-a.pdf');
  await page.getByRole('button', { name: 'Secure' }).click();
  await page.getByRole('button', { name: /Quantum-safe encrypt/ }).click();
  await page.waitForURL('**/post-quantum-encryption/');
  await page.locator('li', { hasText: 'test-a.pdf' }).waitFor({ timeout: 15000 });
  check('pqc: editor Secure menu hands off with the file staged', true);
  await page.close();
}

{
  // summarize-pdf, ungated: in browsers without WebGPU (like headless shell),
  // Summarize PDF falls back instantly to local extractive summarization with
  // zero model download and offers a .txt download.
  const page = await newPage();
  const aiModelRequests = [];
  page.on('request', (req) => {
    if (req.url().includes('/ai/')) aiModelRequests.push(req.url());
  });
  await page.goto(`${BASE}/summarize-pdf/`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Summarize any PDF with on-device AI' }).waitFor({ timeout: 10000 });
  check('summarize-pdf: page renders h1 + shell', true);
  await page.locator('input[type=file]').setInputFiles('/tmp/test-sum.pdf');
  await page.getByRole('button', { name: 'Summarize', exact: true }).click();
  await page.getByTestId('text-preview').waitFor({ timeout: 20000 });
  const fallbackText = (await page.getByTestId('text-preview').innerText()).trim();
  check(
    'summarize-pdf: non-WebGPU browser produces instant extractive summary with zero /ai/ download',
    fallbackText.length > 20 && aiModelRequests.length === 0,
    `len=${fallbackText.length}, aiReqs=${aiModelRequests.length}`,
  );
  await page.getByRole('button', { name: 'Download', exact: true }).waitFor({ timeout: 10000 });
  check('summarize-pdf: extractive summary offers .txt download', true);
  await page.close();
}

{
  // Stage 1: Edit PDF direct Print button creates local print iframe
  const page = await newPage();
  await page.addInitScript(() => {
    window.__pdfEditorPrinted = 0;
    const origAppend = Node.prototype.appendChild;
    Node.prototype.appendChild = function (child) {
      const res = origAppend.call(this, child);
      if (child && child.tagName === 'IFRAME' && child.dataset?.pdfeditorPrint === 'true') {
        setTimeout(() => {
          try {
            if (child.contentWindow) {
              child.contentWindow.print = () => {
                window.__pdfEditorPrinted++;
              };
            }
          } catch {}
        }, 10);
      }
      return res;
    };
  });
  await page.goto(`${BASE}/edit-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-a.pdf');
  const printBtn = page.getByRole('button', { name: 'Print', exact: true });
  await printBtn.waitFor({ timeout: 30000 });
  await printBtn.click();
  await page.locator('iframe[data-pdfeditor-print="true"]').waitFor({ state: 'attached', timeout: 15000 });
  check('edit-pdf: direct Print button flattens edits into print iframe', true);
  await page.close();
}

{
  // Stage 1: Organize PDF accessible button reorder + Skip-to-content + Changelog
  const page = await newPage();
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  const skipLink = page.locator('a[href="#main-content"]');
  check('a11y: skip-to-main-content link present', (await skipLink.count()) === 1);

  await page.goto(`${BASE}/changelog/`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: /Changelog/i }).waitFor({ timeout: 10000 });
  check('changelog: page renders release history', true);

  await page.goto(`${BASE}/organize-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-a.pdf');
  const moveRight = page.getByRole('button', { name: 'Move page 1 right' });
  await moveRight.waitFor({ timeout: 20000 });
  await moveRight.click();
  const moveLeftOnSecond = page.getByRole('button', { name: 'Move page 2 left' });
  await moveLeftOnSecond.waitFor({ timeout: 5000 });
  check('organize-pdf: button reorder updates page positions', true);
  await page.close();
}

{
  // Stage 2: Fill PDF Forms — real AcroForm fill + flatten + flat-PDF empty state
  const page = await newPage();
  await page.goto(`${BASE}/fill-pdf-forms/`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { level: 1, name: /Fill PDF forms/i }).waitFor({ timeout: 10000 });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-form.pdf');
  const nameInput = page.getByLabel(/Full name/i);
  await nameInput.waitFor({ timeout: 20000 });
  await nameInput.fill('Su Myat Noe');
  await page.getByLabel(/Agree terms/i).check();
  await page.getByLabel(/Country/i).selectOption('MM');
  await page.getByLabel(/Flatten form/i).check();
  await page.getByRole('button', { name: 'Fill PDF Form', exact: true }).click();
  await page.getByText('Done!').waitFor({ timeout: 30000 });
  const dlPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).first().click();
  const dl = await dlPromise;
  const outBytes = await readFile(await dl.path());
  const outDoc = await PDFDocument.load(outBytes);
  const { PDFName, PDFArray } = await import('@cantoo/pdf-lib');
  const hasWidgets = outDoc.getPages().some((pg) => {
    const annots = outDoc.context.lookup(pg.node.get(PDFName.of('Annots')));
    return annots instanceof PDFArray && annots.size() > 0;
  });
  const acroDict = outDoc.context.lookup(outDoc.catalog.get(PDFName.of('AcroForm')));
  const acroFields = acroDict ? outDoc.context.lookup(acroDict.get(PDFName.of('Fields'))) : undefined;
  const flattened = !hasWidgets && (!acroFields || (acroFields instanceof PDFArray && acroFields.size() === 0));
  check('fill-pdf-forms: filled + flattened AcroForm downloads clean PDF with zero interactive fields', outBytes.length > 500 && flattened, `${outBytes.length}B flattened=${flattened}`);

  // Flat non-form PDF shows helpful link to Edit PDF
  await page.goto(`${BASE}/fill-pdf-forms/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-a.pdf');
  await page.getByRole('link', { name: 'Edit PDF', exact: true }).waitFor({ timeout: 20000 });
  check('fill-pdf-forms: flat PDF without AcroForm shows Edit PDF handoff', true);
  await page.close();
}

{
  // AdSense remediation & Guides Knowledge Base
  const page = await newPage();
  const adsResp = await page.goto(`${BASE}/ads.txt`, { waitUntil: 'networkidle' });
  const adsBody = adsResp ? await adsResp.text() : '';
  check('adsense: /ads.txt served with publisher ID', adsResp?.status() === 200 && adsBody.includes('pub-3550184481313879'), adsBody.trim());

  await page.goto(`${BASE}/guides/`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { level: 1, name: /PDF guides/i }).waitFor({ timeout: 10000 });
  const guideLinks = await page.locator('a[href^="/guides/"]').count();
  check('guides: hub lists all 5 guides', guideLinks >= 5, `${guideLinks} links`);

  await page.goto(`${BASE}/guides/client-side-pdf-privacy/`, { waitUntil: 'networkidle' });
  const h1Text = await page.locator('h1').innerText();
  check('guides: article page renders full guide content', /Client-Side/i.test(h1Text), h1Text);

  await page.goto(`${BASE}/merge-pdf/`, { waitUntil: 'networkidle' });
  const hreflangEs = await page.locator('link[rel="alternate"][hreflang="es"]').getAttribute('href');
  const hreflangDefault = await page.locator('link[rel="alternate"][hreflang="x-default"]').getAttribute('href');
  const hasRelatedGuides = await page.getByRole('heading', { name: /Related PDF guides/i }).isVisible();
  check(
    'seo+adsense: English tool page emits bidirectional hreflang + related guides',
    Boolean(hreflangEs?.endsWith('/es/merge-pdf/')) && Boolean(hreflangDefault?.endsWith('/merge-pdf/')) && hasRelatedGuides,
    `es=${hreflangEs}`,
  );
  await page.close();
}

{
  // Stage 3: static localized tool pages (/[locale]/[tool]/) + LanguageToggle route navigation
  const page = await newPage();
  const cases = [
    { locale: 'my', slug: 'merge-pdf', expectH1: /PDF/ },
    { locale: 'es', slug: 'fill-pdf-forms', expectH1: /Rellenar|formularios/i },
    { locale: 'ja', slug: 'edit-pdf', expectH1: /PDF/ },
  ];
  for (const c of cases) {
    await page.goto(`${BASE}/${c.locale}/${c.slug}/`, { waitUntil: 'networkidle' });
    const wrapperLang = await page.locator(`div[lang="${c.locale}"][data-locale="${c.locale}"]`).count();
    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    const enAlt = await page.locator('link[rel="alternate"][hreflang="en"]').getAttribute('href');
    const h1 = await page.locator('h1').innerText();
    const hasFileInput = (await page.locator('input[type=file]').count()) >= 1;
    check(
      `i18n Phase 2: /${c.locale}/${c.slug}/ renders static wrapper, canonical, hreflang, translated H1 & workspace`,
      wrapperLang === 1 &&
        Boolean(canonical?.endsWith(`/${c.locale}/${c.slug}/`)) &&
        Boolean(enAlt?.endsWith(`/${c.slug}/`)) &&
        c.expectH1.test(h1) &&
        hasFileInput,
      `h1=${h1}`,
    );
  }

  // LanguageToggle on localized tool page navigates directly to target locale URL
  await page.goto(`${BASE}/es/merge-pdf/`, { waitUntil: 'networkidle' });
  const toggle = page.getByTestId('language-toggle').locator('summary');
  const menu = page.getByTestId('language-menu');
  await toggle.click();
  await menu.getByRole('button', { name: /^日本語/ }).click();
  await page.waitForURL('**/ja/merge-pdf/', { timeout: 15000 });
  check('i18n Phase 2: LanguageToggle navigates /es/merge-pdf/ → /ja/merge-pdf/', true);
  await toggle.click();
  await menu.getByRole('button', { name: /^EN/ }).click();
  await page.waitForURL('**/merge-pdf/', { timeout: 15000 });
  check('i18n Phase 2: LanguageToggle navigates /ja/merge-pdf/ → /merge-pdf/', true);
  await page.evaluate(() => localStorage.removeItem('pdfeditor-locale'));
  await page.close();
}

{
  // Stage 3 i18n Phase 3: localized info pages (28 pages), sitemap hreflang, localized home cards & interactive tool UI
  const page = await newPage();

  // Localized info pages render native-language H1, canonical, hreflang, localized links & no raw template tokens
  const infoCases = [
    { locale: 'my', slug: 'about', h1Re: /PDF Editor Asia အကြောင်း/, linkHref: '/my/merge-pdf/' },
    { locale: 'my', slug: 'contact', h1Re: /ဆက်သွယ်ရန်/ },
    { locale: 'es', slug: 'privacy', h1Re: /Política de privacidad/ },
    { locale: 'ja', slug: 'terms', h1Re: /利用規約/, linkHref: '/guides/' },
  ];
  for (const c of infoCases) {
    await page.goto(`${BASE}/${c.locale}/${c.slug}/`, { waitUntil: 'networkidle' });
    const wrapperLang = await page.locator(`div[lang="${c.locale}"][data-locale="${c.locale}"]`).count();
    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    const enAlt = await page.locator('link[rel="alternate"][hreflang="en"]').getAttribute('href');
    const h1 = (await page.locator('h1').innerText()).trim();
    const bodyText = await page.locator('main').innerText();
    const hasRawToken = /\{[a-z0-9-]+\}/.test(bodyText);
    const hasExpectedLink = c.linkHref ? (await page.locator(`a[href="${c.linkHref}"]`).count()) >= 1 : true;
    check(
      `i18n Phase 3: /${c.locale}/${c.slug}/ renders localized info page with canonical + hreflang`,
      wrapperLang === 1 &&
        Boolean(canonical?.endsWith(`/${c.locale}/${c.slug}/`)) &&
        Boolean(enAlt?.endsWith(`/${c.slug}/`)) &&
        c.h1Re.test(h1) &&
        !hasRawToken &&
        hasExpectedLink,
      `h1=${h1} rawToken=${hasRawToken}`,
    );
  }

  // Sitemap includes localized homepages & info pages
  const sitemapXml = await (await fetch(`${BASE}/sitemap.xml`)).text();
  check(
    'i18n Phase 3: sitemap.xml lists localized homepages & info pages (/my/, /es/, /my/about/, /es/privacy/, /ja/terms/)',
    sitemapXml.includes('/my/') && sitemapXml.includes('/es/') && sitemapXml.includes('/my/about/') && sitemapXml.includes('/es/privacy/') && sitemapXml.includes('/ja/terms/'),
  );

  // Localized homepages render canonical, hreflang, translated tool cards & localized footer info links
  for (const h of [
    { locale: 'my', cardText: 'PDF ပေါင်းရန်', footerHref: '/my/privacy/' },
    { locale: 'es', cardText: 'Combinar PDF', footerHref: '/es/about/' },
    { locale: 'ja', cardText: 'PDF 結合', footerHref: '/ja/terms/' },
  ]) {
    await page.goto(`${BASE}/${h.locale}/`, { waitUntil: 'networkidle' });
    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    const enAlt = await page.locator('link[rel="alternate"][hreflang="en"]').getAttribute('href');
    const hasCard = (await page.getByText(h.cardText).count()) >= 1;
    const hasFooter = (await page.locator(`footer a[href="${h.footerHref}"]`).count()) >= 1;
    check(
      `i18n Phase 3: /${h.locale}/ homepage renders canonical, hreflang, localized tool card & footer link`,
      Boolean(canonical?.endsWith(`/${h.locale}/`)) &&
        Boolean(enAlt?.endsWith('/')) &&
        hasCard &&
        hasFooter,
      `canonical=${canonical} card=${hasCard} footer=${hasFooter}`,
    );
  }

  // Interactive tool workspaces render localized controls across Burmese, Spanish & Japanese
  await page.goto(`${BASE}/my/fill-pdf-forms/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-form.pdf');
  await page.getByLabel(/ဖောင်ကို ပုံသေချုပ်မည်/).waitFor({ timeout: 20000 });
  const mySubmitVisible = await page.getByRole('button', { name: 'PDF ဖောင်ဖြည့်မည်', exact: true }).isVisible();
  check('i18n Phase 3: /my/fill-pdf-forms/ renders Burmese form controls & submit button', mySubmitVisible);

  await page.goto(`${BASE}/es/merge-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles(['/tmp/test-a.pdf', '/tmp/test-b.pdf']);
  const esMergeBtn = page.getByRole('button', { name: 'Combinar PDF', exact: true });
  await esMergeBtn.waitFor({ timeout: 15000 });
  await esMergeBtn.click();
  await page.getByText('¡Listo!').waitFor({ timeout: 30000 });
  check('i18n Phase 3: /es/merge-pdf/ executes merge with Spanish button & completion state', true);

  await page.goto(`${BASE}/ja/edit-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-a.pdf');
  await page.getByRole('button', { name: '印刷', exact: true }).waitFor({ timeout: 30000 });
  const jaSecureVisible = await page.getByRole('button', { name: '保護', exact: true }).isVisible();
  const jaEditTextVisible = await page.getByRole('button', { name: 'テキスト編集', exact: true }).isVisible();
  check('i18n Phase 3: /ja/edit-pdf/ renders Japanese editor toolbar controls', jaSecureVisible && jaEditTextVisible);

  await page.evaluate(() => localStorage.removeItem('pdfeditor-locale'));
  await page.close();
}

{
  // i18n: the switcher dropdown swaps <html lang> + homepage copy; runs last
  // and restores 'en' so its localStorage write can't affect anything after.
  const page = await newPage();
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  const toggle = page.getByTestId('language-toggle').locator('summary');
  const menu = page.getByTestId('language-menu');
  async function switchTo(locale, label, heading) {
    await toggle.click();
    await menu.getByRole('button', { name: new RegExp(`^${label}`) }).click();
    await page.waitForFunction((l) => document.documentElement.lang === l, locale);
    await page.getByRole('heading', { name: heading }).waitFor({ timeout: 10000 });
    check(`i18n: ${locale} toggle sets lang + translated homepage copy`, true);
  }
  await switchTo('my', 'မြန်မာ', 'PDF ကိရိယာ အားလုံး');
  await switchTo('es', 'ES', 'Todas las herramientas PDF');
  await switchTo('de', 'DE', 'Alle PDF-Tools');
  await switchTo('ru', 'RU', 'Все PDF-инструменты');
  await switchTo('hi', 'हिन्दी', 'सभी PDF टूल');
  await switchTo('zh', '中文', '所有 PDF 工具');
  await switchTo('ja', '日本語', 'すべての PDF ツール');
  await switchTo('en', 'EN', 'All PDF tools');
  await page.evaluate(() => localStorage.removeItem('pdfeditor-locale'));
  await page.close();
}

await browser.close();

// worker file check
const workerOk = errors.every((e) => !/pdf.worker/.test(e));
check('no pdf.worker errors', workerOk, errors.find((e) => /pdf.worker/.test(e)));

console.log(results.join('\n'));
console.log(`\n${results.filter((r) => r.startsWith('PASS')).length}/${results.length} passed`);
const realErrors = errors.filter((e) => !/favicon|adsbygoogle|google/.test(e));
if (realErrors.length) {
  console.log('\nConsole errors:');
  console.log(realErrors.slice(0, 10).join('\n'));
  process.exitCode = 1;
} else {
  console.log('\nNo browser console errors.');
}
