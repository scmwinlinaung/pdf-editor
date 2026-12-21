// SembastNoteStore tests over databaseFactoryMemory: round-trips through the
// codec pair, batched page writes, the 1MB blob round-trip, cascade delete,
// and corruption tolerance (garbage rows are skipped, not fatal).

import 'dart:math' as math;
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:ink_engine/ink_engine.dart';
import 'package:ink_engine/ink_engine_flutter.dart';
import 'package:sembast/sembast_memory.dart';

var _dbCounter = 0;

/// the global memory factory keeps per-path content for the whole process —
/// unique names keep tests independent
Future<SembastNoteStore> _fresh() => SembastNoteStore.open(
      databaseFactoryMemory,
      'test-${_dbCounter++}.db',
    );

void main() {
  group('notebooks', () {
    test('put/get round-trips through the codec pair', () async {
      final store = await _fresh();
      final nb = createNotebook('  padded  ', PaperKind.square, false);
      await store.putNotebook(nb);
      final got = await store.getNotebook(nb.id);
      expect(got, isNotNull);
      expect(got!.name, 'padded'); // createNotebook trims
      expect(got.paper, PaperKind.square);
      expect(got.ruled, false);
      expect(got.createdAt, nb.createdAt);
      expect(got.audioIds, isEmpty);
      store.db.close();
    });

    test('listNotebooks sorts newest-first and skips garbage rows', () async {
      final store = await _fresh();
      final older = createNotebook('older');
      await store.putNotebook(older);
      // stamping happens at createNotebook — build the second one after the
      // gap so updatedAt strictly wins the newest-first sort
      await Future<void>.delayed(const Duration(milliseconds: 5));
      final newer = createNotebook('newer');
      await store.putNotebook(newer);
      // inject garbage directly — no string id → migrateNotebook drops it
      final junk = StoreRef<String, Map<String, Object?>>('notebooks');
      await junk.record('junk').put(store.db, {'nope': 1});
      final list = await store.listNotebooks();
      expect(list.map((n) => n.id).toList(), [newer.id, older.id]);
      store.db.close();
    });

    test('missing notebook returns null', () async {
      final store = await _fresh();
      expect(await store.getNotebook('ghost'), isNull);
      expect(await store.listNotebooks(), isEmpty);
      store.db.close();
    });
  });

  group('pages', () {
    test('listPages sorts by order regardless of write order', () async {
      final store = await _fresh();
      final nb = createNotebook('n');
      await store.putNotebook(nb);
      final c = createPage(nb.id, 2, 1.4142);
      final b = createPage(nb.id, 1, 1.4142);
      final a = createPage(nb.id, 0, 1.4142);
      await store.putPages([c, a, b]); // shuffled batch
      final list = await store.listPages(nb.id);
      expect(list.map((p) => p.order).toList(), [0, 1, 2]);
      expect(list.map((p) => p.id), [a.id, b.id, c.id]);
      store.db.close();
    });

    test('garbage pages are dropped, good ones survive', () async {
      final store = await _fresh();
      final nb = createNotebook('n');
      final page = createPage(nb.id, 0, 1.4142);
      await store.putPages([page]);
      final junk = StoreRef<String, Map<String, Object?>>('pages');
      await junk.record('junk').put(store.db, {'id': 'junk'});
      final list = await store.listPages(nb.id);
      expect(list.map((p) => p.id), [page.id]);
      store.db.close();
    });

    test('deletePage removes exactly one page', () async {
      final store = await _fresh();
      final nb = createNotebook('n');
      final a = createPage(nb.id, 0, 1.4142);
      final b = createPage(nb.id, 1, 1.4142);
      await store.putPages([a, b]);
      await store.deletePage(a.id);
      expect((await store.listPages(nb.id)).map((p) => p.id), [b.id]);
      store.db.close();
    });
  });

  group('assets', () {
    test('1MB blob round-trips byte-exact', () async {
      final store = await _fresh();
      final rng = math.Random(42);
      final bytes = Uint8List.fromList(
        List<int>.generate(1 << 20, (_) => rng.nextInt(256)),
      );
      final nb = createNotebook('n');
      final rec = AssetRecord(
        id: 'big',
        notebookId: nb.id,
        kind: AssetKind.image,
        mime: 'image/png',
        blob: bytes,
        createdAt: 7,
      );
      await store.putAsset(rec);
      final got = await store.getAsset('big');
      expect(got, isNotNull);
      expect(got!.blob, equals(bytes)); // deep byte equality
      expect(got.kind, AssetKind.image);
      expect(got.createdAt, 7);
      store.db.close();
    });

    test('missing asset returns null; deleteAssets ignores missing ids',
        () async {
      final store = await _fresh();
      final nb = createNotebook('n');
      final rec = AssetRecord(
        id: 'a1',
        notebookId: nb.id,
        kind: AssetKind.thumb,
        mime: 'image/jpeg',
        blob: Uint8List.fromList([1, 2, 3]),
        createdAt: 0,
      );
      await store.putAsset(rec);
      await store.deleteAssets(['a1', 'never-existed']);
      expect(await store.getAsset('a1'), isNull);
      expect(await store.getAsset('never-existed'), isNull);
      store.db.close();
    });
  });

  group('cascade delete', () {
    test('removes pages, assets and syncMeta but not other notebooks',
        () async {
      final store = await _fresh();
      final nb = createNotebook('doomed');
      final other = createNotebook('kept');
      final page = createPage(nb.id, 0, 1.4142);
      final otherPage = createPage(other.id, 0, 1.4142);
      await store.putNotebook(nb);
      await store.putNotebook(other);
      await store.putPages([page, otherPage]);
      await store.putAsset(AssetRecord(
        id: 'asset1',
        notebookId: nb.id,
        kind: AssetKind.pdf,
        mime: 'application/pdf',
        blob: Uint8List.fromList([9, 9]),
        createdAt: 0,
      ));
      await store.putSyncMeta(SyncMetaRecord(
        notebookId: nb.id,
        lastSyncedRev: 3,
        lastSyncedAt: 5,
        dirty: true,
      ));

      await store.deleteNotebookCascade(nb.id);

      expect(await store.getNotebook(nb.id), isNull);
      expect(await store.listPages(nb.id), isEmpty);
      expect(await store.getAsset('asset1'), isNull);
      expect(await store.getSyncMeta(nb.id), isNull);
      // sibling untouched
      expect((await store.getNotebook(other.id))!.name, 'kept');
      expect(
          (await store.listPages(other.id)).map((p) => p.id), [otherPage.id]);
      store.db.close();
    });

    test('deleting an unknown notebook is a no-op', () async {
      final store = await _fresh();
      await store.deleteNotebookCascade('ghost');
      expect(await store.listNotebooks(), isEmpty);
      store.db.close();
    });
  });

  group('sync meta', () {
    test('put/get round-trips; missing returns null', () async {
      final store = await _fresh();
      await store.putSyncMeta(SyncMetaRecord(
        notebookId: 'n1',
        lastSyncedRev: 12,
        lastSyncedAt: 34,
        driveFileId: 'file-9',
        dirty: false,
      ));
      final got = await store.getSyncMeta('n1');
      expect(got, isNotNull);
      expect(got!.lastSyncedRev, 12);
      expect(got.lastSyncedAt, 34);
      expect(got.driveFileId, 'file-9');
      expect(got.dirty, false);
      expect(await store.getSyncMeta('ghost'), isNull);
      store.db.close();
    });
  });

  test('storageUsage reports null (no quota API)', () async {
    final store = await _fresh();
    expect(await store.storageUsage(), isNull);
    store.db.close();
  });
}
