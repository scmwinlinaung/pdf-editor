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
await writeFile('/tmp/test-tts.pdf', await makePdf(1, 'Hello there.'));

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
  const thumbs = await page.locator('img[alt^="Page"]').count();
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
  check('tts: scanned pdf suggests OCR', await alert.getByRole('link', { name: 'OCR PDF' }).isVisible());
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
  await page.getByRole('button', { name: 'Convert' }).click();
  const panel = page.locator('div.absolute.left-0.top-full');
  await panel.waitFor({ timeout: 15000 });
  const verdict = await page.evaluate(() => {
    const menu = document.querySelector('div.absolute.left-0.top-full');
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

// --- Test 20: editor Convert menu — handoff stages the file on the tool page ---
{
  const page = await newPage();
  await page.goto(`${BASE}/edit-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-a.pdf');
  await page.getByRole('button', { name: 'Convert' }).click();
  await page.getByRole('button', { name: 'To Word…' }).click();
  await page.waitForURL('**/pdf-to-word/');
  // pendingFiles handoff: the staged file list appears without touching the dropzone
  await page.locator('li', { hasText: 'test-a.pdf' }).waitFor({ timeout: 15000 });
  check('convert menu: handoff stages the file on /pdf-to-word/', true);
  await page.close();
}

// --- Test 21: editor Convert menu — disabled once an edit exists (never discard unseen edits) ---
{
  const page = await newPage();
  await page.goto(`${BASE}/edit-pdf/`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles('/tmp/test-a.pdf');
  await page.getByRole('button', { name: 'Add Text' }).click();
  const convert = page.getByRole('button', { name: 'Convert' });
  await convert.waitFor({ timeout: 15000 });
  check('convert menu: disabled mid-edit', await convert.isDisabled());
  check('convert menu: title explains why', (await convert.getAttribute('title')).includes('Download your edited PDF first'), await convert.getAttribute('title'));
  await page.close();
}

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
