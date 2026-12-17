// Records the notes editor for the MARKETING.md §11/§12 posts:
// handwriting → typed text → handwriting search → on-device AI summary
// (extractive "Key lines" — instant, deterministic, no model download).
// Output: docs/notes-demo.gif (ffmpeg two-pass palette, same look as the
// ink-engine demo.gif). Run: node scripts/make-notes-gif.mjs  (requires serve out -l 4173 up)

import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const BASE = 'http://localhost:4173';
const OUT = 'docs/notes-demo.gif';
const VIDEO_DIR = '/tmp/notes-gif';
mkdirSync(VIDEO_DIR, { recursive: true });
mkdirSync('docs', { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 960, height: 720 },
  deviceScaleFactor: 2,
  recordVideo: { dir: VIDEO_DIR, size: { width: 960, height: 720 } },
});
// pre-accept consent so the banner neither blocks clicks nor appears in the GIF
await context.addInitScript(() => {
  localStorage.setItem(
    'pdfeditor-consent',
    JSON.stringify({ personalizedAds: true, analytics: true, ts: Date.now(), version: 2 }),
  );
});
const page = await context.newPage();
await page.goto(`${BASE}/notes/`, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: 'New note' }).first().click();
await page.locator('canvas').first().waitFor({ timeout: 15000 });
await page.waitForTimeout(600);
const box = await (async () => {
  let prev = null;
  for (let i = 0; i < 40; i += 1) {
    const b = await page.locator('canvas').first().boundingBox();
    if (b && prev && Math.abs(b.width - prev.width) < 1 && Math.abs(b.height - prev.height) < 1) return b;
    prev = b;
    await page.waitForTimeout(250);
  }
  return prev;
})();

// wobbly stroke helper (handwriting feel)
async function draw(x0f, y0f, x1f, y1f, wobble = 5, steps = 26) {
  await page.mouse.move(box.x + box.width * x0f, box.y + box.height * y0f);
  await page.mouse.down();
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const x = box.x + box.width * (x0f + (x1f - x0f) * t);
    const y = box.y + box.height * (y0f + (y1f - y0f) * t) + Math.sin(t * Math.PI * 3) * wobble;
    await page.mouse.move(x, y, { steps: 2 });
  }
  await page.mouse.up();
  await page.waitForTimeout(200);
}

// beat 1 — handwriting (thicker nib, compact "Hello"-ish scribble). The paper
// is a full A4 page (~824×1165 css px) inside a 720px viewport: only the top
// ~576px is visible, so keep every on-screen action in the top half.
await page.getByRole('button', { name: 'Width 0.008' }).click();
await draw(0.14, 0.05, 0.17, 0.20, 3, 16); // l
await draw(0.19, 0.09, 0.26, 0.09, 6, 20); // e
await draw(0.28, 0.05, 0.28, 0.20, 2, 12); // l
await draw(0.30, 0.05, 0.38, 0.11, 4, 18); // o top
await draw(0.38, 0.11, 0.30, 0.20, 4, 18); // o bottom
await draw(0.42, 0.20, 0.47, 0.06, 5, 18); // flourish up
await page.waitForTimeout(600);

// beat 2 — typed text (keystroke-by-keystroke for the GIF). One line of ~48
// chars: tesseract re-reads it back EXACTLY during the OCR pass, so the
// summarizer's exact-match dedupe drops the duplicate and Key lines stay
// clean. Absolute +380px from the paper top — fractions of box.height run
// off the visible page.
await page.getByRole('button', { name: 'Text', exact: true }).click();
await page.mouse.click(box.x + box.width * 0.15, box.y + 380);
const textarea = page.locator('textarea');
await textarea.waitFor({ timeout: 5000 });
await textarea.pressSequentially('Ship the launch on Friday. Demo video is ready.', {
  delay: 45,
});
await page.waitForTimeout(300);
await page.getByLabel('Note name').click(); // blur commits
await page.waitForTimeout(500);

// beat 3 — handwriting search: query → Page 1 hit → jump (panel closes)
await page.getByRole('button', { name: 'Search note' }).click();
await page.getByLabel('Search text').pressSequentially('launch', { delay: 110 });
await page.waitForTimeout(300);
await page.getByRole('button', { name: 'Search', exact: true }).click();
await page.getByText('Page 1', { exact: true }).waitFor({ timeout: 15000 });
await page.waitForTimeout(900); // let the viewer read the hit
await page.getByRole('button', { name: 'Jump to page 1' }).click();
await page.getByLabel('Search text').waitFor({ state: 'detached', timeout: 5000 });
await page.waitForTimeout(500);

// beat 4 — on-device AI summary: OCR the handwriting, then Key lines
await page.getByRole('button', { name: 'Summarize note' }).click();
await page.getByRole('button', { name: 'Summarize', exact: true }).click();
// shows "Reading handwriting… 1/1" (tesseract OCR pass) then the result
await page.getByText('Key lines', { exact: true }).waitFor({ timeout: 45000 });
await page.waitForTimeout(2500); // hold the result on screen

const video = page.video();
await page.close();
const saved = '/tmp/notes-gif/notes-final.webm';
await video.saveAs(saved);
await context.close();
await browser.close();

// two-pass palette GIF: 15 fps, 720px wide, Bayer dither (crisp UI edges)
execSync(
  `ffmpeg -y -i ${saved} -vf "fps=15,scale=720:-2:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=128[p];[s1][p]paletteuse=dither=bayer:bayer_scale=4" ${OUT}`,
  { stdio: 'pipe' },
);
console.log(`GIF written: ${OUT}`);
