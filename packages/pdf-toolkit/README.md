# @winlinaung/pdf-toolkit

**The client-side PDF engine behind [pdfeditor.asia](https://pdfeditor.asia) — now yours.**
17 tool engines covering the full PDF workflow: organize (merge / split / rearrange /
rotate), optimize (compress), edit (annotate, redact, page numbers, watermark), secure
(protect / unlock), convert (PDF ⇄ images, PDF → Word / Excel, PDF ⇄ speech, OCR), plus
post-quantum whole-file encryption (`.pqc`) and the shared pdf-lib/pdf.js plumbing
underneath. Every byte stays on the user's device — no uploads, no server, no CDN.

Same engines, same code paths, same tests as the website: this package is extracted
verbatim from pdfeditor.asia's `src/lib`, and the site imports it as a workspace
dependency, so app and package can never diverge.

## Entry points

| Import | Contents | Environment |
|---|---|---|
| `@winlinaung/pdf-toolkit/engines` | All 17 tool engines + their option/result types | Node (subset, see matrix) / Browser |
| `@winlinaung/pdf-toolkit/core` | pdf-lib & pdf.js lazy gateways (`loadPdf`, `probePdf`), fonts, page ranges, text layout, xlsx writer, asset config, file helpers | **Any** — DOM-free, Node-safe |
| `@winlinaung/pdf-toolkit/crypto` | Post-quantum encryption: `.pqc` envelope (X-Wing/ML-KEM-768 keys + password recipients, AES-256-GCM), `encryptPqc`/`decryptPqc` engines, key helpers | **Any** — Node ≥20.19 (global WebCrypto) / Browser |
| `@winlinaung/pdf-toolkit/render` | Canvas page rendering (`renderPageToBlob`) | Browser |
| `@winlinaung/pdf-toolkit/speech` | Kokoro TTS + Whisper ASR (transformers.js), mp3 encoding, transcript PDF | Browser |
| `@winlinaung/pdf-toolkit` | Convenience: engines + core + contract types + errors | Any |

## The engine contract

Every engine is one function: `(ctx: ToolContext) => Promise<OutputFile[]>`

```ts
interface ToolContext {
  files: File[];                      // input files (Blob-compatible)
  options: Record<string, unknown>;   // tool options (see each engine's *Options type)
  report: (p: Progress) => void;      // progress 0–100 + label
  signal: AbortSignal;                // cooperative cancellation
}
interface OutputFile { name: string; blob: Blob }
```

```ts
import { mergePdfs } from '@winlinaung/pdf-toolkit/engines';

const outputs = await mergePdfs({
  files: [file1, file2],
  options: {},
  report: (p) => console.log(`${p.percent}% ${p.label ?? ''}`),
  signal: new AbortController().signal,
});
// → [{ name: 'merged.pdf', blob }]
```

## Feature matrix

| Engine | Runs in Node | Notes |
|---|---|---|
| `mergePdfs`, `splitPdf`, `organizePdf`, `jpgToPdf` | ✅ | pure pdf-lib |
| `addPageNumbers`, `watermarkPdf`, `protectPdf`, `unlockPdf` | ✅ | pure pdf-lib; unicode text needs font fetch (see assets) |
| `pdfToDocx`, `pdfToXlsx` | ✅ | text-layer extraction via pdf.js (legacy build auto-selected) |
| `compressPdf` | `lossless` mode only | raster modes render to canvas |
| `pdfToImages` | ❌ | canvas rendering → use `render` entry in a browser |
| `ocrPdf` | helpers only | tesseract.js wasm; rasterize + recognize need a browser |
| `annotatePdf` | ✅ (text/ink/rect/stamp) | true-redaction flattening + image decode need a browser |
| `scanForSensitive` | ✅ | pure regex/Luhn scanner |
| `pdfToSpeech`, `speechToPdf` | ✅ (text/chunking) | wasm models load via the `speech` entry in a browser |
| `encryptPqc`, `decryptPqc`, `inspectEnvelope` | ✅ | `crypto` entry — pure WebCrypto; encrypts any bytes, not just PDFs |

## Post-quantum encryption (`.pqc`)

The `crypto` entry wraps a whole file (typically a PDF, but any bytes work) in a
**quantum-safe `.pqc` container**: a fresh AES-256-GCM key encrypts every byte,
and that file key is wrapped for each recipient — a **password**
(PBKDF2-HMAC-SHA256, 600 000 iterations by default) and/or an **X-Wing** hybrid
quantum key (**ML-KEM-768 + X25519**, from `@winlinaung/post-quantum`). Up to 8
recipients per file; wrong credentials are retriable in place; decryption
restores the exact original bytes under the original filename.

```ts
import {
  encryptPqc,
  decryptPqc,
  inspectEnvelope,
  generateXwingKeypair,
} from '@winlinaung/pdf-toolkit/crypto';

// 1. Encrypt with a password, quantum key(s), or both at once.
const sealed = await encryptPqc({
  files: [file],                                   // output is `<name>.pqc`
  options: { password: 'correct horse', keySeeds: [secretKey] },
  report: (p) => console.log(`${p.percent}% ${p.label ?? ''}`),
  signal: new AbortController().signal,
});
// → [{ name: 'report.pqc', blob }]

// 2. See what can open a .pqc file — header-only, no keys involved.
const info = inspectEnvelope(new Uint8Array(await sealed[0].blob.arrayBuffer()));
// → { version: 1, name: 'report.pdf',
//     recipients: [{ type: 'password' }, { type: 'xwing', keyFpHex: 'a033ffdf8b0f288d' }] }

// 3. Decrypt — pass a password, X-Wing secret keys, or both; the first
//    credential that matches a recipient wins. The key is tried first when
//    its fingerprint matches a recipient record.
const opened = await decryptPqc({
  files: [pqcFile],
  options: { password: 'correct horse', keys: [secretKey] },
  report: (p) => updateProgress(p),
  signal: new AbortController().signal,
});
// → [{ name: 'report.pdf', blob }]   — byte-for-byte the original file

// 4. Keys are 32-byte X-Wing secret seeds; keep them safe, share nothing.
const { secretKey, publicKey } = generateXwingKeypair();
```

Key facts (useful for your UI copy):

- **Nothing leaves the device.** Password derivation, key wrapping, and bulk
  encryption all run locally through WebCrypto — this entry has no server
  round-trip.
- **No recovery backdoor.** Lose every password and key and the file stays
  encrypted. For redundancy, encrypt to a password *and* your own key in one
  file (both unlock methods live in the envelope).
- **`.pqc` is not a PDF on purpose.** No PDF reader can quietly decrypt it —
  only this entry, the Dart twin below, or
  [pdfeditor.asia/post-quantum-encryption](https://pdfeditor.asia/post-quantum-encryption/)
  can open it.
- **Interoperable by construction.** The `PQC1` container is implemented
  byte-identically in the Dart twin
  [`pdf_toolkit`](https://pub.dev/packages/pdf_toolkit) — a file encrypted here
  decrypts there, and vice versa.
- Requires Node ≥ 20.19 (global WebCrypto) or any modern browser.

## Self-hosted assets

The toolkit is **CDN-free by design** — every binary asset (fonts, pdf.js worker,
tesseract data, TTS/ASR models) loads from your origin. Defaults mirror
pdfeditor.asia's `public/` layout:

| Default | Files expected |
|---|---|
| `/fonts/` | `NotoSans-{Regular,Bold,Italic,BoldItalic,Black}.ttf`, `Caveat-Regular.ttf` |
| `/pdf.worker.min.mjs` | pdf.js worker (pdfjs-dist ≥ 4) |
| `/tesseract/` | `worker.min.js`, `core/`, `lang/` |
| `/kokoro/` | `models/`, `wasm/`, `voices/*.bin` |
| `/whisper/` | `models/` |

Other hosts re-point them once at startup:

```ts
import { configureToolkitAssets } from '@winlinaung/pdf-toolkit/core';

configureToolkitAssets({
  fontBase: 'https://cdn.example.com/fonts',
  pdfWorkerSrc: 'https://cdn.example.com/pdf.worker.min.mjs',
  tesseractBase: 'https://cdn.example.com/tesseract',
  kokoroBase: 'https://cdn.example.com/kokoro',
  whisperBase: 'https://cdn.example.com/whisper',
});
```

## Errors

| Class | Meaning |
|---|---|
| `PdfEncryptedError` | Document is encrypted and no password was supplied |
| `PdfPasswordError` | Supplied password did not unlock the document |
| `ToolSuggestError` | Input would be better served by another tool (`suggestSlug`) |
| `PqcUnlockError` | `.pqc` file: supplied password / keys did not unlock it — retriable |
| `PqcDataError` | `.pqc` file: key unwrapped but the body failed AES-GCM verification — corrupted, not retriable |
| `EnvelopeFormatError` | `.pqc` bytes are malformed or the envelope version is unsupported |

## Development

Part of the [pdf-editor monorepo](https://github.com/scmwinlinaung/pdf-editor)
(`packages/pdf-toolkit`). Tests live in the repo root smoke suite —
`npm test` at the root gates both the site and this package, including a
DOM-free purity gate over `src/core`. Build with `npm run build` (tsup → `dist/`).
Publishing is automated on push to main.

## Sister package

[`ink_engine`](https://pub.dev/packages/ink_engine) (Dart/Flutter) — the
note-taking ink engine behind pdfeditor.asia's notes app. This package is the
PDF half; notes stay out by design.

## Buy me a coffee ☕

If this package has been helpful to you, please kindly consider supporting its
development by buying me a coffee — it would truly mean a lot! You can send
$10 via **Binance Pay** by scanning the QR code below with the Binance app.
Thank you very much for your kind support! 🙏

![Binance Pay QR — scan with the Binance app to send $10](https://raw.githubusercontent.com/scmwinlinaung/pdf-editor/main/assets/binance-coffee-qr.jpg)

## License

Apache-2.0
