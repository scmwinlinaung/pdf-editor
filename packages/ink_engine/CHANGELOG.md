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
