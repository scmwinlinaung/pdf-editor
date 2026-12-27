# ink_engine

![The ink engine's Flutter editor: handwriting with pressure taper, highlighter, custom color picking, pixel eraser, ruler straightening, stroke select/delete, image insert/move/resize, page ops, and live accent theming](https://raw.githubusercontent.com/scmwinlinaung/pdf-editor/main/docs/ink_engine_flutter_demo.gif)

The Dart port of `@winlinaung/ink-engine` — the ink capture math, note
document model, and a batteries-included Flutter notes editor behind a
Notability-style notes app. One package, two ways to use it:

1. **Embed the editor** — `NoteEditorView` gives you the whole writing
   experience (pen, highlighter, eraser, ruler, images, pages, persistence)
   on all six Flutter platforms, in about five lines.
2. **Use the core à la carte** — `package:ink_engine/ink_engine.dart` is a
   DOM-free, widget-free pure Dart library: stroke geometry, pressure and
   velocity widths, pixel eraser, hit-testing, ruler math, palm rejection,
   prediction, and the storage contract. Build your own UI on top.

## Install

```yaml
dependencies:
  ink_engine: ^0.3.0
```

From 0.3.0 the package depends on Flutter (the editor surface lives beside
the core). Server-side / pure-Dart consumers who only want the math can pin
`0.2.x` — the core API there is unchanged, and everything below marked
*core* works the same in both.

## The Flutter editor (`ink_engine_flutter.dart`)

The demo above is the package's own example app running on macOS. What's in
the box:

- **Pen & highlighter** — pressure EMA + velocity taper widths, per-point
  rendering, 11-color palette plus a custom color picker, three width presets.
- **Pixel eraser** — Notability-style: splits crossed strokes exactly at the
  eraser boundary; tapping erases what's under the tip; atomic whole-image
  erase too.
- **Select** — tap a stroke or image, floating delete pill, per-gesture undo
  snapshots.
- **Images** — insert from a picker, aspect-locked move/resize by corner,
  delete; bytes are prepared (25 MB cap, ≤2048 px kept verbatim, oversized
  downsampled) and cached in an LRU keyed by asset id.
- **Ruler** — draggable/rotatable/resizable straightedge; strokes drawn
  along the ticked edge commit as straight lines, stray strokes fall back to
  freehand.
- **Palm rejection** — `auto` (2.5 s stylus window + palm-SIZE rejection for
  pen-less tablets), `strict` (pencil only; any second touch while writing is
  a palm), `off`.
- **Undo/redo** (cap 49 per page), page rail with add/duplicate/delete,
  zoom, autosave with lifecycle flush.
- **Runtime theming** — pass a new `InkEditorTheme` and every chip, handle,
  knob, and selection ring recolors.

Platforms: **iOS, Android, macOS, Windows, Linux, Web** — the editor is
responsive (the page fills the lane up to 1200 css px; phones get a fitting
page), and persistence uses Sembast: app documents on io platforms,
IndexedDB on web.

### Embed it

```dart
import 'package:flutter/material.dart';
import 'package:ink_engine/ink_engine_flutter.dart';

Future<void> main() async {
  final store = await createPlatformNoteStore();
  final doc = NoteDocController(store: store);
  await doc.load(null); // most recent notebook, or create one
  runApp(MaterialApp(
    home: NoteEditorView(doc: doc, onClose: () async {
      await doc.flush();
    }),
  ));
}
```

`NoteEditorView` is host-configurable: `theme` (accent + palette),
`pickImage` (defaults to `file_selector`; inject a camera/gallery picker or
a test fake), `imageCache` (share one LRU across editors/thumbnails),
`onPenSeen` (persist to pre-arm strict palm mode), and `confirmDelete`
(page-delete gate).

### Theme it — including at runtime

```dart
// one color, everything follows (dock, handles, ruler knob, rail ring…)
const theme = InkEditorTheme().withAccent(0xFF16A34A);

NoteEditorView(doc: doc, theme: theme, onClose: _done)
// later, from any state change — the whole chrome recolors:
setState(() => _theme = _theme.withAccent(0xFFDC2626));
```

`InkEditorTheme` wraps the core `InkTheme` (colors as 0xAARRGGBB ints), so
the same palette serializes for non-UI code. Widgets below the editor read
live values through `InkEditorThemeScope.of(context)`.

## The core à la carte (`ink_engine.dart`)

Zero platform dependencies — the same math that drives the editor above,
usable from the server, tests, or your own renderer:

- **Stroke geometry** (`smoothing`): decimation, Ramer–Douglas–Peucker
  simplification, Chaikin corner smoothing, quadratic flattening — all
  aspect-corrected in a virtual 1000px-wide page space.
- **Pressure + velocity widths** (`width`): pressure EMA, velocity taper,
  per-point widths for faithful PDF burn.
- **Pixel eraser** (`erase`): line-circle splitting so straightened strokes
  split exactly at the eraser boundary, Notability-style.
- **Hit-testing** (`hitTest`): distance to polylines, topmost-stroke and
  image-bbox lookup.
- **Ruler** (`ruler`): 45-degree snapping, edge projection, stroke
  straightening, screen-aware bar sizing.
- **Trajectory prediction** (`predict`): damped linear extrapolation to cut
  perceived stylus latency.
- **Palm rejection** (`palm_rejection`): session-global stylus tracking —
  feed it every stylus event (contact or hover) and reject touches while
  the window is alive, so a resting palm never draws. Plus contact-SIZE
  rejection (`noteContactSize` / `palmSizedContact`, 110px palm line,
  self-calibrating) for pen-less tablets where no stylus events ever fire.
  Identical rule to the web engine; survives page and note switches.
- **Note document model** (`model`): notebooks / pages / strokes / texts /
  shapes / images in page fractions, with tolerant migration from raw
  decoded JSON.
- **JSON encoding** (`json_codec`): `encodeNotebook` / `encodePage` /
  `encodeAsset` / `encodeSyncMeta` — field-for-field compatible with the
  web app's store and backup bundles, so notes move both ways between
  Flutter and the web engine.
- **Storage** (`store`, `memory_store`): the platform-neutral `NoteStore`
  interface plus a debounced `PageSaver`, and a batteries-included
  `MemoryNoteStore` reference implementation.
- **Theming** (`theme`): `InkTheme` accent + pen palette; `withAccent` for a
  one-line retheme. Defaults mirror the web editor.

### Usage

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

### Ruler: straighten a wobbly stroke

```dart
// Ambient ruler thickness from the viewport (clamped to 40..64 px).
final barH = rulerBarH(1280, 720); // 54
final ruler =
    RulerState(xF: 0.5, yF: 0.4, angle: 0, lenFrac: 0.6, barHPx: barH);

// The ticked (top) drawing edge, in page fractions.
final edge = rulerEdgeLine(ruler, 800, 600);

// A wobbly draft drawn near the edge…
final draft = [
  InkSample(x: 0.2, y: edge.y0 + 0.004, p: 0.5, t: 0),
  InkSample(x: 0.5, y: edge.y0 - 0.002, p: 0.6, t: 12),
  InkSample(x: 0.8, y: edge.y0 + 0.003, p: 0.5, t: 24),
];

// …snaps to a straight segment when every sample hugs the edge.
final seg = straightenStroke(edge, draft, rulerTolPx, 800, 600);
```

### Saving notes

For tests and previews, use the built-in store — no setup:

```dart
final store = MemoryNoteStore();
await store.putNotebook(nb);
await store.putPage(page);
final pages = await store.listPages(nb.id); // sorted by page order
```

For real persistence, implement the same `NoteStore` interface over your
platform's storage — or use the ready-made one:
`createPlatformNoteStore()` (Sembast over app documents / IndexedDB) is what
the editor uses. Building your own, the recipe is one JSON file per notebook
plus one per page:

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

## Not included (yet)

Text items, shape tools, PDF underlay/import/export, and audio recording are
deferred — the seams are in place (the dock row is list-driven, the renderer
has shape hooks, the paper painter accepts an underlay). The npm package's
browser/React layer stays npm-side; this package's editor is the Flutter
equivalent.

## Buy me a coffee ☕

If this package has been helpful to you, please kindly consider supporting its
development by buying me a coffee — it would truly mean a lot! You can send
$10 via **Binance Pay** by scanning the QR code below with the Binance app.
Thank you very much for your kind support! 🙏

![Binance Pay QR — scan with the Binance app to send $10](https://raw.githubusercontent.com/scmwinlinaung/pdf-editor/main/assets/binance-coffee-qr.jpg)

MIT
