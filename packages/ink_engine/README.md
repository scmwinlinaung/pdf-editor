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
- **Palm rejection** (`palm_rejection`): session-global stylus tracking —
  feed it every stylus event (contact or hover) and reject touches while
  the window is alive, so a resting palm never draws. Identical rule to
  the web engine; survives page and note switches.
- **Note document model** (`model`): notebooks / pages / strokes / texts /
  shapes in page fractions, with tolerant migration from raw decoded JSON.
- **JSON encoding** (`json_codec`): `encodeNotebook` / `encodePage` /
  `encodeAsset` / `encodeSyncMeta` — field-for-field compatible with the
  web app's store and backup bundles, so notes move both ways between
  Flutter and the web engine.
- **Storage** (`store`, `memory_store`): the platform-neutral `NoteStore`
  interface plus a debounced `PageSaver`, and a batteries-included
  `MemoryNoteStore` reference implementation.
- **Theming** (`theme`): `InkTheme` accent + pen palette for hosts building
  their own editor chrome; `withAccent` for a one-line retheme. Defaults
  mirror the web editor.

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

## Saving notes

For tests and previews, use the built-in store — no setup:

```dart
import 'package:ink_engine/ink_engine.dart';

final store = MemoryNoteStore();
await store.putNotebook(nb);
await store.putPage(page);
final pages = await store.listPages(nb.id); // sorted by page order
```

For real persistence, implement the same `NoteStore` interface over your
platform's storage. The JSON codec does the encoding for you — the recipe is
one JSON file per notebook plus one per page:

```dart
import 'dart:convert';
import 'dart:io';

class FileNoteStore implements NoteStore {
  FileNoteStore(this.dir);
  final Directory dir;

  File _file(String name) => File('${dir.path}/$name');

  Future<void> _put(String name, Map<String, dynamic> data) =>
      _file(name).writeAsString(jsonEncode(data));

  @override
  Future<void> putPage(NotePage page) => _put('page-${page.id}.json', encodePage(page));

  Future<NotePage?> _loadPage(String id) async {
    // on Flutter, point dir at getApplicationDocumentsDirectory()
    final f = _file('page-$id.json');
    if (!await f.exists()) return null;
    return migratePage(jsonDecode(await f.readAsString()) as Map<String, dynamic>);
  }

  // the remaining NoteStore members follow the same
  // encode → write / read → migrate pattern; MemoryNoteStore's source is
  // the reference for ordering and cascade semantics.
}
```

Round-trip: `encodePage` → `migratePage` is lossless (tested), and the
output is byte-compatible with the web app's store — a notebook saved here
can be restored in a browser notes app and back.

## Buy me a coffee ☕

If this package has been helpful to you, please kindly consider supporting its
development by buying me a coffee — it would truly mean a lot! You can send
$10 via **Binance Pay** by scanning the QR code below with the Binance app.
Thank you very much for your kind support! 🙏

![Binance Pay QR — scan with the Binance app to send $10](https://raw.githubusercontent.com/scmwinlinaung/pdf-editor/main/assets/binance-coffee-qr.jpg)

MIT
