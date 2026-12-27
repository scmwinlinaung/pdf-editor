# @winlinaung/ink-engine

![The ink engine in action: pressure-tapered handwriting, a ruler straightedge snapping strokes straight, a custom color picked from the palette, and the pixel eraser](https://raw.githubusercontent.com/scmwinlinaung/pdf-editor/main/packages/ink-engine/docs/demo.gif)

**The ink engine behind [pdfeditor.asia](https://pdfeditor.asia)'s notes app — now yours.**
Everything a note-taking product needs to feel expensive: pressure-tapered handwriting
that looks inked, not drawn; a pixel eraser that splits strokes exactly; a ruler
straightedge that snaps wobbly lines perfectly straight; an 11-color palette with a
custom color picker for any ink you like; audio-linked strokes; PDF export.
100% client-side — nothing uploads, nothing phones home, works offline.

Core note-taking engine: pressure-tapered ink capture, a Notability-style pixel eraser, a
ruler straightedge that straightens strokes drawn along its edge, a note document model,
persistence behind a platform-agnostic store interface, a React editor surface, and PDF
export/import.

The **core is DOM-free and React Native-friendly** — pure TypeScript you can run in any
canvas app, on web or native. The browser engine, canvas renderer, IndexedDB store, and
React components are layered behind separate entry points.

## Entry points

| Import | Contents | Environment |
|---|---|---|
| `@winlinaung/ink-engine/core` | Ink math (smoothing, widths, prediction, eraser geometry, hit-testing, shapes, ruler), note document model, `NoteStore` persistence interface | **Any** — web, React Native, Node |
| `@winlinaung/ink-engine/web` | `InkEngine` (pointer capture, palm rejection, live prediction), canvas renderer, IndexedDB store (`defaultNoteStore`), page rasters | Web |
| `@winlinaung/ink-engine/react` | `<NoteEditor>`, `<CanvasStage>`, `<ToolDock>`, `<PageRail>`, `<RulerOverlay>`, `useNoteDoc` | Web (React ≥ 18, Tailwind v4) |
| `@winlinaung/ink-engine/pdf` | `exportNotebookToPdf` (notebook → PDF, pure JS), `importPdfAsNotebook` (PDF → notebook, pdfjs document injected by host), `openPdfAsNotebook` / `openImageAsNotebook` / `exportAnnotatedPdf` (one-call annotate surface) | Any |
| `@winlinaung/ink-engine` | Convenience: core + the web store identity (not the DOM engine) | Web |

## Quick start (web)

```tsx
import { NoteEditor, useNoteDoc } from '@winlinaung/ink-engine/react';
import { defaultNoteStore } from '@winlinaung/ink-engine/web';

function App({ notebookId }: { notebookId: string }) {
  const doc = useNoteDoc(notebookId, true, defaultNoteStore);
  return <NoteEditor doc={doc} onClose={() => {}} />;
}
```

App features (audio record/playback, OCR search, Drive backup) stay in your app and are
injected through `NoteEditorProps` slots: `topBarExtras`, `stageOverlay`, `bottomBar`,
`decorateStroke`, `onStrokeSelect`, `underlayDoc`, and `clock`.

### Annotate a PDF or image

Open a document as a notebook, let the user draw on it, flatten back to PDF:

```tsx
import { openPdfAsNotebook, exportAnnotatedPdf } from '@winlinaung/ink-engine/pdf';
import { openImageAsNotebook } from '@winlinaung/ink-engine/pdf'; // PNG/JPEG; browsers re-encode WEBP
import { useNoteDoc, NoteEditor } from '@winlinaung/ink-engine/react';
import { defaultNoteStore } from '@winlinaung/ink-engine/web';
import * as pdfjs from 'pdfjs-dist'; // you own the worker setup

async function openFile(bytes: Uint8Array, name: string, mime: string) {
  if (mime.startsWith('image/')) {
    return openImageAsNotebook(defaultNoteStore, bytes, { fileName: name });
  }
  return openPdfAsNotebook(defaultNoteStore, bytes, {
    fileName: name,
    loadDocument: async (data) => await pdfjs.getDocument({ data: data.slice(0) }).promise,
  });
}

// later, with the notebook open in <NoteEditor doc={useNoteDoc(id, true, defaultNoteStore)} />:
const { bytes, name } = await exportAnnotatedPdf(defaultNoteStore, notebookId);
download(bytes, name); // ink, shapes, text flattened onto the original pages
```

For PDFs, pass the loaded document as the `underlayDoc` prop so pages render behind
the ink; image imports need no extra wiring — the image is the page.

Styling: the React components use Tailwind v4 utility classes. Import
`@winlinaung/ink-engine/css/ink-engine.css` into your global CSS for the brand tokens.

### Theming

Recolor the chrome with one prop — any CSS color:

```tsx
<NoteEditor doc={doc} onClose={() => {}} accent="#16A34A" />
```

`accent` scopes Tailwind's `--color-brand-600/700` CSS variables on the editor root,
so active tool buttons and the page-rail selection pick it up (inline style beats
both this package's default tokens and your own). For deeper retheming, override the
full palette in your global CSS instead — the utilities read the variables at runtime:

```css
:root {
  --color-brand-600: #7c3aed; /* violet chrome */
  --color-brand-700: #6d28d9;
}
```

## React Native contract

The package ships no react-native dependency. A native adapter implements:

1. **Storage** — the `NoteStore` interface (from `/core`) over AsyncStorage or SQLite.
   All methods are best-effort by contract: implementations may swallow write errors;
   reads return `null`/`[]` on miss or failure. `AssetRecord.blob` is a `Blob`
   (Hermes-compatible).
2. **Rendering** — committed strokes carry per-point `widths[]` (fractions of page width),
   which is the model contract: re-implement `renderStroke`/`drawQuadSegment`/`drawDot`
   against react-native-skia (or drive a Canvas2D-compat context), honoring
   `HIGHLIGHTER_ALPHA = 0.4` for highlighter layers.
3. **Input** — feed gesture-handler samples straight into the commit pipeline:
   `buildStrokeFromDraft({ points: InkSample[], style, t0Ms, t1Ms }, { cssW, dpr, aspect })`
   returns the persisted `NoteStroke`. The pixel eraser (`eraseAtPoint`, `findShapeAt`)
   and hit-testing (`findStrokeAt`) are pure functions — call them per move sample.
4. **Ruler** — `rulerEdgeLine` / `straightenStroke` / `rulerTicks` / `snapAngle` /
   `rulerBarH` / `defaultLenFrac` are pure, as are the resize helpers
   `rulerBarHClamp` / `rulerMinLenFrac` / `resizeLenFrac` / `resizeBarHPx`.
   Rotate/translate the overlay with Reanimated transforms; the drawing edge is the
   ticked top edge (`barH/2` above the center). Bar thickness and default length scale
   with the viewport, clamped to [40, 64] px and [0.5, 0.6] of page width — carry the
   computed `barHPx` on `RulerState` so overlay rendering and stroke snapping stay in
   sync. On the web overlay the user can resize too: drag an end handle for length
   (center-fixed, min 140 CSS px) and the top grip for thickness
   (`[32, min(96, 15% of min(vw, vh))]` px, re-clamped on window resize).
5. **PDF** — the `/pdf` entry works under RN (pure-JS pdf-lib fork); pass your `NoteStore`
   so underlay bytes resolve.

Coordinate conventions: positions are fractions of page size (0..1, top-left origin),
widths are fractions of page width, and distance math is aspect-corrected in a virtual
1000px-wide page space.

## Persistence

Web: IndexedDB database `pdfeditor-notes` v1 (stores: `notebooks`, `pages`, `assets`,
`syncMeta`) via `defaultNoteStore`. Everything is best-effort — private-mode Safari
degrades to a no-op storage and the editor keeps working. Swap in your own `NoteStore`
for native platforms or custom backends.

## Changelog

See [CHANGELOG.md](./CHANGELOG.md) for what's new in each version.

## Buy me a coffee ☕

If this package has been helpful to you, please kindly consider supporting its
development by buying me a coffee — it would truly mean a lot! You can send
$10 via **Binance Pay** by scanning the QR code below with the Binance app.
Thank you very much for your kind support! 🙏

![Binance Pay QR — scan with the Binance app to send $10](https://raw.githubusercontent.com/scmwinlinaung/pdf-editor/main/assets/binance-coffee-qr.jpg)

## License

Apache-2.0
