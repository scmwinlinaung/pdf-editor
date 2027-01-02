// WYSIWYG font preview helpers for the PDF editor (Edit Text + Add Text).
// Resolves the exact CSS font-family / weight / style for overlay & inline
// textarea rendering, and lazily loads an OFL Google Fonts stylesheet ONLY
// when the user edits a span whose embedded family is not locally installed.

import {
  cssFontStack,
  fontFamilyFromName,
  isWinAnsi,
  type StandardFamily,
} from '@winlinaung/pdf-toolkit/core';

const LOCAL_OR_GENERIC_FAMILIES = new Set([
  'arial',
  'helvetica',
  'helvetica neue',
  'times',
  'times new roman',
  'courier',
  'courier new',
  'georgia',
  'verdana',
  'tahoma',
  'trebuchet ms',
  'calibri',
  'cambria',
  'garamond',
  'inter',
  'noto sans',
  'noto serif',
  'sans-serif',
  'serif',
  'monospace',
  'system-ui',
]);

export interface PreviewFontSpec {
  fontFamily: string | undefined;
  fontWeight: number;
  fontStyle: 'normal' | 'italic';
  /** Original family name to lazily load via OFL webfont stylesheet, or null. */
  webfontFamily: string | null;
}

/** Pure resolver for the editor overlay / inline textarea CSS font properties.
 * Keeps Edit Text's original-font preservation intact while giving WYSIWYG
 * weight/italic/Noto Sans rendering for overridden or Unicode text. */
export function resolvePreviewFont(opts: {
  text?: string;
  fontFamily?: StandardFamily;
  origFontName?: string;
  useOriginal?: boolean;
  bold?: boolean;
  italic?: boolean;
  black?: boolean;
}): PreviewFontSpec {
  const fontWeight = opts.black ? 900 : opts.bold ? 700 : 400;
  const fontStyle: 'normal' | 'italic' = opts.italic ? 'italic' : 'normal';

  if (opts.useOriginal && opts.origFontName) {
    const baseStack = cssFontStack(opts.fontFamily, opts.origFontName);
    const orig = fontFamilyFromName(opts.origFontName);
    const webfontFamily =
      orig && !LOCAL_OR_GENERIC_FAMILIES.has(orig.toLowerCase()) ? orig : null;
    return {
      fontFamily: baseStack,
      fontWeight,
      fontStyle,
      webfontFamily,
    };
  }

  // Overridden or newly created text: match what getFontFor embeds.
  const needsNoto =
    opts.black ||
    (opts.text !== undefined && opts.text.length > 0 && !isWinAnsi(opts.text));
  const base = cssFontStack(opts.fontFamily);
  let fontFamily: string | undefined;
  if (needsNoto) {
    fontFamily =
      opts.fontFamily === 'serif'
        ? `'Times New Roman', 'PDFEditor Noto Sans', Times, serif`
        : opts.fontFamily === 'monospace'
          ? `'Courier New', 'PDFEditor Noto Sans', Courier, monospace`
          : `'PDFEditor Noto Sans', sans-serif`;
  } else {
    fontFamily = base;
  }

  return {
    fontFamily,
    fontWeight,
    fontStyle,
    webfontFamily: null,
  };
}

const loadedPreviewFonts = new Set<string>();

/** Lazily attach a Google Fonts CSS2 stylesheet for an OFL family encountered
 * during Edit Text so the inline preview matches the exported PDF even when
 * the font isn't installed on the user's device. No-op for local/generic
 * families, offline sessions, or non-browser environments. */
export function ensurePreviewWebfont(
  family: string | null,
  opts?: { bold?: boolean; italic?: boolean },
): void {
  if (!family || typeof document === 'undefined') return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  const key = `${family}|${opts?.bold ? 'b' : ''}${opts?.italic ? 'i' : ''}`;
  if (loadedPreviewFonts.has(key)) return;
  loadedPreviewFonts.add(key);

  const axes: string[] = [];
  if (opts?.italic) axes.push('ital');
  if (opts?.bold) axes.push('wght');
  const axisSpec = axes.length
    ? `:${axes.join(',')}@${[opts?.italic ? '1' : '', opts?.bold ? '700' : ''].filter(Boolean).join(',')}`
    : '';
  const href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, '+')}${axisSpec}&display=swap`;

  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  link.dataset.previewWebfont = key;
  link.onerror = () => {
    // offline or non-OFL family — silently keep system fallback
  };
  document.head.appendChild(link);
}
