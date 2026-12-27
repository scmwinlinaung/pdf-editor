## 0.4.1

- **Custom color picker** — a rainbow-ringed dot at the end of the pen/
  highlighter palette opens a compact HSV picker panel (saturation/value
  square + hue slider, live preview, Cancel/Apply — no new dependencies,
  no Navigator required). Any ink works, not just the theme's presets;
  while a non-palette color is active, the dot itself shows it, and
  de-selects as soon as a preset dot is tapped again.
- **Material migration** — imports moved from the deprecated
  `package:flutter/material.dart` to the extracted
  `package:material_ui/material_ui.dart` (new dependency), recovering the
  10 pub.dev static-analysis points.

## 0.4.0

- **PDF annotation parity with the npm package.**
  - `importPdfAsNotebook` — PDF bytes → annotatable notebook (one underlay
    page per PDF page, viewport-derived aspects, stored pdf asset). The PDF
    renderer is host-injected: implement `UnderlayDoc` over any Flutter PDF
    plugin (pdfrx, pdfium, …) — the package ships no PDF engine.
  - `NoteEditorView` gained `underlayDoc`: underlay pages paint the
    host-rendered raster behind the ink; ruled lines are suppressed there.
  - `exportNotebookToPdf` — flatten ink strokes (per-segment widths,
    highlighter opacity) and placed images (PNG flattened to JPEG) back
    onto the original PDF pages via the new pdf_toolkit 0.5.0 ink burn.
  - New dependency: `pdf_toolkit ^0.5.0`.

## 0.3.3

- **Library folders** — `NoteNotebook.folderId` (nullable; null = library
  root) mirrors the web app's folder organization. `encodeNotebook` /
  `migrateNotebook` carry the field so JSON written here restores on the site
  and vice versa; round-trip tests pin the contract. Docs-only twin change:
  image `aspect` documented as natural h/w (the convention the geometry always
  consumed) — no Dart behavior change.

## 0.3.2

- **Palm rejection by contact size** — pen-less tablets (Galaxy Tab A7 Lite
  + capacitive stylus, finger writers) never emit stylus events, so the
  pen-activity window was inert there and every contact drew, palms
  included. Android digitizers report the touch contact's major axis
  (`PointerEvent.size`/`radiusMax`, logical px): a stylus tip is ~15–30px, a
  finger ~55–90px, a palm ~175px and up. `noteContactSize` /
  `palmSizedContact` (palm line at 110px) now reject palm-sized touches in
  auto and strict modes; the classifier self-calibrates per session (both a
  small and a large contact seen) so a digitizer reporting one constant size
  can never block all drawing. `InkPointerEvent` grew a `contactPx` field
  (0 = platform doesn't report it); strict mode additionally treats ANY
  second touch while a stroke is live as a palm.
- Package-wide `dart format` refresh (current SDK formatter; no behavior
  changes outside the palm feature).
- `MemoryNoteStore.listNotebooks` tie order is now deterministic —
  same-millisecond `updatedAt` rows keep insertion order (stable sort),
  matching the web twin; Dart's `List.sort` is unstable and could flip rows
  run to run.

## 0.3.1

- **Pen-up no longer fades strokes** — committed strokes now reuse the
  per-sample live widths captured while drawing (`InkSample.wf`), so the
  swap from wet ink to the committed layer is pixel-identical; the old
  re-derivation double-smoothed pressure and drew short strokes visibly
  thinner.
- Committed strokes render through the same quadratic midpoint chain the
  live stroke uses (was: straight chords), web and Flutter.

## 0.3.0

- **Flutter editor, batteries included** — new `ink_engine_flutter.dart`
  entry point exporting a full-screen `NoteEditorView` (pen, highlighter,
  pixel eraser, select + delete, images, undo/redo, page rail, zoom,
  autosave with lifecycle flush), the `InkEngineController` pointer state
  machine (tap-vs-stroke, lazy stroke handoff for palm rejection, pen
  takeover, iOS-style cancel partial-commit, prediction gating, ruler
  straightening), layer painters with a committed-picture cache and
  destination-out-style eraser punch, the `NoteDocController` document
  owner, and `RulerOverlay` (drag/rotate/thickness/length with snap). All
  six Flutter platforms; the page is responsive (fills the lane, 1200 css
  px cap).
- **Persistence**: `createPlatformNoteStore()` — Sembast over the app
  documents directory (io) / IndexedDB (web); the pure core stays at
  `package:ink_engine/ink_engine.dart`, unchanged and widget-free.
- **Theming**: `InkEditorTheme` + `InkEditorThemeScope` — one accent (or
  full palette) recolors the dock, handles, ruler knob, selection chrome,
  and rail ring at runtime; wraps the core `InkTheme` ints.
- **Images**: `prepareImageBytes` (25 MB reject, ≤2048 px stored verbatim,
  oversized downsampled), `ImageCacheFlutter` LRU (32 assets,
  inflight-deduped), injectable `pickImage` (defaults to `file_selector` on
  all platforms).
- **Breaking-ish**: `NoteTool` gains `image` — exhaustive switches over it
  need a case (treat it as an action: open the picker, keep the tool). The
  package now depends on Flutter; pure-Dart/server consumers can pin 0.2.x.
- The old `example/example.dart` ruler snippet moved into this README.

## 0.2.0

- Image elements in notes: `NoteImageItem` (id/assetId/x/y/wFrac/aspect,
  geometry in page fractions, aspect-locked) on `NotePage.images`,
  `AssetKind.image` in the assets store, and JSON codec round-trip parity
  with the web engine — notebooks created on the web (images included)
  load losslessly and old clients preserve unknown image rows on
  re-save via `migratePage`.

## 0.1.9

- README: added a "Buy me a coffee" section (Binance Pay QR). No code changes.

## 0.1.8

- User-resizable ruler math, matching the web overlay: `rulerBarHClamp`
  (screen-derived thickness range `[32, min(96, 15% of min(vw, vh))]` px),
  `rulerMinLenFrac` (140 CSS px floor), and the drag helpers
  `resizeLenFrac` / `resizeBarHPx` (center-fixed axis/perpendicular
  projections) with the new `FracPoint` carrier. Pure — no API breaks.

## 0.1.7

- No API changes — formatter-clean `json_codec.dart` + `memory_store.dart`
  (pub.dev static analysis was scoring these 40/50).

## 0.1.6

- `InkTheme` — accent + pen palette for hosts building their own editor
  chrome (the package ships no widgets). `withAccent` for the one-line
  retheme; defaults mirror the web editor. Colors are 0xAARRGGBB ints, so
  the package stays Flutter-free — wrap in `Color(...)` at the boundary.
- `penSeenThisSession()` — the basis for a "pencil only" input rule: once
  a stylus has been seen, hosts can reject every touch regardless of the
  auto window (for styluses that don't emit hover events).

## 0.1.5

- Palm rejection decision helpers — `notePenActivity`, `palmRejectsTouch`,
  `resetPenActivity`, `palmRejectWindowMs`. Session-global pen state: call
  `notePenActivity` from stylus pointer events (contact or hover), reject
  touches while the window is alive so a resting palm never draws. Mirrors
  the web engine's rule exactly.

## 0.1.4

- JSON encoders — `encodeNotebook`, `encodePage`, `encodeAsset`, `encodeSyncMeta`,
  plus `encodePageJson`/`decodePageJson` text helpers. Field-for-field
  compatible with the web app's store and backup bundles (round-trip
  tested through the migration API), so notes move both ways between
  Flutter and the web engine.
- `MemoryNoteStore` — batteries-included reference `NoteStore` over plain
  maps (tests, previews, and the template for real stores).
- README: Saving notes recipe — MemoryNoteStore quickstart and a
  file-backed store pattern using the codec.

## 0.1.3

- README: embed the engine demo GIF.

## 0.1.2

- Screen-aware ruler sizing, mirroring `@winlinaung/ink-engine`: `rulerBarH`
  scales bar thickness with the viewport (clamped 40–64 px), `defaultLenFrac`
  keeps the default bar ≥ 260 px wide on small screens (clamped 0.5–0.6 of
  page width), and `RulerState.barHPx` carries thickness so edge math stays in
  sync with the UI. Ticks scale in length, not spacing.
- Package layout for pub.dev: added `example/`, short description, repository
  deep link.

## 0.1.1

- Full dartdoc documentation for every public API element.

## 0.1.0

- Initial release: pure Dart port of the `@winlinaung/ink-engine` core —
  stroke smoothing/simplification, pressure + velocity widths, pixel eraser,
  hit-testing, ruler geometry, trajectory prediction, note document model
  with JSON migration, and the `NoteStore`/`PageSaver` persistence contract.
