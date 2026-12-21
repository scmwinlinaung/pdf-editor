# pdf_toolkit

Pure-Dart PDF toolkit: **merge, split, organize (reorder + rotate), JPEG-to-PDF,
page numbers, text watermarks, and rubber stamps.** Parses classic xref tables, xref streams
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
  pdf_toolkit: ^0.2.0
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
| `PdfDocument` | lower-level: append pages from readers, stamp content, save |
| `PdfReader` | parse any PDF; walk pages; resolve objects |

### Errors

All errors extend `PdfToolkitException`:

| Error | When |
|---|---|
| `PdfEncryptedException` | input has `/Encrypt` — v1 does not decrypt; remove the password first |
| `PdfStructureException` | unreadable header/xref/objects, invalid JPEG |
| `UnsupportedFeatureException` | v1 scope limits (PNG images, non-WinAnsi watermark text) |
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

`dart test` runs 58 fixture-driven tests: each op's output is re-opened
through the package's own parser (round-trip), plus goldens for page counts,
sizes and rotations. Fixtures are generated by
`scripts/dart-fixtures.mjs` in the [repo](https://github.com/scmwinlinaung/pdf-editor/tree/main/packages/pdf_toolkit).

## Buy me a coffee ☕

If this package has been helpful to you, please kindly consider supporting its
development by buying me a coffee — it would truly mean a lot! You can send
$10 via **Binance Pay** by scanning the QR code below with the Binance app.
Thank you very much for your kind support! 🙏

![Binance Pay QR — scan with the Binance app to send $10](https://raw.githubusercontent.com/scmwinlinaung/pdf-editor/main/assets/binance-coffee-qr.jpg)

## License

MIT — see [LICENSE](LICENSE).
