import {
  newId,
  strokeWidthsPx
} from "./chunk-XE2K2QRU.js";

// src/core/shapes.ts
function normalizeRect(x0, y0, x1, y1) {
  return {
    x: Math.min(x0, x1),
    y: Math.min(y0, y1),
    w: Math.abs(x1 - x0),
    h: Math.abs(y1 - y0)
  };
}
function isShapeDrag(x0, y0, x1, y1, minPx = 8, cssW = 1e3) {
  return Math.hypot((x1 - x0) * cssW, (y1 - y0) * cssW) >= minPx;
}

// src/core/smoothing.ts
function decimate(samples, minDistPx, aspect) {
  if (samples.length === 0) return [];
  const out = [samples[0]];
  const scale = 1e3;
  for (let i = 1; i < samples.length; i++) {
    const last = out[out.length - 1];
    const dx = (samples[i].x - last.x) * scale;
    const dy = (samples[i].y - last.y) * scale * aspect;
    if (Math.hypot(dx, dy) >= minDistPx) out.push(samples[i]);
  }
  return out;
}
function rdpSimplify(points, epsilonPx, aspect) {
  if (points.length <= 2) return points.slice();
  const scale = 1e3;
  const px = (p) => ({ x: p.x * scale, y: p.y * scale * aspect, ref: p });
  const first = px(points[0]);
  const last = px(points[points.length - 1]);
  const keep = new Array(points.length).fill(false);
  keep[0] = true;
  keep[points.length - 1] = true;
  const stack = [[0, points.length - 1]];
  while (stack.length > 0) {
    const [lo, hi] = stack.pop();
    if (hi - lo < 2) continue;
    const a = px(points[lo]);
    const b = px(points[hi]);
    let maxDist = -1;
    let maxIdx = -1;
    for (let i = lo + 1; i < hi; i++) {
      const c = px(points[i]);
      const d = pointToSegment(c, a, b);
      if (d > maxDist) {
        maxDist = d;
        maxIdx = i;
      }
    }
    if (maxDist > epsilonPx && maxIdx > 0) {
      keep[maxIdx] = true;
      stack.push([lo, maxIdx], [maxIdx, hi]);
    }
  }
  return points.filter((_, i) => keep[i]);
}
function pointToSegment(c, a, b) {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const lenSq = abx * abx + aby * aby;
  let t = lenSq === 0 ? 0 : ((c.x - a.x) * abx + (c.y - a.y) * aby) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const cx = a.x + t * abx;
  const cy = a.y + t * aby;
  return Math.hypot(c.x - cx, c.y - cy);
}
function chaikinSmooth(points, iterations) {
  let pts = points.map((p) => ({ x: p.x, y: p.y, p: p.p ?? 0.5 }));
  for (let it = 0; it < iterations; it++) {
    if (pts.length < 3) break;
    const next = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      next.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25, p: a.p * 0.75 + b.p * 0.25 });
      next.push({ x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75, p: a.p * 0.25 + b.p * 0.75 });
    }
    next.push(pts[pts.length - 1]);
    pts = next;
  }
  return pts;
}
function buildQuadSegments(points) {
  if (points.length < 2) return [];
  const segs = [];
  for (let i = 1; i < points.length - 1; i++) {
    segs.push({
      cx: points[i].x,
      cy: points[i].y,
      x: (points[i].x + points[i + 1].x) / 2,
      y: (points[i].y + points[i + 1].y) / 2
    });
  }
  const n = points.length;
  segs.push({ cx: points[n - 2].x, cy: points[n - 2].y, x: points[n - 1].x, y: points[n - 1].y });
  return segs;
}
function strokeLengthPx(points, aspect) {
  let len = 0;
  const scale = 1e3;
  for (let i = 1; i < points.length; i++) {
    const dx = (points[i].x - points[i - 1].x) * scale;
    const dy = (points[i].y - points[i - 1].y) * scale * aspect;
    len += Math.hypot(dx, dy);
  }
  return len;
}

// src/core/commit.ts
function buildStrokeFromDraft(draft, ctx, id = newId()) {
  const simplified = rdpSimplify(draft.points, 0.6, ctx.aspect);
  const smoothed = chaikinSmooth(simplified, 1);
  const points = smoothed.map((p) => ({ x: p.x, y: p.y, p: p.p }));
  const backing = ctx.cssW * ctx.dpr;
  const basePx = Math.max(1, draft.style.widthFrac * backing);
  const widths = strokeWidthsPx(smoothed, basePx, draft.style.kind).map((w) => w / backing);
  return {
    id,
    kind: draft.style.kind,
    color: draft.style.color,
    widthFrac: draft.style.widthFrac,
    points,
    widths,
    ...draft.t0Ms !== void 0 ? { t0: draft.t0Ms } : {},
    ...draft.t1Ms !== void 0 ? { t1: draft.t1Ms } : {}
  };
}

// src/core/store.ts
function createPageSaver(delayMs = 600, write) {
  let pending = null;
  let timer = null;
  const doFlush = () => {
    timer = null;
    const page = pending;
    pending = null;
    if (page) void write(page);
  };
  return {
    schedule(page) {
      pending = page;
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(doFlush, delayMs);
    },
    flush() {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      const page = pending;
      pending = null;
      return page ? write(page) : Promise.resolve();
    }
  };
}

export {
  normalizeRect,
  isShapeDrag,
  decimate,
  rdpSimplify,
  chaikinSmooth,
  buildQuadSegments,
  strokeLengthPx,
  buildStrokeFromDraft,
  createPageSaver
};
//# sourceMappingURL=chunk-377UU3XM.js.map