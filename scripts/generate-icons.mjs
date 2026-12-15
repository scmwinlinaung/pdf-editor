// One-off PWA icon generation from the site logo design (Logo.tsx):
// red square + white document + "PDF". Output committed to public/icons/
// (like public/og/) — rerun only when the brand changes.
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

/** Document glyph centred in a 32×32 box, scaled to `scale` for maskable. */
const iconSvg = (maskable = false) => {
  const s = maskable ? 0.7 : 1; // maskable artwork stays in the inner 80%
  const doc = `M${10 * s + (1 - s) * 16} ${7 * s + (1 - s) * 16}h${8 * s}l${5 * s} ${5 * s}v${13 * s}a1.5 1.5 0 0 1 -1.5 ${1.5 * s}h-${11.5 * s}A1.5 1.5 0 0 1 ${8.5 * s + (1 - s) * 16} ${25 * s + (1 - s) * 16}V${8.5 * s + (1 - s) * 16}A1.5 1.5 0 0 1 ${10 * s + (1 - s) * 16} ${7 * s + (1 - s) * 16}Z`;
  return `<svg width="512" height="512" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect width="32" height="32" fill="#dc2626"/>
  ${maskable ? '' : '<rect width="32" height="32" rx="8" fill="#dc2626"/>'}
  <path d="${doc}" fill="#ffffff" fill-opacity="0.95"/>
  <path d="M${18 * s + (1 - s) * 16} ${7 * s + (1 - s) * 16}v${4.2 * s}c0 ${0.44 * s} ${0.36 * s} ${0.8 * s} ${0.8 * s} ${0.8 * s}h${4.2 * s}L${18 * s + (1 - s) * 16} ${7 * s + (1 - s) * 16}Z" fill="#fecaca"/>
  <text x="16" y="${22.5 * s + (1 - s) * 16 + 1}" text-anchor="middle" font-size="${6.3 * s}" font-weight="700" fill="#b91c1c" font-family="Inter, system-ui, sans-serif">PDF</text>
</svg>`;
};

await mkdir('public/icons', { recursive: true });
const plain = Buffer.from(iconSvg(false));
const maskable = Buffer.from(iconSvg(true));
await sharp(plain).resize(192, 192).png().toFile('public/icons/icon-192.png');
await sharp(plain).resize(512, 512).png().toFile('public/icons/icon-512.png');
await sharp(maskable).resize(512, 512).png().toFile('public/icons/maskable-512.png');
await sharp(plain).resize(180, 180).png().toFile('public/icons/apple-touch-icon.png');
console.log('public/icons/ generated');
