# Changelog

## 0.1.0

- Initial release: pure-Dart PDF reader (classic xref, xref streams, object
  streams) and writer (classic xref, renumbered objects).
- Operations: `mergePdfs`, `splitPdf` (ranges / every page), `organizePdf`
  (reorder + rotate), `jpgToPdf` (JPEG only), `addPageNumbers`, `watermarkPdf`
  (Helvetica, WinAnsi text).
- Encrypted inputs throw `PdfEncryptedException` with a clear message —
  decryption is planned for a later release.
