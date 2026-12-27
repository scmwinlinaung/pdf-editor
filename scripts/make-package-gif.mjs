// Records the notes editor for the @winlinaung/ink-engine README GIF:
// handwriting → ruler straightedge (wobbly line snaps straight) → custom
// color pick (rainbow dot → violet ink) → pixel eraser.
// Output: packages/ink-engine/docs/demo.gif (ffmpeg two-pass palette).
// Run: node scripts/make-package-gif.mjs   (requires serve out -l 4173 up)

import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const BASE = 'http://localhost:4173';
const OUT = 'packages/ink-engine/docs/demo.gif';
const VIDEO_DIR = '/tmp/pkg-gif';
mkdirSync(VIDEO_DIR, { recursive: true });
mkdirSync('packages/ink-engine/docs', { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 960, height: 900 },
  deviceScaleFactor: 2,
  recordVideo: { dir: VIDEO_DIR, size: { width: 960, height: 900 } },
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
  // canvasBox-style: poll for a stable bounding box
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
  await page.waitForTimeout(250);
}

// beat 1 — handwriting (thicker nib, a few expressive strokes)
await page.getByRole('button', { name: 'Width 0.008' }).click();
await draw(0.16, 0.28, 0.20, 0.44, 3, 16); // l
await draw(0.22, 0.32, 0.31, 0.32, 6, 20); // e
await draw(0.33, 0.28, 0.33, 0.44, 2, 12); // l
await draw(0.35, 0.28, 0.45, 0.34, 4, 18); // o top
await draw(0.45, 0.34, 0.35, 0.44, 4, 18); // o bottom
await draw(0.50, 0.44, 0.56, 0.28, 5, 18); // flourish up
await page.waitForTimeout(700);

// beat 2 — ruler: toolbar toggle on → wobbly line snaps straight
await page.getByRole('button', { name: 'Ruler', exact: true }).click();
await page.waitForTimeout(500);
// ruler sits at center (0.3, 0.35), horizontal, half-width 0.25 — draw along it
const edgeY = box.y + box.height * 0.35 - 17;
await page.mouse.move(box.x + box.width * 0.16, edgeY + 3);
await page.mouse.down();
for (let i = 1; i <= 30; i += 1) {
  const t = i / 30;
  const x = box.x + box.width * (0.16 + 0.42 * t);
  await page.mouse.move(x, edgeY + Math.sin(t * Math.PI * 4) * 6, { steps: 2 });
}
await page.mouse.up();
await page.waitForTimeout(700);

// beat 3 — custom color: set violet through the hidden color input (the
// native picker popup must NOT be opened — headless Chromium renders it
// invisibly and it swallows every later mouse event), then draw in the new
// ink; the width dots recolor too and the rainbow dot stays in view
await page.getByRole('button', { name: 'Ruler', exact: true }).click(); // ruler off
await page.evaluate(() => {
  const input = document.querySelector('input[type=color]');
  // React's value tracker dedupes direct .value writes — go through the
  // native setter, then fire both events React may listen for
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  setter.call(input, '#7c3aed');
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
});
await page.waitForTimeout(600);
await draw(0.14, 0.55, 0.36, 0.60, 6, 22); // violet flourish
await draw(0.40, 0.60, 0.58, 0.55, 5, 18);
await page.waitForTimeout(700);

// beat 4 — pixel eraser splits the squiggle
await page.getByRole('button', { name: 'Eraser' }).click();
await page.mouse.move(box.x + box.width * 0.26, box.y + box.height * 0.34);
await page.mouse.down();
await page.mouse.move(box.x + box.width * 0.30, box.y + box.height * 0.36, { steps: 12 });
await page.mouse.up();
await page.waitForTimeout(800);

const video = page.video();
await page.close();
const saved = `/tmp/pkg-gif/demo-final.webm`;
await video.saveAs(saved);
await context.close();
await browser.close();

// two-pass palette GIF: 15 fps, 720px wide, Bayer dither (crisp UI edges)
execSync(
  `ffmpeg -y -i ${saved} -vf "fps=15,scale=720:-2:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=128[p];[s1][p]paletteuse=dither=bayer:bayer_scale=4" ${OUT}`,
  { stdio: 'pipe' },
);
console.log(`GIF written: ${OUT}`);
