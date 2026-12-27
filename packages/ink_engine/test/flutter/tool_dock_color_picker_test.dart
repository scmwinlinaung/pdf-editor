// ToolDock custom-color picker — the user-facing behaviors: rainbow dot opens
// the picker panel, dragging the SV square/hue slider then Apply draws the
// picked color, Cancel leaves the style untouched, and tapping a preset dot
// returns to the palette.

import 'package:flutter_test/flutter_test.dart';
import 'package:ink_engine/ink_engine.dart';
import 'package:ink_engine/ink_engine_flutter.dart';
import 'package:material_ui/material_ui.dart';

/// editor over a fresh seeded notebook (1 blank page)
Future<NoteDocController> _pumpEditor(WidgetTester tester) async {
  final store = MemoryNoteStore();
  final nb = createNotebook('widget');
  await store.putNotebook(nb);
  await store.putPages([createPage(nb.id, 0, paperAspects[nb.paper]!)]);
  final doc = NoteDocController(store: store);
  await doc.load(nb.id);
  await tester.pumpWidget(
    MaterialApp(home: NoteEditorView(doc: doc, onClose: () {})),
  );
  await tester.pump();
  return doc;
}

/// drag from the middle of [key]'s widget by (dx, dy) — the picker clamps
/// overshoot, so a far corner drag pins the thumb to that corner
Future<void> _drag(WidgetTester tester, Key key, double dx, double dy) async {
  await tester.ensureVisible(find.byKey(const ValueKey('dot:custom')));
  await tester.pumpAndSettle();
  final center = tester.getCenter(find.byKey(key));
  final gesture = await tester.startGesture(center);
  await gesture.moveBy(Offset(dx, dy));
  await gesture.up();
  await tester.pump();
}

/// open the picker, pin hue to the far right (red) and SV to the top-right
/// corner (full saturation, full value) → pure #ff0000, off the palette
Future<void> _pickPureRed(WidgetTester tester) async {
  await tester.ensureVisible(find.byKey(const ValueKey('dot:custom')));
  await tester.pumpAndSettle();
  await tester.tap(find.byKey(const ValueKey('dot:custom')));
  await tester.pumpAndSettle();
  await _drag(tester, const ValueKey('picker:hue'), 400, 0);
  await _drag(tester, const ValueKey('picker:sv'), 400, -400);
  await tester.tap(find.text('Apply'));
  await tester.pumpAndSettle();
}

/// one pen stroke across the page center
Future<void> _drawStroke(WidgetTester tester) async {
  final stageCenter = tester.getCenter(find.byType(CanvasStage));
  final gesture = await tester.startGesture(stageCenter);
  await gesture.moveBy(const Offset(60, 0));
  await gesture.up();
  await tester.pump();
}

void main() {
  testWidgets('custom dot opens the picker; drag + Apply draws that color',
      (tester) async {
    final doc = await _pumpEditor(tester);

    await _pickPureRed(tester);
    await _drawStroke(tester);

    // pure red sits off the default palette — only the picker can reach it
    expect(doc.activePage!.strokes.single.color, '#ff0000');
    doc.dispose();
  });

  testWidgets('Cancel closes the panel without touching the style',
      (tester) async {
    final doc = await _pumpEditor(tester);

    await tester.ensureVisible(find.byKey(const ValueKey('dot:custom')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const ValueKey('dot:custom')));
    await tester.pumpAndSettle();
    expect(find.text('Custom color'), findsOneWidget);
    await _drag(tester, const ValueKey('picker:hue'), 400, 0);
    await _drag(tester, const ValueKey('picker:sv'), 400, -400);
    await tester.tap(find.text('Cancel'));
    await tester.pumpAndSettle();

    expect(find.text('Custom color'), findsNothing);
    await _drawStroke(tester);
    expect(doc.activePage!.strokes.single.color, '#1f2937');
    doc.dispose();
  });

  testWidgets('custom color persists; a preset dot tap returns to the palette',
      (tester) async {
    final doc = await _pumpEditor(tester);

    await _pickPureRed(tester);
    await _drawStroke(tester);
    expect(doc.activePage!.strokes.single.color, '#ff0000');

    // tapping the near-black preset dot returns to the palette
    await tester.ensureVisible(find.byKey(const ValueKey('dot:#1f2937')));
    await tester.pump();
    await tester.tap(find.byKey(const ValueKey('dot:#1f2937')));
    await tester.pump();
    await _drawStroke(tester);
    expect(doc.activePage!.strokes.last.color, '#1f2937');
    doc.dispose();
  });
}
