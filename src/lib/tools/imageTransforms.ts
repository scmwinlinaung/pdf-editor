// Browser-only canvas helpers for image transforms (rotate/flip/crop) and
// cover-color sampling. Data URLs in, data URLs out — annotate.ts embeds the
// baked raster unchanged. Not importable from Node tests (no canvas/DOM).

const MAX_BAKE_DIM = 2400; // cap the long side — bounds data-URL size in undo history

export interface BakedImage {
  src: string; // data URL — png if the raster has any alpha, else jpeg
  width: number;
  height: number;
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load image'));
    img.src = src;
  });
}

function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  return { canvas, ctx };
}

/** Encode a canvas, keeping alpha honest: JPEG composites transparency onto black. */
function bake(canvas: HTMLCanvasElement): BakedImage {
  const ctx = canvas.getContext('2d');
  let hasAlpha = false;
  if (ctx) {
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 255) {
        hasAlpha = true;
        break;
      }
    }
  }
  return {
    src: hasAlpha ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.92),
    width: canvas.width,
    height: canvas.height,
  };
}

export async function rotateImage(src: string, dir: 1 | -1): Promise<BakedImage> {
  const img = await loadImage(src);
  const nw = img.naturalWidth;
  const nh = img.naturalHeight;
  const scale = Math.min(1, MAX_BAKE_DIM / Math.max(nw, nh));
  const w = Math.max(1, Math.round(nh * scale)); // canvas dims swap for ±90°
  const h = Math.max(1, Math.round(nw * scale));
  const { canvas, ctx } = makeCanvas(w, h);
  ctx.translate(w / 2, h / 2);
  ctx.rotate((dir * Math.PI) / 2);
  ctx.scale(scale, scale);
  ctx.drawImage(img, -nw / 2, -nh / 2);
  return bake(canvas);
}

export async function flipImage(src: string, axis: 'h' | 'v'): Promise<BakedImage> {
  const img = await loadImage(src);
  const scale = Math.min(1, MAX_BAKE_DIM / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const { canvas, ctx } = makeCanvas(w, h);
  ctx.save();
  if (axis === 'h') {
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
  } else {
    ctx.translate(0, h);
    ctx.scale(1, -1);
  }
  ctx.drawImage(img, 0, 0, w, h);
  ctx.restore();
  return bake(canvas);
}

/** Crop in source-pixel coords; clamped to the raster. Returns the baked region. */
export async function cropImage(src: string, sx: number, sy: number, sw: number, sh: number): Promise<BakedImage> {
  const img = await loadImage(src);
  sx = Math.round(sx);
  sy = Math.round(sy);
  sw = Math.round(sw);
  sh = Math.round(sh);
  sx = Math.min(Math.max(sx, 0), img.naturalWidth - 1);
  sy = Math.min(Math.max(sy, 0), img.naturalHeight - 1);
  sw = Math.min(Math.max(sw, 1), img.naturalWidth - sx);
  sh = Math.min(Math.max(sh, 1), img.naturalHeight - sy);
  const scale = Math.min(1, MAX_BAKE_DIM / Math.max(sw, sh));
  const w = Math.max(1, Math.round(sw * scale));
  const h = Math.max(1, Math.round(sh * scale));
  const { canvas, ctx } = makeCanvas(w, h);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  return bake(canvas);
}

/**
 * Average the pixels in a thin band just outside the bbox (fractions of the
 * page, top-left origin) on the rendered canvas — a guess at the background
 * color behind the image, for cover rects. The canvas backing store is
 * dpr-scaled, so fractions multiply against canvas.width/height directly.
 */
export function sampleCoverColor(
  canvas: HTMLCanvasElement | null,
  bbox: { x0: number; y0: number; x1: number; y1: number },
): string {
  const FALLBACK = '#ffffff';
  try {
    if (!canvas || canvas.width === 0 || canvas.height === 0) return FALLBACK;
    const cw = canvas.width;
    const ch = canvas.height;
    const ex = cw * 0.02;
    const ey = ch * 0.02;
    const rx0 = Math.max(0, Math.round(bbox.x0 * cw - ex));
    const ry0 = Math.max(0, Math.round(bbox.y0 * ch - ey));
    const rx1 = Math.min(cw, Math.round(bbox.x1 * cw + ex));
    const ry1 = Math.min(ch, Math.round(bbox.y1 * ch + ey));
    const ix0 = Math.max(0, Math.round(bbox.x0 * cw));
    const iy0 = Math.max(0, Math.round(bbox.y0 * ch));
    const ix1 = Math.min(cw, Math.round(bbox.x1 * cw));
    const iy1 = Math.min(ch, Math.round(bbox.y1 * ch));
    if (rx1 <= rx0 || ry1 <= ry0) return FALLBACK;
    const ctx = canvas.getContext('2d');
    if (!ctx) return FALLBACK;
    const { data } = ctx.getImageData(rx0, ry0, rx1 - rx0, ry1 - ry0);
    const rowW = rx1 - rx0;
    let r = 0;
    let g = 0;
    let b = 0;
    let n = 0;
    for (let y = 0; y < ry1 - ry0; y++) {
      for (let x = 0; x < rowW; x++) {
        // skip the image itself — sample only the surrounding band
        const inside = x + rx0 >= ix0 && x + rx0 < ix1 && y + ry0 >= iy0 && y + ry0 < iy1;
        if (inside) continue;
        const i = (y * rowW + x) * 4;
        if (data[i + 3] === 0) continue; // unrendered (transparent) pixels
        r += data[i];
        g += data[i + 1];
        b += data[i + 2];
        n++;
      }
    }
    if (n === 0) return FALLBACK;
    const hex = (v: number) => Math.round(v / n).toString(16).padStart(2, '0');
    return `#${hex(r)}${hex(g)}${hex(b)}`;
  } catch {
    return FALLBACK;
  }
}
