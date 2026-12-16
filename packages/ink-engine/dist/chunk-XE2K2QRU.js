// src/core/width.ts
function effectivePressure(p, pointerType) {
  if (pointerType !== "pen") return 0.5;
  if (!Number.isFinite(p) || p <= 0) return 0.35;
  return Math.min(1, Math.max(0.05, p));
}
function smoothPressure(prev, next, alpha = 0.35) {
  return prev * (1 - alpha) + next * alpha;
}
function segmentWidthPx(o) {
  if (o.kind === "highlighter") return o.baseWidthPx * 4.5;
  const pressureResp = 0.55 + 0.75 * o.pressure;
  const taper = Math.min(1.2, Math.max(0.75, 1.15 - o.speedPxPerMs * 0.02));
  const raw = o.baseWidthPx * pressureResp * taper;
  return o.prevPx > 0 ? o.prevPx * 0.7 + raw * 0.3 : raw;
}
function strokeWidthsPx(samples, baseWidthPx, kind) {
  const out = [];
  let prev = 0;
  let pressure = samples.length > 0 ? samples[0].p : 0.5;
  for (let i = 0; i < samples.length; i++) {
    pressure = smoothPressure(pressure, samples[i].p);
    const w = segmentWidthPx({
      baseWidthPx,
      pressure,
      speedPxPerMs: 0,
      prevPx: prev,
      kind
    });
    out.push(w);
    prev = w;
  }
  return out;
}

// src/core/predict.ts
function predictPoint(samples, now, horizonMs = 32) {
  const n = samples.length;
  if (n < 2) return null;
  const a = samples[Math.max(0, n - 4)];
  const b = samples[n - 1];
  const dt = b.t - a.t;
  if (dt <= 0) return null;
  const sinceLast = now - b.t;
  if (sinceLast > 100) return null;
  const vx = (b.x - a.x) / dt;
  const vy = (b.y - a.y) / dt;
  const speed = Math.hypot(vx, vy);
  if (speed < 1e-5) return null;
  const horizon = horizonMs * Math.max(0.35, Math.min(1, 1.6 - speed * 2));
  return { x: b.x + vx * horizon, y: b.y + vy * horizon };
}

// src/core/hitTest.ts
function distToSegmentPx(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  let t = lenSq === 0 ? 0 : ((px - ax) * abx + (py - ay) * aby) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * abx;
  const cy = ay + t * aby;
  return Math.hypot(px - cx, py - cy);
}
function strokeHitDistance(stroke, xF, yF, aspect) {
  const scale = 1e3;
  const px = xF * scale;
  const py = yF * scale * aspect;
  let min = Infinity;
  const pts = stroke.points;
  for (let i = 1; i < pts.length; i++) {
    const d = distToSegmentPx(
      px,
      py,
      pts[i - 1].x * scale,
      pts[i - 1].y * scale * aspect,
      pts[i].x * scale,
      pts[i].y * scale * aspect
    );
    if (d < min) min = d;
  }
  if (pts.length === 1) {
    min = Math.hypot(px - pts[0].x * scale, py - pts[0].y * scale * aspect);
  }
  return min;
}
function strokeBBox(stroke, padFrac = 0) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of stroke.points) {
    if (p.x < x0) x0 = p.x;
    if (p.y < y0) y0 = p.y;
    if (p.x > x1) x1 = p.x;
    if (p.y > y1) y1 = p.y;
  }
  return { x0: x0 - padFrac, y0: y0 - padFrac, x1: x1 + padFrac, y1: y1 + padFrac };
}
function findStrokeAt(strokes, xF, yF, tolFrac, aspect) {
  const tolPx = tolFrac * 1e3;
  for (let i = strokes.length - 1; i >= 0; i--) {
    const stroke = strokes[i];
    const bb = strokeBBox(stroke, tolFrac);
    if (xF < bb.x0 || xF > bb.x1 || yF < bb.y0 || yF > bb.y1) continue;
    if (strokeHitDistance(stroke, xF, yF, aspect) <= tolPx) return stroke;
  }
  return null;
}

// src/core/model.ts
var NOTE_SCHEMA_VERSION = 1;
var PAPER_ASPECTS = {
  a4: 1.4142,
  letter: 1.2941,
  square: 1
};
function newId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `n-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
function createNotebook(name, paper = "a4", ruled = true) {
  const now = Date.now();
  return {
    id: newId(),
    v: NOTE_SCHEMA_VERSION,
    name: name.trim() || "Untitled note",
    createdAt: now,
    updatedAt: now,
    paper,
    ruled,
    pageCount: 0,
    audioIds: []
  };
}
function createPage(notebookId, order, aspect) {
  return {
    id: newId(),
    notebookId,
    order,
    aspect,
    strokes: [],
    texts: [],
    shapes: [],
    rev: 1,
    updatedAt: Date.now()
  };
}
function clonePage(page) {
  return typeof structuredClone === "function" ? structuredClone(page) : JSON.parse(JSON.stringify(page));
}
var PAPERS = ["a4", "letter", "square"];
function isFiniteIn(v, lo = 0, hi = 1) {
  return typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi;
}
function migrateNotebook(raw) {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw;
  const id = typeof r.id === "string" ? r.id : null;
  if (!id) return null;
  const paper = PAPERS.includes(r.paper) ? r.paper : "a4";
  const audioIds = Array.isArray(r.audioIds) ? r.audioIds.filter((s) => typeof s === "string") : [];
  return {
    id,
    v: NOTE_SCHEMA_VERSION,
    name: typeof r.name === "string" && r.name.trim() ? r.name : "Untitled note",
    createdAt: typeof r.createdAt === "number" ? r.createdAt : Date.now(),
    updatedAt: typeof r.updatedAt === "number" ? r.updatedAt : Date.now(),
    paper,
    ruled: r.ruled !== false,
    pageCount: typeof r.pageCount === "number" && r.pageCount >= 0 ? Math.floor(r.pageCount) : 0,
    thumbAssetId: typeof r.thumbAssetId === "string" ? r.thumbAssetId : void 0,
    audioIds
  };
}
var INK_KINDS = ["pen", "highlighter"];
function migratePage(raw) {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw;
  const id = typeof r.id === "string" ? r.id : null;
  const notebookId = typeof r.notebookId === "string" ? r.notebookId : null;
  if (!id || !notebookId) return null;
  const strokes = Array.isArray(r.strokes) ? r.strokes.map((s) => migrateStroke(s)).filter((s) => s !== null) : [];
  const texts = Array.isArray(r.texts) ? r.texts : [];
  const shapes = Array.isArray(r.shapes) ? r.shapes : [];
  const rev = typeof r.rev === "number" && r.rev >= 1 ? Math.floor(r.rev) : 1;
  const aspect = typeof r.aspect === "number" && r.aspect > 0 ? r.aspect : PAPER_ASPECTS.a4;
  return {
    id,
    notebookId,
    order: typeof r.order === "number" ? r.order : 0,
    aspect,
    strokes,
    texts,
    shapes,
    underlay: migrateUnderlay(r.underlay),
    ocr: migrateOcr(r.ocr),
    rev,
    updatedAt: typeof r.updatedAt === "number" ? r.updatedAt : Date.now()
  };
}
function migrateUnderlay(raw) {
  if (typeof raw !== "object" || raw === null) return void 0;
  const r = raw;
  if (typeof r.assetId !== "string" || typeof r.pageIndex !== "number" || r.pageIndex < 0) {
    return void 0;
  }
  return { assetId: r.assetId, pageIndex: Math.floor(r.pageIndex) };
}
function migrateOcr(raw) {
  if (typeof raw !== "object" || raw === null) return void 0;
  const r = raw;
  if (typeof r.text !== "string" || typeof r.rev !== "number") return void 0;
  return { text: r.text, rev: Math.floor(r.rev), doneAt: typeof r.doneAt === "number" ? r.doneAt : Date.now() };
}
function migrateStroke(raw) {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw;
  if (typeof r.id !== "string" || !Array.isArray(r.points) || r.points.length === 0) return null;
  const points = [];
  for (const p of r.points) {
    if (typeof p !== "object" || p === null) continue;
    const q = p;
    if (!isFiniteIn(q.x) || !isFiniteIn(q.y)) continue;
    points.push({ x: q.x, y: q.y, p: isFiniteIn(q.p ?? -1) ? q.p : void 0 });
  }
  if (points.length === 0) return null;
  return {
    id: r.id,
    kind: INK_KINDS.includes(r.kind) ? r.kind : "pen",
    color: typeof r.color === "string" ? r.color : "#1f2937",
    widthFrac: isFiniteIn(r.widthFrac, 5e-4, 0.2) ? r.widthFrac : 4e-3,
    points,
    widths: Array.isArray(r.widths) ? r.widths : void 0,
    audioId: typeof r.audioId === "string" ? r.audioId : void 0,
    t0: typeof r.t0 === "number" ? r.t0 : void 0,
    t1: typeof r.t1 === "number" ? r.t1 : void 0
  };
}

// src/core/erase.ts
var MIN_PIECE_LEN_PX = 6;
var SCALE = 1e3;
function keptRanges(ax, ay, bx, by, cx, cy, r) {
  const dx = ax - cx;
  const dy = ay - cy;
  const ex = bx - ax;
  const ey = by - ay;
  const a2 = ex * ex + ey * ey;
  const b2 = 2 * (dx * ex + dy * ey);
  const c2 = dx * dx + dy * dy - r * r;
  if (a2 < 1e-9) return c2 > 0 ? [[0, 1]] : [];
  const disc = b2 * b2 - 4 * a2 * c2;
  if (disc <= 0) {
    return c2 > 0 ? [[0, 1]] : [];
  }
  const sq = Math.sqrt(disc);
  const tLo = Math.max(0, (-b2 - sq) / (2 * a2));
  const tHi = Math.min(1, (-b2 + sq) / (2 * a2));
  if (tLo >= 1 || tHi <= 0) return [[0, 1]];
  const out = [];
  if (tLo > 0) out.push([0, tLo]);
  if (tHi < 1) out.push([tHi, 1]);
  return out;
}
var BREAK = /* @__PURE__ */ Symbol("break");
function strokeLengthPx(points, aspect) {
  let len = 0;
  for (let i = 1; i < points.length; i++) {
    const dx = (points[i].x - points[i - 1].x) * SCALE;
    const dy = (points[i].y - points[i - 1].y) * SCALE * aspect;
    len += Math.hypot(dx, dy);
  }
  return len;
}
function eraseAtPoint(strokes, xF, yF, radiusPx, aspect) {
  const removedIds = [];
  const added = [];
  const px = xF * SCALE;
  const py = yF * SCALE * aspect;
  const radiusFrac = radiusPx / SCALE;
  for (const stroke of strokes) {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const p of stroke.points) {
      if (p.x < x0) x0 = p.x;
      if (p.y < y0) y0 = p.y;
      if (p.x > x1) x1 = p.x;
      if (p.y > y1) y1 = p.y;
    }
    if (xF < x0 - radiusFrac || xF > x1 + radiusFrac || yF < y0 - radiusFrac || yF > y1 + radiusFrac) {
      continue;
    }
    const pts = stroke.points;
    const widths = stroke.widths ?? pts.map(() => stroke.widthFrac);
    const interp = (a, b, t, w) => ({
      pt: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, p: a.p },
      w
    });
    if (pts.length === 1) {
      const d = Math.hypot(px - pts[0].x * SCALE, py - pts[0].y * SCALE * aspect);
      if (d <= radiusPx) removedIds.push(stroke.id);
      continue;
    }
    const seq = [{ pt: pts[0], w: widths[0] }];
    let touched = false;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const hot = distToSegmentPx(px, py, a.x * SCALE, a.y * SCALE * aspect, b.x * SCALE, b.y * SCALE * aspect) <= radiusPx;
      if (!hot) {
        seq.push({ pt: b, w: widths[i] });
        continue;
      }
      touched = true;
      const ranges = keptRanges(
        a.x * SCALE,
        a.y * SCALE * aspect,
        b.x * SCALE,
        b.y * SCALE * aspect,
        px,
        py,
        radiusPx
      );
      for (const [t0, t1] of ranges) {
        if (t0 > 0) {
          seq.push(BREAK);
          seq.push(interp(a, b, t0, widths[i]));
        }
        seq.push(interp(a, b, t1, widths[i]));
        if (t1 === 1) seq.push({ pt: b, w: widths[i] });
      }
      if (ranges.length === 0) seq.push(BREAK);
    }
    if (!touched) continue;
    removedIds.push(stroke.id);
    let run = [];
    const items = [...seq, BREAK];
    for (const item of items) {
      if (item === BREAK) {
        if (run.length >= 2 && strokeLengthPx(run.map((s) => s.pt), aspect) >= MIN_PIECE_LEN_PX) {
          added.push({
            ...stroke,
            id: newId(),
            points: run.map((s) => s.pt),
            widths: run.map((s) => s.w)
          });
        }
        run = [];
      } else {
        run.push(item);
      }
    }
  }
  return { removedIds, added };
}
function shapeSegments(shape, aspect) {
  const X = (f) => f * SCALE;
  const Y = (f) => f * SCALE * aspect;
  if (shape.kind === "line") {
    return [
      [
        { x: X(shape.x0), y: Y(shape.y0) },
        { x: X(shape.x1), y: Y(shape.y1) }
      ]
    ];
  }
  const x0 = Math.min(shape.x0, shape.x1);
  const x1 = Math.max(shape.x0, shape.x1);
  const y0 = Math.min(shape.y0, shape.y1);
  const y1 = Math.max(shape.y0, shape.y1);
  if (shape.kind === "rect") {
    const tl = { x: X(x0), y: Y(y0) };
    const tr = { x: X(x1), y: Y(y0) };
    const br = { x: X(x1), y: Y(y1) };
    const bl = { x: X(x0), y: Y(y1) };
    return [
      [tl, tr],
      [tr, br],
      [br, bl],
      [bl, tl]
    ];
  }
  const cx = X((x0 + x1) / 2);
  const cy = Y((y0 + y1) / 2);
  const rx = X(Math.abs(x1 - x0) / 2);
  const ry = Y(Math.abs(y1 - y0) / 2);
  const segs = [];
  const N = 64;
  let prev = { x: cx + rx, y: cy };
  for (let i = 1; i <= N; i++) {
    const a = i / N * Math.PI * 2;
    const cur = { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) };
    segs.push([prev, cur]);
    prev = cur;
  }
  return segs;
}
function findShapeAt(shapes, xF, yF, radiusPx, aspect) {
  const px = xF * SCALE;
  const py = yF * SCALE * aspect;
  for (const shape of shapes) {
    const x0 = Math.min(shape.x0, shape.x1) * SCALE;
    const x1 = Math.max(shape.x0, shape.x1) * SCALE;
    const y0 = Math.min(shape.y0, shape.y1) * SCALE * aspect;
    const y1 = Math.max(shape.y0, shape.y1) * SCALE * aspect;
    const pad = radiusPx + 4;
    if (px < x0 - pad || px > x1 + pad || py < y0 - pad || py > y1 + pad) continue;
    const reach = radiusPx + shape.widthFrac * SCALE / 2;
    for (const [a, b] of shapeSegments(shape, aspect)) {
      if (distToSegmentPx(px, py, a.x, a.y, b.x, b.y) <= reach) return shape.id;
    }
  }
  return null;
}

// src/core/ruler.ts
var RULER_BAR_H_PX = 34;
var RULER_TOL_PX = 10;
var SNAP_STEP = Math.PI / 4;
var SNAP_TOL_RAD = 3 * Math.PI / 180;
function snapAngle(angle) {
  const nearest = Math.round(angle / SNAP_STEP) * SNAP_STEP;
  return Math.abs(angle - nearest) <= SNAP_TOL_RAD ? nearest : angle;
}
var DEFAULT_RULER = { xF: 0.3, yF: 0.35, angle: 0, lenFrac: 0.5 };
function rulerEdgeLine(ruler, cssW, cssH, barH = RULER_BAR_H_PX) {
  const cx = ruler.xF * cssW;
  const cy = ruler.yF * cssH;
  const cos = Math.cos(ruler.angle);
  const sin = Math.sin(ruler.angle);
  const half = ruler.lenFrac * cssW / 2;
  const off = -barH / 2;
  const ax = cx - cos * half - sin * off;
  const ay = cy - sin * half + cos * off;
  const bx = cx + cos * half - sin * off;
  const by = cy + sin * half + cos * off;
  return { x0: ax / cssW, y0: ay / cssH, x1: bx / cssW, y1: by / cssH };
}
function rulerTicks(lenPx) {
  const ticks = [];
  const majors = Math.floor(lenPx / 40);
  for (let i = 0; i <= majors; i += 1) {
    const x = i * 40;
    ticks.push({ x, len: 13, label: String(i) });
    if (i < majors) {
      ticks.push({ x: x + 20, len: 8 });
      for (const minor of [10, 30]) {
        if (x + minor < lenPx) ticks.push({ x: x + minor, len: 5 });
      }
    }
  }
  return ticks;
}
function projectOnEdge(pt, edge, cssW, cssH) {
  const px = pt.x * cssW;
  const py = pt.y * cssH;
  const ax = edge.x0 * cssW;
  const ay = edge.y0 * cssH;
  const bx = edge.x1 * cssW;
  const by = edge.y1 * cssH;
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
  const qx = ax + t * dx;
  const qy = ay + t * dy;
  return { x: qx / cssW, y: qy / cssH, distPx: Math.hypot(px - qx, py - qy) };
}
function straightenStroke(edge, points, tolPx, cssW, cssH) {
  if (!edge || points.length < 2) return null;
  const first = points[0];
  const last = points[points.length - 1];
  const a = projectOnEdge(first, edge, cssW, cssH);
  const b = projectOnEdge(last, edge, cssW, cssH);
  for (const p of points) {
    if (projectOnEdge(p, edge, cssW, cssH).distPx > tolPx) return null;
  }
  return { x0: a.x, y0: a.y, x1: b.x, y1: b.y, p0: first.p, p1: last.p };
}

export {
  effectivePressure,
  smoothPressure,
  segmentWidthPx,
  strokeWidthsPx,
  predictPoint,
  distToSegmentPx,
  strokeHitDistance,
  strokeBBox,
  findStrokeAt,
  NOTE_SCHEMA_VERSION,
  PAPER_ASPECTS,
  newId,
  createNotebook,
  createPage,
  clonePage,
  migrateNotebook,
  migratePage,
  eraseAtPoint,
  shapeSegments,
  findShapeAt,
  RULER_BAR_H_PX,
  RULER_TOL_PX,
  snapAngle,
  DEFAULT_RULER,
  rulerEdgeLine,
  rulerTicks,
  projectOnEdge,
  straightenStroke
};
//# sourceMappingURL=chunk-XE2K2QRU.js.map