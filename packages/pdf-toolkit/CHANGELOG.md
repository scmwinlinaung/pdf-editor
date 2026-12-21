# Changelog

## 0.1.8 — browser fix for AES-GCM `additionalData`

- **Browsers only:** Chromium rejects
  `crypto.subtle.encrypt({ ..., additionalData: undefined })` outright
  ("AeadParams: additionalData: Not a BufferSource") — an explicitly-`undefined`
  dictionary member is validated, not treated as absent. The wrap layer passed
  `additionalData` unconditionally, so **every GCM call without AAD (all key
  wraps) threw in Chrome, Edge, and Safari while Node kept working** — which
  is why the Node smoke suite stayed green while the browser failed. The
  member is now omitted entirely when there is no AAD. No format change: 0.1.6
  / 0.1.7 envelopes are unaffected.

## 0.1.6 — post-quantum encryption (`/crypto` subpath)

- New **`@winlinaung/pdf-toolkit/crypto`** entry point: a versioned `.pqc`
  envelope that encrypts an entire file with AES-256-GCM and wraps the file
  key for one or more recipients — a **password** (PBKDF2-HMAC-SHA-256,
  600 000 iterations default) and/or **X-Wing `ml_kem768_x25519` quantum
  keys** (ML-KEM-768 + X25519, from `@winlinaung/post-quantum`; the secret
  key is just 32 bytes). Multiple recipients per file, so a password plus
  your own key gives you a built-in recovery path. Envelope header (magic
  `PQC1`, version, recipients, original-filename metadata) is bound as AEAD
  associated data; content restores byte-identically.
- Engines: `encryptPqc(ctx)` → `<base>.pqc`, `decryptPqc(ctx)` → exact
  original bytes + original filename. Wrong password / no matching key
  throws `PqcUnlockError` (retriable-in-place, like `PdfPasswordError`);
  corruption throws `PqcDataError`; malformed containers throw
  `EnvelopeFormatError`.
- Pure helpers: `buildEnvelope` / `parseEnvelope` / `inspectEnvelope`
  (header look with no keys — powers "this file unlocks with …" UIs),
  `generateXwingKeypair`, `keyFingerprint`, `isEnvelope`. All randomness is
  injectable for deterministic goldens (the Dart twin in
  `packages/pdf_toolkit` 0.3.0 builds byte-identical envelopes).
- Key helpers note: encrypting "to yourself" takes secret keys — public
  keys derive from the 32-byte seed (`xwingPublicKeyFromSeed`).
- `engines.node` bumped `>=18` → **`>=20.19`**: the crypto path uses the
  global WebCrypto (`crypto.subtle`), which Node only exposes globally
  since 20.19. Everything else still runs on older Node.

## 0.1.5 — rubber stamps in `annotatePdf`

- New `EditorStampItem` (union member of editor items): boxed text stamps —
  presets or custom text, `rotDeg` **clockwise-positive** (CSS convention;
  the burn negates for pdf-lib's CCW `degrees()`), opacity 0..1, border
  `'none' | 'single' | 'double'`.
- New pure `stampLayout(item, font, pageAspect)` helper: wraps text and
  derives the box height from the wrapped line count (height is never
  stored). Shared by hosts so the DOM overlay, the PDF burn, and any
  preview render identically.
- Font selection via `getStampFontFor(text)`: Helvetica-Bold for WinAnsi
  text (standard-14, zero embed), NotoSans-Bold fallback otherwise.
- Burn anchors border rects and every rotated text line at the same pivot
  (box bottom-left) with manually rotated offsets, so border and text can
  not shear apart at any rotation.
- Constants exported for hosts: `STAMP_PAD_X`, `STAMP_PAD_Y`,
  `STAMP_LINE_HEIGHT`, `STAMP_BORDER_W`, `STAMP_DOUBLE_INSET`.

## Earlier releases

Version history before 0.1.5 was tracked only by git tags in the
[monorepo](https://github.com/scmwinlinaung/pdf-editor); 0.1.x covered the
15 engines listed in the README's feature matrix (merge/split/organize,
page numbers, watermark, protect/unlock, compress, pdf→images, OCR,
annotate with true-redaction flattening, sensitive-content scanning,
pdf→docx/xlsx, speech in/out) plus the CDN-free asset configuration seam.
