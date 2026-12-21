# pdf_toolkit

Pure-Dart PDF toolkit: **merge, split, organize (reorder + rotate), JPEG-to-PDF,
page numbers, text watermarks, rubber stamps, and post-quantum whole-file
encryption (`.pqc`).** Parses classic xref tables, xref streams
(PDF 1.5+ with PNG predictors), hybrid `/XRefStm` files, and object streams;
emits fresh classic-xref PDFs. No Flutter dependency — runs anywhere Dart runs
(CLI, server, Flutter mobile/desktop/web).

This is the document-engine companion to the
[`@winlinaung/pdf-toolkit`](https://www.npmjs.com/package/@winlinaung/pdf-toolkit)
npm package behind [pdfeditor.asia](https://pdfeditor.asia) — same operation
semantics, same output names, same position math.

## Install

```yaml
dependencies:
  pdf_toolkit: ^0.3.0
```

## Quick start

```dart
import 'dart:io';
import 'package:pdf_toolkit/pdf_toolkit.dart';

void main() {
  final a = File('a.pdf').readAsBytesSync();
  final b = File('b.pdf').readAsBytesSync();

  // merge → merged.pdf
  final merged = mergePdfs([a, b]);
  File('merged.pdf').writeAsBytesSync(merged.bytes);

  // split → base-page-001.pdf, base-page-002.pdf, …
  final pages = splitPdf(a, mode: SplitMode.every, fileName: 'a.pdf');

  // organize: reorder + rotate (3rd page first, +90°)
  final organized = organizePdf(
    a,
    [(srcIndex: 2, rotate: 90), (srcIndex: 0, rotate: 0)],
    fileName: 'a.pdf',
  );

  // JPEGs → images.pdf (pixels pass through untouched — DCTDecode)
  final jpgs = jpgToPdf([File('photo.jpg').readAsBytesSync()],
      pageSize: ImagePageSize.a4, margin: 24);

  // stamp "{n} / {N}" bottom-center
  final numbered = addPageNumbers(a, format: '{n} / {N}');

  // diagonal watermark
  final marked = watermarkPdf(
    a,
    text: 'CONFIDENTIAL',
    angle: 45,
    opacity: 0.2,
    color: '#dc2626',
  );

  // rubber stamps (rotation, opacity, borders) + undo/redo history
  final history = AnnotationHistory(<StampItem>[]);
  history.apply([
    ...history.current,
    const StampItem(
      id: 's1',
      pageIndex: 0,
      xFrac: 0.2,
      yFrac: 0.3,
      wFrac: 0.4,
      text: 'REVIEWED',
      fontSizeFrac: 0.05,
      rotDeg: 15,
      opacity: 0.85,
      border: StampBorder.double,
    ),
  ]);
  history.undo(); // take the stamp back
  history.redo();
  final stamped = stampPdf(a, history.current, fileName: 'a.pdf');
}
```

Every operation returns `({String name, Uint8List bytes})` — a ready-to-save
file. Output names mirror the website engines' (`merged.pdf`,
`base-extracted.pdf`, `base-organized.pdf`, `images.pdf`, `base-numbered.pdf`,
`base-watermarked.pdf`, `base-stamped.pdf`, `base-page-001.pdf`).

## Post-quantum encryption (`.pqc`)

`encryptPqc` wraps a whole file (typically a PDF, but any bytes work) in a
**quantum-safe `.pqc` container**: a fresh AES-256-GCM key encrypts every byte,
and that file key is wrapped for each recipient — a **password**
(PBKDF2-HMAC-SHA256, 600 000 iterations by default) and/or an **X-Wing** hybrid
quantum key (**ML-KEM-768 + X25519**, via `package:post_quantum_cryptography`).
Up to 8 recipients per file; decryption restores the exact original bytes under
the original filename.

```dart
import 'package:pdf_toolkit/pdf_toolkit.dart';
import 'package:post_quantum_cryptography/post_quantum_cryptography.dart';

// Generate a quantum key once — the 32-byte secret is the ONLY way in when
// the file was encrypted without a password. Keep it safe; share nothing.
final sk = randomBytes(32); // or your own random 32 bytes

// Encrypt with a password, quantum key(s), or both at once → report.pqc
final sealed = await encryptPqc(
  await File('report.pdf').readAsBytes(),
  recipients: [
    const RecipientPassword('correct horse'),
    RecipientXwing(sk), // secret seed; the public key is derived locally
  ],
  fileName: 'report.pdf',
);
await File('report.pqc').writeAsBytes(sealed.bytes);

// See what can open a .pqc file — header-only, no keys involved.
final info = inspectEnvelope(sealed.bytes);
// → name: 'report.pdf', recipients: [password, xwing fp a033ffdf8b0f288d]

// Decrypt — pass a password, X-Wing secret keys, or both; the first
// credential that matches a recipient wins → the exact original bytes.
final opened = await decryptPqc(
  sealed.bytes,
  password: 'correct horse',
  secretKeys: [sk],
  fileName: 'report.pqc',
);
await File(opened.name).writeAsBytes(opened.bytes); // → report.pdf
```

The pair is deliberately **the only async part of this package** — PBKDF2 at
600 000 iterations must not block a host app's UI isolate, so both return
`Future`s and everything else stays sync.

Key facts:

- **Nothing leaves the device.** There is no network code in this package —
  derivation, wrapping, and encryption are all local.
- **No recovery backdoor.** Lose every password and key and the file stays
  encrypted. For redundancy, encrypt to a password *and* your own key in one
  file (both unlock methods live in the envelope).
- **`.pqc` is not a PDF on purpose.** No PDF reader can quietly decrypt it —
  only this package, the npm twin, or
  [pdfeditor.asia/post-quantum-encryption](https://pdfeditor.asia/post-quantum-encryption/)
  can open it.
- **Interoperable by construction.** The `PQC1` container is implemented
  byte-identically in the TypeScript twin
  [`@winlinaung/pdf-toolkit/crypto`](https://www.npmjs.com/package/@winlinaung/pdf-toolkit)
  — a file encrypted here decrypts there, and vice versa (proven by the repo's
  cross-language golden tests).

## API

| Function | Purpose |
|---|---|
| `mergePdfs(inputs)` | every page of every input, in order |
| `splitPdf(input, mode:, ranges:, fileName:)` | extract ranges (given order) or one file per page |
| `organizePdf(input, pages, fileName:)` | reorder pages, rotate by 0/90/180/270 (wraps mod 360) |
| `jpgToPdf(images, pageSize:, margin:)` | JPEG → PDF; `fit` pages = image × 72/96, `a4`/`letter` landscape-aware scale-fit |
| `addPageNumbers(input, …)` | `{n}`/`{N}` templates, 6-position grid, `startPage`/`startNumber`, range filter |
| `watermarkPdf(input, …)` | 9-grid placement, rotation, ExtGState opacity, range filter |
| `stampPdf(input, items, fileName:)` | burn rubber stamps: wrap + rotated pivot + ExtGState opacity + none/single/double borders |
| `stampLayout(item, pageAspect:)` / `wrapText(...)` | pure stamp geometry — share with your UI overlay so it matches the burn |
| `AnnotationHistory<T>` | undo/redo over immutable state snapshots (depth 100) |
| `parsePageRanges(expr, pageCount)` | the shared range parser (`"1-3,5"`, `all`, order-preserving) |
| `calcWatermarkPosition(...)` | the 9-grid math, if you build your own stamps |
| `encryptPqc(input, recipients:, fileName:)` **async** | wrap any bytes in a `.pqc` envelope — password and/or X-Wing key recipients |
| `decryptPqc(input, password:, secretKeys:, fileName:)` **async** | open a `.pqc` envelope; first matching credential wins; exact-restore |
| `inspectEnvelope(input)` / `isEnvelope(input)` | header-only look at what unlocks a `.pqc` file — no keys needed |
| `xwingFingerprint(pk)` / `xwingPublicKeyFromSeed(sk)` | 8-byte key fingerprint / derive the public key from a 32-byte seed |
| `PdfDocument` | lower-level: append pages from readers, stamp content, save |
| `PdfReader` | parse any PDF; walk pages; resolve objects |

### Errors

All errors extend `PdfToolkitException`:

| Error | When |
|---|---|
| `PdfEncryptedException` | input has `/Encrypt` — v1 does not decrypt; remove the password first |
| `PdfStructureException` | unreadable header/xref/objects, invalid JPEG |
| `UnsupportedFeatureException` | v1 scope limits (PNG images, non-WinAnsi watermark text) |
| `PqcEnvelopeException` | `.pqc` bytes are malformed, or the supplied password / keys did not unlock the file — both retriable |
| `PqcDataException` | `.pqc` file key unwrapped but the body failed AES-GCM verification — corrupted, not retriable |
| `ArgumentError` | caller input mistakes (empty list, bad range, unknown position) |

## v1 scope notes

- **JPEG only** for `jpgToPdf` — PNG bytes throw `UnsupportedFeatureException`
  (convert first). JPEG pixels are never decoded; bytes embed as DCTDecode.
- **Watermark and stamp text must be WinAnsi (CP1252)** — accented Latin,
  curly quotes, dashes and `€` work; CJK/emoji throw. (The website falls back
  to an embedded NotoSans-Bold for stamps; that needs font embedding, which
  arrives in a later version.)
- Output PDFs use a classic xref table (broad reader compatibility); inputs
  of any vintage parse fine.

## Fixtures & tests

`dart test` runs 79 fixture-driven tests: each op's output is re-opened
through the package's own parser (round-trip), goldens for page counts,
sizes and rotations, and post-quantum tests that rebuild the committed
`PQC1` golden envelope byte-for-byte from injected randomness. Fixtures are generated by
`scripts/dart-fixtures.mjs` in the [repo](https://github.com/scmwinlinaung/pdf-editor/tree/main/packages/pdf_toolkit).

## Buy me a coffee ☕

If this package has been helpful to you, please kindly consider supporting its
development by buying me a coffee — it would truly mean a lot! You can send
$10 via **Binance Pay** by scanning the QR code below with the Binance app.
Thank you very much for your kind support! 🙏

![Binance Pay QR — scan with the Binance app to send $10](https://raw.githubusercontent.com/scmwinlinaung/pdf-editor/main/assets/binance-coffee-qr.jpg)

## License

MIT — see [LICENSE](LICENSE).
