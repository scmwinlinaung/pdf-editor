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
