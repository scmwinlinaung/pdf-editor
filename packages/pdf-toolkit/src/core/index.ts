// DOM-free core: pdf-lib/pdf.js lazy gateways, fonts, text layout, xlsx
// writer, match/delete geometry, asset config, file helpers. Everything here
// runs in Node (the smoke suite exercises it) and never touches the DOM.
// Gated by scripts/smoke.mjs §29c.

export { getPdfLib, loadPdf, probePdf, PdfEncryptedError, PdfPasswordError } from './pdfLib';
export { getPdfJs } from './pdfjs';
export {
  getFontFor,
  getStampFontFor,
  cssFontStack,
  fontFamilyFromName,
  hasTextStyleChange,
  canUseOriginalFont,
  isWinAnsi,
  loadCaveat,
} from './fonts';
export type { NotoVariant, StandardFamily, TextStyleSnapshot } from './fonts';
export { parsePageRanges } from './ranges';
export type { RangeParseResult } from './ranges';
export { hexToRgb01 } from './colors';
export {
  extractPageLayout,
  groupIntoLines,
  groupIntoLineSpans,
  bodyFontSize,
  orderLines,
  mergeParagraphs,
  columnAnchors,
} from './textLayout';
export type { LayoutSpan, LayoutLine, LayoutParagraph } from './textLayout';
export { buildXlsx, numberLike, colName, cellRef, escapeXml } from './xlsx';
export type { XlsxCell, XlsxSheet } from './xlsx';
export {
  groupSpansIntoLines,
  findDeleteMatches,
  resolveDeleteDecision,
  normalizeForMatch,
  scoreContentMatch,
  localizeLineMatch,
  DELETE_MATCH_MIN_SCORE,
  DELETE_MATCH_STRONG,
  DELETE_MATCH_NEAR,
} from './deleteMatch';
export type {
  TextSpanLike,
  MatchBox,
  PlacedTextInput,
  OriginalLine,
  DeleteMatchKind,
  DeleteCandidate,
  DeleteDecision,
} from './deleteMatch';
export { configureToolkitAssets, resetToolkitAssets, assetUrls } from './assets';
export type { ToolkitAssetConfig } from './assets';
export { fileToUint8Array, fileExtension } from './files';
