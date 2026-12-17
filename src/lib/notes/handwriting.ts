// Pure line segmentation for handwriting recognition. TrOCR reads ONE line
// of handwriting per crop (it's a line-level model — feeding it a whole page
// produces garbage), so the page raster has to be cut into line bands first.
// Everything here takes a plain pixel buffer and returns boxes — no canvas,
// no DOM — so it stays Node-smoke-testable. The browser caller lives in
// handwritingModel.ts / ocrQueue.ts.

export interface LineBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** structural stand-in for ImageData (Uint8ClampedArray exists in Node too) */
export interface RasterLike {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

const INK_LUMA = 128; // below → ink (strokes are dark on the white raster)
const MIN_BAND_H = 8; // px — bands shorter than this are specks/noise
const MIN_BAND_W = 12;
const PAD_FRAC = 0.02; // padding around a trimmed band, relative to its size
/** rows of gap tolerated when merging bands — covers dotted i/j, hyphens,
 * apostrophes: small enough to keep real line gaps apart */
const MERGE_GAP_ROWS = 2;

function isInk(data: Uint8ClampedArray, i: number): boolean {
  // i = index of the R sample in the RGBA quadruple
  const luma = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  return luma < INK_LUMA;
}

/**
 * Split a raster into line boxes: row ink profile → contiguous inked rows =
 * candidate bands → merge bands separated by a ≤2-row gap (dots, hyphens) →
 * trim each band to its ink columns → pad ~2% → drop tiny bands.
 */
export function findLineBoxes(raster: RasterLike): LineBox[] {
  const { data, width, height } = raster;
  if (width <= 0 || height <= 0) return [];

  // 1. row ink profile
  const rowInk = new Int32Array(height);
  for (let y = 0; y < height; y += 1) {
    const base = y * width * 4;
    let count = 0;
    for (let x = 0; x < width; x += 1) {
      if (isInk(data, base + x * 4)) count += 1;
    }
    rowInk[y] = count;
  }

  // 2. contiguous inked rows → candidate bands
  const bands: Array<[number, number]> = [];
  let start = -1;
  for (let y = 0; y < height; y += 1) {
    if (rowInk[y] > 0) {
      if (start < 0) start = y;
    } else if (start >= 0) {
      bands.push([start, y - 1]);
      start = -1;
    }
  }
  if (start >= 0) bands.push([start, height - 1]);

  // 3. merge bands separated by a tiny gap (a dotted i has a 1–2 px gap to
  // its dot on a low-res raster)
  const merged: Array<[number, number]> = [];
  for (const band of bands) {
    const last = merged[merged.length - 1];
    const gapRows = last ? band[0] - last[1] - 1 : Infinity;
    if (last && gapRows <= MERGE_GAP_ROWS) last[1] = band[1];
    else merged.push([band[0], band[1]]);
  }

  // 4. per band: column trim + pad + size filter
  const boxes: LineBox[] = [];
  for (const [y0, y1] of merged) {
    const bandH = y1 - y0 + 1;
    if (bandH < MIN_BAND_H) continue;
    const colInk = new Int32Array(width);
    for (let y = y0; y <= y1; y += 1) {
      const base = y * width * 4;
      for (let x = 0; x < width; x += 1) {
        if (isInk(data, base + x * 4)) colInk[x] += 1;
      }
    }
    let x0 = -1;
    let x1 = -1;
    for (let x = 0; x < width; x += 1) {
      if (colInk[x] > 0) {
        if (x0 < 0) x0 = x;
        x1 = x;
      }
    }
    if (x0 < 0 || x1 - x0 + 1 < MIN_BAND_W) continue;
    const padX = Math.max(2, Math.round((x1 - x0 + 1) * PAD_FRAC));
    const padY = Math.max(2, Math.round(bandH * PAD_FRAC));
    const bx = Math.max(0, x0 - padX);
    const by = Math.max(0, y0 - padY);
    boxes.push({
      x: bx,
      y: by,
      width: Math.min(width, x1 + 1 + padX) - bx,
      height: Math.min(height, y1 + 1 + padY) - by,
    });
  }
  return boxes;
}
