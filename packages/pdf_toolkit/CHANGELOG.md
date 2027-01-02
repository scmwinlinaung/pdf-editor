# Changelog

## 0.6.0

- **AcroForm inspection, filling & flattening (`forms.dart`)** — pure-Dart
  parity with `@winlinaung/pdf-toolkit/forms`: `inspectFormFields`,
  `fillPdfForm`, `countFilledFormValues`, `humanizeFieldName`,
  `isSignatureField`, `PdfFormField`, `FillFormResult`, and
  `FormInspectionException`. Supports text fields (single-line & multiline,
  `/MaxLen` clipping), checkboxes, radio groups, dropdowns, and option lists;
  generates `/AP /N` appearance streams; protects read-only fields; and
  optionally flattens filled fields into static page content with all widget
  annotations removed.
- **Edit Text font-override support (`annotations.dart`)** — `TextEditItem`,
  `TextFontFamily`, `standardFontNameFor`, `shouldSkipTextEdit`, and
  `burnTextEdits` supporting family/weight/italic overrides, opaque backdrop
  rects, word wrapping, and untouched-span skipping.
- `PdfEncryptedException` now exposes `suggestSlug` (`'unlock-pdf'`).

## 0.5.0

- **Ink annotation burn** — draw freehand strokes and JPEG images onto the
  pages of an existing PDF: `inkPdf` + `InkStroke`/`InkPoint`/`PageImage` +
  `inkStrokeOps`. Per-segment stroke widths, round caps, filled dots for
  taps, ExtGState opacity for highlighter-style strokes, image XObjects
  (`/TkImN`) on existing pages. Foundation for ink_engine 0.4.0's
  `exportNotebookToPdf` (npm parity). No changes to existing APIs.

## 0.4.0

- **PQC1 envelope recipient type 3 — general KEM recipients.** Wire layout:
  `kemId u8 | keyFp(8) | kemCtLen u16 | kemCt(kemCtLen) | wrapNonce(12) |
  wrapLen u16 | wrappedCEK(48)`; KEK = SHAKE256("pqc-envelope-v1/kem/<id>-kek"
  ‖ sharedSecret). Envelope-local kemId registry: 1 = ML-KEM-768,
  2 = ML-KEM-1024, 3 = ML-KEM-768-X25519 (kept for completeness — X-Wing
  keeps emitting wire type 2 for backward compatibility), 4 = ML-KEM-768-P256,
  5 = ML-KEM-1024-P384. Unknown ids fail closed. Byte-identical with the
  TypeScript twin (`@winlinaung/pdf-toolkit/crypto`), cross-checked by the
  committed golden fixture.
- **CG hybrids live**: `RecipientKem`/`KemSecretKey` support the P-256/P-384
  hybrid sets shipped in post_quantum_cryptography 0.4.0 (dependency bumped
  from ^0.2.3). Their seeds are 32-byte root seeds, like X-Wing.
- Goldens: `pqc-envelope-golden-v1.json` now also carries a type-3
  ML-KEM-768 recipient; the cross-check decrypts TS-built type-2/type-3
  envelopes on Dart and vice versa.
- No changes to existing type 1 (password) / type 2 (X-Wing) layouts — files
  encrypted with ≤ 0.3.x decrypt unchanged.

## 0.3.1

- pub.dev packaging polish, no code changes: description trimmed to the
  180-character limit, pubspec `topics` trimmed to five
  (pdf, documents, merge, post-quantum, encryption), sources `dart format`-clean.

## 0.3.0

- **Post-quantum whole-file encryption** — the first async operations in this
  package (PBKDF2 at 600 000 iterations must not block a UI isolate; everything
  else stays sync):
  - `encryptPqc(input, recipients:, fileName:)` wraps any bytes (typically a
    PDF) in a quantum-safe `.pqc` container: AES-256-GCM body, file key wrapped
    per recipient — a **password** (PBKDF2-HMAC-SHA256, default 600 000
    iterations) and/or an **X-Wing** hybrid quantum key (ML-KEM-768 + X25519,
    via `post_quantum_cryptography`). 1–8 recipients.
  - `decryptPqc(input, password:, secretKeys:, fileName:)` restores the exact
    original bytes under the original name; fingerprint-matched keys are tried
    first, then password records.
  - `inspectEnvelope` / `isEnvelope` — header-only look at what unlocks a file
    (no keys involved); powers "can be opened with …" UIs.
  - The `PQC1` envelope format is byte-identical to the TypeScript twin
    (`@winlinaung/pdf-toolkit/crypto`) — files cross-open in both directions,
    proven by golden-fixture and cross-language tests.
- New dependencies: `cryptography ^2.9.0` (AES-GCM-256 + PBKDF2-HMAC-SHA256) and
  `post_quantum_cryptography ^0.2.3` (ML-KEM-768 + X25519, SHA-3/SHAKE).
- New exceptions: `PqcEnvelopeException` (malformed envelope or wrong
  credentials — retriable) and `PqcDataException` (body failed verification —
  corrupted, not retriable).
- `PqcRandomness` injects every random byte (CEK, nonces, salt, KEM
  randomness) so goldens rebuild byte-for-byte.

## 0.2.0

- **Rubber stamps** — the Dart twin of the website's EditorStampItem:
  `StampItem` (rotation, opacity, none/single/double borders, optional
  translucent fill), `stampLayout` + `wrapText` (pure geometry shared by any
  host UI so overlay and burn agree), `stampBurnOps` (border rects + text
  lines anchored at one rotated pivot so they can not shear apart),
  `stampPdf` (burn → `base-stamped.pdf`). Text renders in Helvetica-Bold
  (standard-14); WinAnsi-only like the watermark — CJK throws
  `UnsupportedFeatureException`.
- **`AnnotationHistory`** — undo/redo over immutable editor-state snapshots
  (depth 100), so a Flutter host gets the website editor's undo/redo
  behavior out of the box.
- **Kerned text metrics** — `widthOfTextAtSize` / `boldWidthOfTextAtSize`
  now add AFM kerning for adjacent glyph pairs, exactly what pdf-lib's
  `StandardFontEmbedder.widthOfTextAtSize` does. Widths for kern pairs
  (e.g. "PA" −100/1000) previously differed from the website's engines.
- Website parity fix mirrored: `border: 'none'` stamps burn NO border rect
  (the site's DOM overlay never showed one; the TS burn used to emit the
  rect unconditionally — fixed there in the same release).

## 0.1.2

- README: added a "Buy me a coffee" section (Binance Pay QR). No code changes.

## 0.1.1

- `archive` dependency widened to `^4.0.0` (fixes pub.dev up-to-date-deps check).
- MIT license file (was accidentally a copy of the Apache-2.0 root license —
  the README always said MIT).
- pubspec description shortened to pub.dev's 180-character limit.

## 0.1.0

- Initial release: pure-Dart PDF reader (classic xref, xref streams, object
  streams) and writer (classic xref, renumbered objects).
- Operations: `mergePdfs`, `splitPdf` (ranges / every page), `organizePdf`
  (reorder + rotate), `jpgToPdf` (JPEG only), `addPageNumbers`, `watermarkPdf`
  (Helvetica, WinAnsi text).
- Encrypted inputs throw `PdfEncryptedException` with a clear message —
  decryption is planned for a later release.
