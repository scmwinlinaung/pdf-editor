# Changelog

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
