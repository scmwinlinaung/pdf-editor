# Changelog

All notable changes to `@winlinaung/ink-engine` are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/); versions
before 0.2.0 were auto-published patch bumps, so their entries are grouped
by the feature that triggered them.

## 0.2.5 — 2026-12-27

### Added
- **Custom color picker** — a rainbow-ringed dot at the end of the pen/
  highlighter palette (and the shape row) opens the platform color picker
  via a hidden `<input type="color">`, so any ink works, not just the 11
  presets. While a non-palette color is active, the dot itself shows it —
  and de-selects as soon as a preset swatch is tapped again.

## 0.2.0 — 2026-12-23

### Added
- **CJS build** — the package is now dual-format. Every subpath (`.`,
  `/core`, `/web`, `/react`, `/pdf`) ships ESM (`.js`) and CommonJS
  (`.cjs`); `require()` / Jest / React Native / older bundler consumers
  work for the first time. ESM resolution is byte-for-byte unchanged.
- **In-package test suite** — 121 vitest checks ported from the repo smoke
  suite: ruler geometry and screen-aware sizing, ink math
  (decimate/simplify/smooth/width/prediction), hit-testing, model
  migration + commit pipeline (incl. live-width passthrough), pixel and
  shape erasing, palm rejection (pen-activity window + contact-size
  classifier), image placement math, PDF burn (text/ink/shapes/images/
  underlay), PDF-import aspect math, and the DOM-free core purity guard.
  `npm test` inside the package now runs them; the repo-level smoke suite
  is unchanged.

### Changed
- **Semver-intent releases** — CI no longer force-bumps a patch on every
  push. An explicit local bump in `package.json` (e.g. `0.2.0`) publishes
  as-is; pushes without one keep the old patch-bump behavior.

## 0.1.17 — 2026-12-21

- **Palm rejection by contact size** — pen-less tablets (Galaxy Tab A7
  Lite + capacitive stylus, finger writers) never emit stylus events, so
  the pen-activity window was inert there and every contact drew, palms
  included. Android digitizers report the touch contact's major axis
  (`PointerEvent.size`/`radiusMax`): a stylus tip is ~15–30px, a finger
  ~55–90px, a palm ~175px+. `noteContactSize` / `palmSizedContact`
  (palm line at 110px) now reject palm-sized touches in auto and strict
  modes; the classifier self-calibrates per session (both a small and a
  large contact seen) so a digitizer reporting one constant size can never
  block all drawing. `InkPointerEvent` grew a `contactPx` field (0 =
  platform doesn't report it); strict mode additionally treats ANY second
  touch while a stroke is live as a palm.

## 0.1.16 — 2026-12-19

- **Pen-up no longer fades strokes** — committed strokes reuse the
  per-sample live widths captured while drawing, so the wet→committed swap
  is pixel-identical; the old re-derivation double-smoothed pressure and
  drew short strokes visibly thinner.
- Committed strokes render through the same quadratic midpoint chain the
  live stroke uses (was: straight chords).

## 0.1.9 – 0.1.15 — 2026-12 (CI auto-bumps)

- **Image elements** — insert, move, corner-resize (aspect-locked), erase,
  undo; toolbar icon opens the chooser directly; a freshly inserted image
  is auto-selected on the Select tool. Core gains `NoteImageItem`,
  `insertImageFrac`, `moveImageFrac`, `resizeImageCornerFrac`,
  `findImageAt`; PDF export burns placed images as XObjects.
- **Instant pen-up ink on full pages** — committed strokes no longer wait
  on the next frame's repaint.
- Desynchronized-canvas hint gated off on Android (visual corruption on
  some digitizers).

## 0.1.5 – 0.1.8 — 2026-12

- `addPage` returns the new page id.
- **Session-wide palm rejection** — pen activity survives note/page
  switches; hover refreshes the rejection window mid-stroke; Pencil-only
  (strict) mode arms instantly once a pen has been seen this session
  (0.1.6–0.1.8).
- Editor theme accent prop.

## 0.1.1 – 0.1.4 — 2026-12

- Auto palm rejection recovers — a finger draws again 2.5s after the pen.
- Ruler becomes a toolbar toggle; thickness and default length scale with
  screen size (clamped).

## 0.1.0 — 2026-12

- Initial publish: pressure-tapered ink model, pixel eraser, ruler
  straightedge, text/shapes, persistence interface (`NoteStore`),
  React editor surface, PDF export + underlay import. DOM-free core —
  React Native-friendly.
