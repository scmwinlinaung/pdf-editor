# Changelog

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
