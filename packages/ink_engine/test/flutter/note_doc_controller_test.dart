// NoteDocController tests — a faithful port of the useNoteDoc behaviors:
// bootstrap-on-empty, snapshot undo/redo with the 49 cap, per-mutation rev
// bumps, debounced saves (FakeAsync), page structure ops, notebook metadata.

import 'package:fake_async/fake_async.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ink_engine/ink_engine.dart';
import 'package:ink_engine/ink_engine_flutter.dart';

NoteStroke _stroke(String id) => NoteStroke(
      id: id,
      kind: InkToolKind.pen,
      color: '#111111',
      widthFrac: 0.004,
      points: const [StrokePoint(x: 0.1, y: 0.1)],
    );

void _addStroke(NoteDocController doc, String pageId, String strokeId) {
  doc.mutatePage(pageId, (d) {
    final next = d.withStrokes([...d.strokes, _stroke(strokeId)]);
    return next;
  });
}

/// notebook + one page with a single stroke, loaded into a fresh controller
Future<(NoteDocController, NoteNotebook, NotePage)> _seeded(
  MemoryNoteStore store,
) async {
  final nb = createNotebook('seeded');
  final page = createPage(nb.id, 0, paperAspects[nb.paper]!);
  await store.putNotebook(nb);
  await store.putPages([
    page.withStrokes([_stroke('s0')]),
  ]);
  final doc = NoteDocController(store: store);
  await doc.load(nb.id);
  return (doc, nb, doc.pages[0]);
}

void main() {
  group('load', () {
    test('bootstraps a blank first page into an empty notebook', () async {
      final store = MemoryNoteStore();
      final nb = createNotebook('empty');
      await store.putNotebook(nb);
      final doc = NoteDocController(store: store);
      expect(doc.ready, false);
      await doc.load(nb.id);
      expect(doc.ready, true);
      expect(doc.notebook!.id, nb.id);
      expect(doc.pages.length, 1);
      expect(doc.pageIndex, 0);
      expect(doc.activePage!.rev, 1);
      expect(doc.activePage!.strokes, isEmpty);
      final stored = await store.listPages(nb.id);
      expect(stored.length, 1);
      expect((await store.getNotebook(nb.id))!.pageCount, 1);
      doc.dispose();
    });

    test('missing notebook → ready with no notebook', () async {
      final store = MemoryNoteStore();
      final doc = NoteDocController(store: store);
      await doc.load('ghost');
      expect(doc.ready, true);
      expect(doc.notebook, isNull);
      expect(doc.pages, isEmpty);
      expect(await doc.addPage(), isNull); // no notebook → no-op
      doc.dispose();
    });

    test('loading another notebook replaces state and history', () async {
      final store = MemoryNoteStore();
      final (doc, _, p1) = await _seeded(store);
      _addStroke(doc, p1.id, 's1');
      expect(doc.canUndo, true);
      final nb2 = createNotebook('second');
      await store.putNotebook(nb2);
      await doc.load(nb2.id);
      expect(doc.notebook!.id, nb2.id);
      expect(doc.pages.length, 1); // bootstrapped
      expect(doc.canUndo, false);
      doc.dispose();
    });
  });

  group('mutatePage + history', () {
    test('snapshot undo restores strokes and still bumps rev', () async {
      final store = MemoryNoteStore();
      final (doc, _, page) = await _seeded(store);
      expect(page.rev, 2); // createPage 1 + seeded withStrokes
      _addStroke(doc, page.id, 's1');
      expect(doc.activePage!.strokes.length, 2);
      expect(doc.activePage!.rev, 3);
      expect(doc.canUndo, true);
      doc.undo();
      expect(doc.activePage!.strokes.length, 1);
      expect(doc.activePage!.rev, 4); // current.rev + 1, for cache keys
      expect(doc.canUndo, false);
      expect(doc.canRedo, true);
      doc.redo();
      expect(doc.activePage!.strokes.length, 2);
      expect(doc.activePage!.rev, 5);
      expect(doc.canRedo, false);
      doc.dispose();
    });

    test('rev advances exactly +1 per mutation (no fn double-bump)',
        () async {
      final store = MemoryNoteStore();
      final (doc, _, page) = await _seeded(store);
      _addStroke(doc, page.id, 's1'); // withStrokes bumps +1, controller same
      expect(doc.activePage!.rev, 3);
      _addStroke(doc, page.id, 's2');
      expect(doc.activePage!.rev, 4);
      doc.dispose();
    });

    test('snapshotUndo:false skips history (intra-gesture deltas)', () async {
      final store = MemoryNoteStore();
      final (doc, _, page) = await _seeded(store);
      _addStroke(doc, page.id, 's1');
      doc.mutatePage(page.id, (d) => d.withStrokes([]), snapshotUndo: false);
      expect(doc.activePage!.strokes, isEmpty);
      expect(doc.canUndo, true); // only the gesture-start snapshot
      doc.undo();
      // the snapshot predates the gesture entirely → back to the seeded page
      expect(doc.activePage!.strokes.length, 1);
      doc.dispose();
    });

    test('history caps at 49 snapshots', () async {
      final store = MemoryNoteStore();
      final (doc, _, page) = await _seeded(store);
      for (var i = 1; i <= 60; i++) {
        _addStroke(doc, page.id, 's$i');
      }
      expect(doc.activePage!.strokes.length, 61);
      var undos = 0;
      while (doc.canUndo) {
        doc.undo();
        undos++;
      }
      expect(undos, 49); // 60 mutations, cap 49
      expect(doc.activePage!.strokes.length, 61 - 49);
      var redos = 0;
      while (doc.canRedo) {
        doc.redo();
        redos++;
      }
      expect(redos, 49);
      expect(doc.activePage!.strokes.length, 61);
      doc.dispose();
    });

    test('undo/redo writes land after the 600ms debounce', () {
      fakeAsync((async) async {
        final store = MemoryNoteStore();
        final (doc, nb, page) = await _seeded(store);
        _addStroke(doc, page.id, 's1');
        // not persisted yet
        expect((await store.listPages(nb.id)).first.strokes.length, 1);
        expect((await store.listPages(nb.id)).first.rev, 2); // seeded state
        async.elapse(const Duration(milliseconds: 650));
        expect((await store.listPages(nb.id)).first.rev, 3);
        doc.undo();
        async.elapse(const Duration(milliseconds: 650));
        final saved = (await store.listPages(nb.id)).first;
        expect(saved.rev, 4);
        expect(saved.strokes.length, 1);
        doc.redo();
        async.elapse(const Duration(milliseconds: 650));
        expect((await store.listPages(nb.id)).first.strokes.length, 2);
        doc.dispose();
      });
    });
  });

  group('page ops', () {
    test('addPage appends, navigates, persists, returns the id', () async {
      final store = MemoryNoteStore();
      final (doc, nb, _) = await _seeded(store);
      final id = await doc.addPage();
      expect(id, isNotNull);
      expect(doc.pages.length, 2);
      expect(doc.pageIndex, 1);
      expect(doc.activePage!.id, id);
      expect(doc.notebook!.pageCount, 2);
      expect((await store.listPages(nb.id)).length, 2);
      expect(doc.canUndo, false); // history cleared on page switch
      doc.dispose();
    });

    test('duplicatePage inserts after, renumbers, fresh id + rev 1',
        () async {
      final store = MemoryNoteStore();
      final (doc, nb, page) = await _seeded(store);
      await doc.addPage();
      doc.setPageIndex(0);
      await doc.duplicatePage(page.id);
      expect(doc.pages.length, 3);
      expect(doc.pages[1].id, isNot(page.id));
      expect(doc.pages[1].strokes.length, 1); // content copied
      expect(doc.pages[1].rev, 1);
      expect(doc.pages[1].notebookId, nb.id);
      expect(doc.pages.map((p) => p.order).toList(), [0, 1, 2]);
      expect(doc.pageIndex, 0); // stays on the source page
      final stored = await store.listPages(nb.id);
      expect(stored.length, 3);
      expect(stored.map((p) => p.order), everyElement(isIn([0, 1, 2])));
      doc.dispose();
    });

    test('removePage deletes, renumbers, clamps the selection', () async {
      final store = MemoryNoteStore();
      final (doc, nb, _) = await _seeded(store);
      final p1 = createPage(nb.id, 1, paperAspects[nb.paper]!);
      final p2 = createPage(nb.id, 2, paperAspects[nb.paper]!);
      await store.putPages([p1, p2]);
      await doc.load(nb.id);
      expect(doc.pages.length, 3);
      doc.setPageIndex(2);
      await doc.removePage(p1.id); // remove middle while on last
      expect(doc.pages.length, 2);
      expect(doc.pages.map((p) => p.order).toList(), [0, 1]);
      expect(doc.pages[1].id, p2.id);
      expect(doc.pageIndex, 1);
      expect(doc.activePage!.id, p2.id);
      expect(doc.canUndo, false);
      expect((await store.getNotebook(nb.id))!.pageCount, 2);
      doc.dispose();
    });

    test('removing the last page leaves an empty, valid state', () async {
      final store = MemoryNoteStore();
      final (doc, nb, page) = await _seeded(store);
      await doc.removePage(page.id);
      expect(doc.pages, isEmpty);
      expect(doc.pageIndex, 0);
      expect(doc.activePage, isNull);
      expect(doc.notebook!.pageCount, 0);
      expect(doc.canUndo, false);
      expect(await store.listPages(nb.id), isEmpty);
      doc.dispose();
    });

    test('setPageIndex flushes pending writes and clears history', () async {
      final store = MemoryNoteStore();
      final (doc, nb, page) = await _seeded(store);
      final p1 = createPage(nb.id, 1, paperAspects[nb.paper]!);
      await store.putPages([p1]);
      await doc.load(nb.id);
      _addStroke(doc, doc.pages[0].id, 's1');
      expect(doc.canUndo, true);
      doc.setPageIndex(1);
      expect(doc.canUndo, false);
      expect(doc.activePage!.id, p1.id);
      final saved = await store.listPages(nb.id);
      expect(saved.first.strokes.length, 2); // flushed before the switch
      doc.dispose();
    });
  });

  group('metadata + flush', () {
    test('rename trims and persists; empty is allowed', () async {
      final store = MemoryNoteStore();
      final (doc, nb, _) = await _seeded(store);
      await doc.rename('  grocery list  ');
      expect(doc.notebook!.name, 'grocery list');
      expect((await store.getNotebook(nb.id))!.name, 'grocery list');
      await doc.rename('   ');
      expect(doc.notebook!.name, '');
      doc.dispose();
    });

    test('attachAudio appends and dedups', () async {
      final store = MemoryNoteStore();
      final (doc, nb, _) = await _seeded(store);
      await doc.attachAudio('a1');
      await doc.attachAudio('a1'); // dedup
      await doc.attachAudio('a2');
      expect(doc.notebook!.audioIds, ['a1', 'a2']);
      expect((await store.getNotebook(nb.id))!.audioIds, ['a1', 'a2']);
      doc.dispose();
    });

    test('flush writes the pending page + notebook immediately', () async {
      final store = MemoryNoteStore();
      final (doc, nb, page) = await _seeded(store);
      _addStroke(doc, page.id, 's1');
      await doc.flush();
      final saved = (await store.listPages(nb.id)).first;
      expect(saved.rev, 3);
      expect(saved.strokes.length, 2);
      doc.dispose();
    });
  });
}
