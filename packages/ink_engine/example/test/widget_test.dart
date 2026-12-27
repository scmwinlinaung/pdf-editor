// Smoke tests: the demo boots to a live editor over the memory store
// (script disabled — it would keep pumpAndSettle busy forever), and the
// demo image picker round-trips: sheet → thumb → placed + selected →
// deleted via the pill. InkDemoApp must live UNDER a MaterialApp — its
// own context reaches showModalBottomSheet through it.

import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ink_engine/ink_engine.dart';
import 'package:ink_engine/ink_engine_flutter.dart';
import 'package:ink_engine_example/main.dart';

Future<NoteDocController> _pumpDemo(WidgetTester tester) async {
  final store = MemoryNoteStore();
  final nb = createNotebook('demo');
  await store.putNotebook(nb);
  await store.putPages([createPage(nb.id, 0, paperAspects[nb.paper]!)]);
  final doc = NoteDocController(store: store);
  await doc.load(nb.id);
  await tester.pumpWidget(
    MaterialApp(home: InkDemoApp(store: store, autoPlay: false, doc: doc)),
  );
  await tester.pump();
  return doc;
}

void main() {
  testWidgets('demo app reaches the editor', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        home: InkDemoApp(store: MemoryNoteStore(), autoPlay: false),
      ),
    );
    await tester.pump(const Duration(seconds: 1));
    expect(find.text('ink_engine — Flutter editor'), findsOneWidget);
  });

  testWidgets('image icon opens the demo picker; a card lands selected',
      (tester) async {
    final doc = await _pumpDemo(tester);
    await tester.tap(find.byIcon(Icons.add_photo_alternate_outlined));
    await tester.pumpAndSettle();
    expect(find.byType(ImageOverlay), findsNothing);

    // the sheet shows three runtime-generated cards; tap the first
    final thumbs = find.byType(DemoThumb);
    expect(thumbs, findsNWidgets(3));
    await tester.tap(thumbs.first);
    // the card PNG (toImage) + asset decode need the real event loop
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 400)),
    );
    await tester.pumpAndSettle();

    // placed centered + auto-selected, delete pill visible
    expect(find.byType(ImageOverlay), findsOneWidget);
    expect(doc.activePage!.images.length, 1);
    expect(find.text('Delete stroke'), findsOneWidget);

    await tester.tap(find.text('Delete stroke'));
    await tester.pumpAndSettle();
    expect(doc.activePage!.images, isEmpty);
    doc.dispose();
  });
}
