# PDF Editor Asia — pdfeditor.asia

Free online PDF toolkit. **Every tool runs 100% in the browser** — files are
never uploaded, stored, or seen by any server. Monetized with Google AdSense.

**Edit and master your PDFs — easily, quickly, securely.**

## Tools (15)

Merge · Split · Organize pages · Compress · PDF→JPG/PNG · JPG/PNG→PDF ·
OCR (scanned → searchable) · PDF→Speech (MP3, in-browser AI voices) · Speech→PDF (Whisper transcript) ·
Protect (password) · Unlock (remove known password) · Sign · Edit (text &
images) · Watermark · Page numbers

## Stack

- Next.js 15.5 (App Router, TypeScript) with `output: 'export'` — pure static site
- `@cantoo/pdf-lib` (MIT) — all PDF writing incl. AES-256 encryption/decryption
- `pdfjs-dist` — rendering (thumbnails, rasterize, editor canvas); worker self-hosted
- `@huggingface/transformers` + `phonemizer` — self-hosted Kokoro-82M TTS (vendored engine in `src/lib/tts/`)
- Tailwind CSS v4 · lucide-react icons · jszip for multi-file downloads

## Develop

```bash
npm install
npm run dev          # http://localhost:3000
npm run build        # static export → out/
npm run serve        # serve out/ locally (test the REAL exported site)
npm test             # headless smoke tests of the PDF engines (tsx)
npm run og           # regenerate social OG images (sharp)
```

Node ≥ 22.13 required (pdfjs-dist v6). Deploy target: any static host.

## Deploy (Cloudflare Pages — recommended, free)

1. Push this repo to GitHub.
2. Cloudflare Dashboard → Workers & Pages → Create → Pages → connect the repo.
3. Build settings: **build command** `npm run build`, **output directory** `out`,
   environment variable `NODE_VERSION=22` (and `NODE_OPTIONS` unset).
4. Add custom domain `pdfeditor.asia` (apex) + `www` redirect → SSL is automatic.
5. Later commits to `main` auto-deploy.

Netlify/GitHub Pages work too (output dir `out/`; GitHub Pages needs basePath —
prefer a root domain).

## Architecture notes

- `src/lib/tools.ts` — registry: single source for slugs, SEO copy, FAQs,
  categories. Header/footer/homepage/sitemap/metadata/JSON-LD all derive from it.
  Adding a tool = one registry entry + one page folder under `src/app/(tools)/`.
- `useFileTool` + `ToolWorkflow` — shared dropzone→options→progress→download
  state machine and UI used by every tool page.
- `src/components/editor/PdfEditor` — shared engine behind Sign and Edit:
  pdf.js page canvas + draggable overlay items, burned into the PDF via
  `src/lib/tools/annotate.ts` on download.
- `src/lib/pdf/pdfLib.ts` — lazy gateway to @cantoo/pdf-lib with encryption
  probing and **stale-encryption-leftover stripping** (see
  `stripEncryptionLeftovers` — required for correct unlock output).
- All PDF libraries are lazy-loaded per interaction; initial JS ≈ 103 kB.

## Privacy claim (the selling point)

"No upload" is architectural: there is no backend, no API routes, no analytics
on file contents. The pdf.js worker is served from the same origin. You can
verify with DevTools → Network while processing a file: no outbound requests
carry document data.

## Handwritten Notes (`/notes/`)

A standalone Notability-style notes app inside this repo — deliberately **not**
part of the PDF tools registry (`tools.ts` untouched; own `(notes)` route group,
own header/footer links). Ink engine (`src/lib/ink/`): canvas-layered rendering,
Apple Pencil pressure + coalesced events, palm rejection, stroke prediction.
Notes persist in IndexedDB (`pdfeditor-notes`). Features: PDF underlays
(pdfjs), audio recordings synced to strokes (tap a stroke → replay from that
moment), text boxes, shapes, best-effort handwriting search (tesseract,
on-demand), export-to-PDF, backup ZIP (restore + iCloud path via the download
picker), and opt-in Google Drive backup (`NEXT_PUBLIC_GOOGLE_CLIENT_ID`;
least-privilege `drive.file` scope, tokens in memory only, visible
`pdfeditor-notes/` folder in the user's Drive). Tests: `scripts/smoke.mjs`
§34–41 (engine math, model, audio clock, export burn, bundle round-trip,
sync decisions) and `scripts/browser-test.mjs` Tests 22b–23 (draw/persist,
import, audio, export, privacy).

## Packages

- [`packages/ink-engine`](./packages/ink-engine) — `@winlinaung/ink-engine`, the notes
  ink/document engine (DOM-free core, React editor surface, PDF export), published to npm.
  The notes app imports the package by name, so app and package never diverge; `npm test`
  at the repo root gates both.
- [`packages/pdf-toolkit`](./packages/pdf-toolkit) — `@winlinaung/pdf-toolkit`, all 15 PDF
  tool engines (merge, split, organize, compress, OCR, protect, unlock, TTS, ASR, …)
  extracted verbatim from `src/lib/`; the website imports it through thin re-export shims
  so behavior cannot drift. Publishes on main-branch pushes touching `packages/pdf-toolkit/**`.
- [`packages/pdf_toolkit`](./packages/pdf_toolkit) — `pdf_toolkit`, a pure-Dart port of the
  core document ops (merge, split, organize, JPEG→PDF, page numbers, watermark) with its own
  byte-level parser (classic xref, xref streams, object streams) and classic-xref writer;
  `dart test` round-trips every op and `scripts/cross-check-dart.mjs` validates outputs
  against pdf-lib + pdfjs. Notes are intentionally out of scope.
