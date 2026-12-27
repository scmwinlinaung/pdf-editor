// NoteEditorView widget tests — the user-facing behaviors: draw → undo →
// redo, tool/style switching from the dock, ruler toggle + drag, fake image
// insert → auto-select + delete, page rail ops, zoom, theming. Strokes and
// images are produced through real gestures / runtime-generated PNGs —
// no hand-written fixtures.

import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ink_engine/ink_engine.dart';
import 'package:ink_engine/ink_engine_flutter.dart';

Future<Uint8List> _png(int w, int h) async {
  final recorder = ui.PictureRecorder();
  final canvas = ui.Canvas(recorder);
  canvas.drawRect(
    ui.Offset.zero & ui.Size(w.toDouble(), h.toDouble()),
    ui.Paint()..color = const ui.Color(0xFF3366CC),
  );
  final img = await recorder.endRecording().toImage(w, h);
  final data = await img.toByteData(format: ui.ImageByteFormat.png);
  img.dispose();
  return data!.buffer.asUint8List();
}

String _hex6(Color c) =>
    '#${(c.toARGB32() & 0xFFFFFF).toRadixString(16).padLeft(6, '0')}';

/// editor over a fresh seeded notebook (1 blank page)
Future<NoteDocController> _pumpEditor(
  WidgetTester tester, {
  InkEditorTheme theme = const InkEditorTheme(),
  PickImageFn? pickImage,
  Future<bool> Function(NotePage page, int index)? confirmDelete,
}) async {
  final store = MemoryNoteStore();
  final nb = createNotebook('widget');
  await store.putNotebook(nb);
  await store.putPages([createPage(nb.id, 0, paperAspects[nb.paper]!)]);
  final doc = NoteDocController(store: store);
  await doc.load(nb.id);
  await tester.pumpWidget(
    MaterialApp(
      home: NoteEditorView(
        doc: doc,
        onClose: () {},
        theme: theme,
        pickImage: pickImage,
        confirmDelete: confirmDelete,
      ),
    ),
  );
  await tester.pump();
  return doc;
}

void main() {
  testWidgets('loading gate shows, then the editor appears', (tester) async {
    final store = MemoryNoteStore();
    final nb = createNotebook('gate');
    await store.putNotebook(nb);
    final doc = NoteDocController(store: store);
    await tester.pumpWidget(
      MaterialApp(home: NoteEditorView(doc: doc, onClose: () {})),
    );
    expect(find.text('Loading note…'), findsOneWidget);
    await doc.load(nb.id);
    await tester.pump();
    expect(find.text('Loading note…'), findsNothing);
    expect(find.byType(CanvasStage), findsOneWidget);
    expect(find.text('Page 1/1'), findsOneWidget);
    doc.dispose();
  });

  testWidgets('draw → undo → redo round-trips through the dock buttons',
      (tester) async {
    final doc = await _pumpEditor(tester);
    final stageCenter = tester.getCenter(find.byType(CanvasStage));
    final gesture = await tester.startGesture(stageCenter);
    await gesture.moveBy(const Offset(40, 12));
    await gesture.moveBy(const Offset(40, 12));
    await gesture.moveBy(const Offset(40, 12));
    await gesture.up();
    await tester.pump();
    expect(doc.activePage!.strokes.length, 1);
    expect(doc.activePage!.strokes.first.kind, InkToolKind.pen);

    await tester.tap(find.byTooltip('Undo'));
    await tester.pump();
    expect(doc.activePage!.strokes, isEmpty);

    await tester.tap(find.byTooltip('Redo'));
    await tester.pump();
    expect(doc.activePage!.strokes.length, 1);
    doc.dispose();
  });

  testWidgets('dock switches tool kind, color, and width', (tester) async {
    final doc = await _pumpEditor(tester);
    final palette = const InkTheme().penColors;
    final lastHex = _hex6(Color(palette.last));

    await tester.tap(find.byTooltip('Highlighter'));
    await tester.pump();

    // the last palette dot sits past the strip's fold — bring it into view
    await tester.ensureVisible(find.byKey(ValueKey('dot:$lastHex')));
    await tester.pump();
    await tester.tap(find.byKey(ValueKey('dot:$lastHex')));
    await tester.pump(); // frame between taps — width preset reads fresh style
    await tester.tap(find.byKey(const ValueKey('width:0.008')));
    await tester.pump();

    final stageCenter = tester.getCenter(find.byType(CanvasStage));
    final gesture = await tester.startGesture(stageCenter);
    await gesture.moveBy(const Offset(60, 0));
    await gesture.up();
    await tester.pump();

    final stroke = doc.activePage!.strokes.single;
    expect(stroke.kind, InkToolKind.highlighter);
    expect(stroke.color, lastHex);
    expect(stroke.widthFrac, 0.008);
    doc.dispose();
  });

  testWidgets('eraser tool shows its hint strip', (tester) async {
    await _pumpEditor(tester);
    expect(find.text('Pick a tool'), findsNothing);
    await tester.tap(find.byTooltip('Eraser'));
    await tester.pump();
    expect(
      find.text('Eraser removes ink — and whole images it touches'),
      findsOneWidget,
    );
  });

  testWidgets('ruler toggles, drags, and the knob follows the accent',
      (tester) async {
    const red = 0xFFDC2626;
    final doc = await _pumpEditor(tester,
        theme: const InkEditorTheme(
          core: InkTheme(accent: red),
        ));

    expect(find.byType(RulerOverlay), findsNothing);
    await tester.tap(find.byTooltip('Ruler'));
    await tester.pump();
    final overlay = find.byType(RulerOverlay);
    expect(overlay, findsOneWidget);
    expect(
      tester.widget<RulerOverlay>(overlay).ruler.xF,
      closeTo(0.3, 1e-6),
    );

    // drag the bar body: xF moves by dx / cssW (bar center = xF·cssW, yF·cssH)
    final spec = tester.widget<RulerOverlay>(overlay);
    final pageTl = tester.getTopLeft(overlay);
    final start = pageTl + Offset(0.3 * spec.cssW, 0.35 * spec.cssH);
    final gesture = await tester.startGesture(start);
    await gesture.moveBy(const Offset(40, 0));
    await gesture.up();
    await tester.pump();
    expect(
      tester.widget<RulerOverlay>(overlay).ruler.xF,
      closeTo(0.3 + 40 / spec.cssW, 0.01),
    );

    // the rotate knob paints in the editor accent
    final scope = tester.widget<InkEditorThemeScope>(
      find.byType(InkEditorThemeScope),
    );
    expect(scope.theme.core.accent, red);
    doc.dispose();
  });

  testWidgets('image insert auto-selects; the pill deletes', (tester) async {
    // rasterization + codec decode need the real event loop under testWidgets
    final png = (await tester.runAsync(() => _png(40, 30)))!;
    final doc = await _pumpEditor(
      tester,
      pickImage: () async => PickedImage(bytes: png, mime: 'image/png'),
    );

    await tester.tap(find.byTooltip('Image'));
    // let pick → prepare → putAsset → decode run to completion
    await tester.runAsync(
      () async => Future<void>.delayed(const Duration(milliseconds: 100)),
    );
    await tester.pumpAndSettle();

    expect(find.byType(ImageOverlay), findsOneWidget);
    final placed = doc.activePage!.images.single;
    // stored asset found its bitmap bytes
    final asset = await doc.store.getAsset(placed.assetId);
    expect(asset!.blob, png); // ≤2048 stores original bytes verbatim

    await tester.tap(find.text('Delete'));
    await tester.pump();
    expect(doc.activePage!.images, isEmpty);
    doc.dispose();
  });

  testWidgets('page rail adds, duplicates, and deletes (confirmed)',
      (tester) async {
    // confirm the first delete only — the second one declines
    final doc = await _pumpEditor(
      tester,
      confirmDelete: (page, index) async => index == 0,
    );
    expect(find.text('Page 1/1'), findsOneWidget);

    await tester.tap(find.text('Page'));
    await tester.pumpAndSettle();
    // add navigates to the new page (web parity)
    expect(find.text('Page 2/2'), findsOneWidget);

    await tester.tap(find.byTooltip('Duplicate page 1'));
    await tester.pumpAndSettle();
    // copy rides after page 1; the index is untouched (web parity), so the
    // selection lands on the copy's position — page 2 of 3
    expect(find.text('Page 2/3'), findsOneWidget);
    expect(doc.pages[1].strokes.length, doc.pages[0].strokes.length);

    await tester.tap(find.byTooltip('Delete page 1'));
    await tester.pumpAndSettle();
    // selection clamps onto the following page
    expect(find.text('Page 2/2'), findsOneWidget);

    // delete declines → nothing happens
    await tester.tap(find.byTooltip('Delete page 2'));
    await tester.pumpAndSettle();
    expect(find.text('Page 2/2'), findsOneWidget);
    expect(doc.pages.length, 2);
    doc.dispose();
  });

  testWidgets('zoom steps by quarters and taps to fit', (tester) async {
    final doc = await _pumpEditor(tester);
    expect(find.text('100%'), findsOneWidget);

    await tester.tap(find.byTooltip('Zoom in'));
    await tester.pump();
    expect(find.text('125%'), findsOneWidget);

    // tap the percent label = fit width
    await tester.tap(find.text('125%'));
    await tester.pump();
    expect(find.text('100%'), findsOneWidget);
    doc.dispose();
  });

  testWidgets('theme scope delivers a custom accent + palette', (tester) async {
    final doc = await _pumpEditor(
      tester,
      theme: const InkEditorTheme(
        core: InkTheme(accent: 0xFF16A34A),
      ),
    );
    final scope = tester.widget<InkEditorThemeScope>(
      find.byType(InkEditorThemeScope),
    );
    expect(scope.theme.accent, const Color(0xFF16A34A));
    expect(
      scope.theme.penColors,
      [for (final c in const InkTheme().penColors) Color(c)],
    );
    doc.dispose();
  });

  testWidgets('palm rejection changes from the settings panel', (tester) async {
    // Regression: the panel used to float above the dock bar as an
    // out-of-bounds Stack child — visible (Clip.none) but never hittable.
    final doc = await _pumpEditor(tester);
    await tester.tap(find.byTooltip('Settings'));
    await tester.pump();
    expect(find.text('Palm rejection'), findsOneWidget);
    expect(
      tester.widget<CanvasStage>(find.byType(CanvasStage)).palmRejection,
      'auto',
    );

    await tester.tap(find.text('Pencil only'));
    await tester.pump();
    expect(
      tester.widget<CanvasStage>(find.byType(CanvasStage)).palmRejection,
      'strict',
    );

    await tester.tap(find.text('Off'));
    await tester.pump();
    expect(
      tester.widget<CanvasStage>(find.byType(CanvasStage)).palmRejection,
      'off',
    );

    // tap outside the panel closes it
    await tester.tap(find.byType(CanvasStage), warnIfMissed: false);
    await tester.pump();
    expect(find.text('Palm rejection'), findsNothing);
    doc.dispose();
  });

  testWidgets('the delete-selection pill deletes the selected stroke',
      (tester) async {
    // Regression: same out-of-bounds bug class — the pill painted above the
    // dock but taps on it never landed.
    final doc = await _pumpEditor(tester);
    final stageCenter = tester.getCenter(find.byType(CanvasStage));
    final gesture = await tester.startGesture(stageCenter);
    await gesture.moveBy(const Offset(40, 12));
    await gesture.moveBy(const Offset(40, 12));
    await gesture.up();
    await tester.pump();
    expect(doc.activePage!.strokes.length, 1);

    await tester.tap(find.byTooltip('Select'));
    await tester.pump();
    // select-tap where the stroke starts — the stage center
    await tester.tap(find.byType(CanvasStage));
    await tester.pump();
    expect(
      tester.widget<ToolDock>(find.byType(ToolDock)).hasSelection,
      isTrue,
    );
    // the pill portal shows in a post-frame callback — one more frame
    await tester.pump();
    expect(find.text('Delete stroke'), findsOneWidget);

    await tester.tap(find.text('Delete stroke'));
    await tester.pump();
    expect(doc.activePage!.strokes, isEmpty);
    doc.dispose();
  });
}
