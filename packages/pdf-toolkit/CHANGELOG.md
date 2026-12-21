# Changelog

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
