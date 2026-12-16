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

## Google AdSense setup (account: winlinaung2813@gmail.com)

The site renders **zero ad code** until the env vars below are set — safe for
the pre-approval review.

### Step by step

1. **Sign up** at <https://adsense.google.com> with winlinaung2813@gmail.com.
2. **Add site** `pdfeditor.asia`. Google gives you a verification snippet — the
   loader script in this repo doubles as verification once your publisher ID is
   in the env (see below). Deploy, then click *Verify* in AdSense.
3. **Get approved.** Reviewers check: real content on every page (already done —
   each tool page has unique copy + FAQ), privacy policy, terms, about, contact
   (all present), and `ads.txt` (auto-generated). Approval for new sites takes
   days to a few weeks.
4. **After approval:**
   - Copy your **publisher ID** (`ca-pub-XXXXXXXXXXXXXXXX`) from AdSense →
     Account → Settings → Account information.
   - Create **ad units** (display ads): header/leaderboard, in-content,
     footer, sidebar rectangle. Copy each numeric **slot ID**.
   - Set the env vars below in Cloudflare Pages → Settings → Environment
     variables (Production **and** Preview), then redeploy.

### Environment variables

```sh
NEXT_PUBLIC_SITE_URL=https://pdfeditor.asia
NEXT_PUBLIC_ADSENSE_CLIENT=ca-pub-XXXXXXXXXXXXXXXX   # your publisher ID
NEXT_PUBLIC_ADSENSE_SLOT_HEADER=1234567890           # from ad units
NEXT_PUBLIC_ADSENSE_SLOT_INCONTENT=1234567890
NEXT_PUBLIC_ADSENSE_SLOT_FOOTER=1234567890
NEXT_PUBLIC_ADSENSE_SLOT_SIDEBAR=1234567890
# optional dev helper: shows grey "ad slot" boxes when IDs are unset
NEXT_PUBLIC_AD_DEBUG=0
```

To preview ad layout locally before approval: `.env.local` with
`NEXT_PUBLIC_ADSENSE_CLIENT=dummy` + `NEXT_PUBLIC_AD_DEBUG=1` — slots render as
outlined placeholders (no real ads, no policy risk).

### Consent (GDPR)

A lightweight consent banner (Accept / Reject / Manage) is built in, wired to
Google **Consent Mode v2**: defaults are `denied`, choices persist 180 days in
localStorage. EEA/UK visitors who decline still get **non-personalized** ads
(compliant). If you later want *personalized* EEA ads, Google requires a
certified IAB TCF CMP — swap `ConsentBanner`/`src/lib/consent.ts` for
CookieYes or Funding Choices (single-component seam).

### ads.txt

Generated at build from `NEXT_PUBLIC_ADSENSE_CLIENT` → `out/ads.txt`. Verify
`https://pdfeditor.asia/ads.txt` after the first production deploy.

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
