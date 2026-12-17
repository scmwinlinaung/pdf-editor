# ink_engine

![The ink engine in action: pressure-tapered handwriting, a ruler straightedge snapping strokes straight, and the pixel eraser](https://raw.githubusercontent.com/scmwinlinaung/pdf-editor/main/packages/ink-engine/docs/demo.gif)

The pure Dart port of the `@winlinaung/ink-engine` core — the DOM-free ink
capture math and note document model behind a Notability-style notes app.
Zero dependencies, runs anywhere Dart runs (Flutter, web via WASM/JS
interop, server).

## What's inside

- **Stroke geometry** (`smoothing`): decimation, Ramer–Douglas–Peucker
  simplification, Chaikin corner smoothing, quadratic flattening — all
  aspect-corrected in a virtual 1000px-wide page space.
- **Pressure + velocity widths** (`width`): pressure EMA, velocity taper,
  per-point widths for faithful PDF burn.
- **Pixel eraser** (`erase`): line-circle splitting so straightened strokes
  split exactly at the eraser boundary, Notability-style.
- **Hit-testing** (`hitTest`): distance to polylines, topmost-stroke lookup.
- **Ruler** (`ruler`): 45-degree snapping, edge projection, stroke
  straightening.
- **Trajectory prediction** (`predict`): damped linear extrapolation to cut
  perceived stylus latency.
- **Note document model** (`model`): notebooks / pages / strokes / texts /
  shapes in page fractions, with tolerant migration from raw decoded JSON.
- **Storage contract** (`store`): platform-neutral `NoteStore` interface plus
  a debounced `PageSaver` — hosts implement it over sqflite, IndexedDB, or an
  in-memory map.

## Not included (by design)

The npm package's `web/`, `react/`, and `pdf/` layers are browser and React
specific. Their Flutter equivalents — canvas rendering via `CustomPainter`,
gesture handling, PDF underlay drawing — belong to the consuming app.

## Install

```yaml
dependencies:
  ink_engine: ^0.1.0
```

## Usage

```dart
import 'package:ink_engine/ink_engine.dart';

// commit a finished draft: simplify -> smooth -> per-point widths
final stroke = buildStrokeFromDraft(
  StrokeDraft(
    points: samples,
    style: const InkStyle(kind: InkToolKind.pen, color: '#1f2937', widthFrac: 0.004),
    t0Ms: 0,
    t1Ms: 320,
  ),
  const CommitCtx(cssW: 800, dpr: 2, aspect: 1.4142),
);

// pixel eraser: split strokes at the eraser circle
final delta = eraseAtPoint(page.strokes, 0.42, 0.31, 18, page.aspect);

// geometry lives in page fractions, so it survives resize and zoom
final hit = findStrokeAt(page.strokes, 0.5, 0.25, 0.01, page.aspect);
```

Coordinate convention: positions are page fractions (0..1, top-left origin);
distances compare in a virtual 1000px-wide space scaled by the page aspect
(height/width), so A4-style pages measure correctly.

MIT
