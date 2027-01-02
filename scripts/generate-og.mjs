// One-off generator for branded OG images (run: npm run og).
// sharp renders the SVG at build time; output is committed to public/og/.
import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';

const svg = (title, sub) => `<svg width='1200' height='630' xmlns='http://www.w3.org/2000/svg'>
  <defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'>
    <stop offset='0%' stop-color='#fef2f2'/><stop offset='100%' stop-color='#fee2e2'/>
  </linearGradient></defs>
  <rect width='1200' height='630' fill='url(#g)'/>
  <rect x='80' y='100' width='120' height='120' rx='28' fill='#dc2626'/>
  <text x='140' y='178' text-anchor='middle' font-family='Helvetica' font-size='42' font-weight='bold' fill='white'>PDF</text>
  <text x='80' y='330' font-family='Helvetica' font-size='64' font-weight='bold' fill='#0f172a'>${title}</text>
  <text x='80' y='400' font-family='Helvetica' font-size='30' fill='#475569'>${sub}</text>
  <text x='80' y='560' font-family='Helvetica' font-size='26' fill='#dc2626' font-weight='bold'>pdfeditor.asia — free · private · no signup</text>
</svg>`;

const tools = {
  default: [
    'Free Online PDF Tools',
    'Merge, split, compress, convert, sign, edit and protect PDFs — right in your browser.',
  ],
  'merge-pdf': ['Merge PDF', 'Combine multiple PDFs into one document'],
  'split-pdf': ['Split PDF', 'Extract pages or split every page'],
  'organize-pdf': ['Organize PDF', 'Reorder, rotate and delete pages'],
  'compress-pdf': ['Compress PDF', 'Shrink file size, keep quality'],
  'pdf-to-jpg': ['PDF to JPG', 'Turn every page into an image'],
  'pdf-to-word': ['PDF to Word', 'Editable DOCX from any text PDF'],
  'pdf-to-excel': ['PDF to Excel', 'Tables and rows into a clean XLSX'],
  'jpg-to-pdf': ['JPG to PDF', 'Combine images into one PDF'],
  'ocr-pdf': ['OCR PDF', 'Make scanned PDFs searchable'],
  'protect-pdf': ['Protect PDF', 'Secure your PDF with AES-256 — free'],
  'unlock-pdf': ['Unlock PDF', 'Remove a password you know'],
  'post-quantum-encryption': ['Post-Quantum Encrypt', 'Quantum-safe PDF encryption and decryption'],
  'sign-pdf': ['Sign PDF', 'Draw or type your signature'],
  'edit-pdf': ['Edit PDF', 'Secure PDF editing — no upload needed'],
  'fill-pdf-forms': ['Fill PDF Forms', 'Fill text fields, checkboxes and dropdowns — free, private'],
  'watermark-pdf': ['Watermark PDF', 'Stamp text across your pages'],
  'page-numbers': ['Page Numbers', 'Custom format, position and range'],
  'pdf-to-speech': ['PDF to Voice', 'Turn any PDF into natural MP3 speech'],
  'speech-to-pdf': ['Voice to PDF', 'Transcribe speech and audio into documents'],
  'summarize-pdf': ['Summarize PDF', 'On-device AI summary — private, multilingual'],
  notes: ['Handwritten Notes', 'Notability-style ink, PDF annotation and synced audio — in your browser'],
};

await mkdir('public/og', { recursive: true });
for (const [slug, [title, sub]] of Object.entries(tools)) {
  await sharp(Buffer.from(svg(title, sub))).png().toFile(`public/og/${slug}.png`);
  console.log(`public/og/${slug}.png`);
}
