// Sembast-backed NoteStore — one database (file on io, IndexedDB on web)
// holding four stores: notebooks, pages, assets, syncMeta (the web
// IndexedDB layout). Pages/notebooks go through json_codec's
// encode/migrate pair; asset bytes stay binary (Sembast Blob) instead of
// base64 — no 33% inflation. Every method is best-effort: failures swallow
// and return null/[] exactly like the web store's contract.

import 'dart:convert';
import 'dart:typed_data';

import 'package:sembast/blob.dart';
import 'package:sembast/sembast.dart';

import '../json_codec.dart';
import '../model.dart';
import '../store.dart';

final _notebooks = StoreRef<String, Map<String, Object?>>('notebooks');
final _pages = StoreRef<String, Map<String, Object?>>('pages');
final _assets = StoreRef<String, Map<String, Object?>>('assets');
final _syncMeta = StoreRef<String, Map<String, Object?>>('syncMeta');

/// Sembast implementation of [NoteStore]; inject an open [Database] (see
/// [open]) or construct directly for tests.
class SembastNoteStore implements NoteStore {
  SembastNoteStore(this.db);

  /// the open database (one file / one IndexedDB database)
  final Database db;

  /// Open (creating if needed) at [path] on [factory] — pass
  /// databaseFactoryIo / databaseFactoryWeb / databaseFactoryMemory.
  static Future<SembastNoteStore> open(DatabaseFactory factory, String path) async =>
      SembastNoteStore(await factory.openDatabase(path));

  // -- notebooks ---------------------------------------------------------

  @override
  Future<List<NoteNotebook>> listNotebooks() async {
    try {
      final rows = await _notebooks.find(db);
      final out = <NoteNotebook>[
        for (final row in rows)
          if (migrateNotebook(row.value) case final nb?) nb,
      ]..sort((a, b) => b.updatedAt.compareTo(a.updatedAt));
      return out;
    } catch (_) {
      return [];
    }
  }

  @override
  Future<NoteNotebook?> getNotebook(String id) async {
    try {
      final raw = await _notebooks.record(id).get(db);
      return raw == null ? null : migrateNotebook(raw);
    } catch (_) {
      return null;
    }
  }

  @override
  Future<void> putNotebook(NoteNotebook nb) async {
    try {
      await _notebooks.record(nb.id).put(db, encodeNotebook(nb));
    } catch (_) {
      // persistence is best-effort — the editor keeps working without it
    }
  }

  /// Delete a notebook and everything belonging to it (pages, assets,
  /// syncMeta) — one atomic transaction, matching the web cascade.
  @override
  Future<void> deleteNotebookCascade(String id) async {
    try {
      await db.transaction((txn) async {
        await _notebooks.record(id).delete(txn);
        await _pages.delete(
          txn,
          finder: Finder(filter: Filter.equals('notebookId', id)),
        );
        await _assets.delete(
          txn,
          finder: Finder(filter: Filter.equals('notebookId', id)),
        );
        await _syncMeta.record(id).delete(txn);
      });
    } catch (_) {
      // ignore — see contract above
    }
  }

  // -- pages --------------------------------------------------------------

  @override
  Future<List<NotePage>> listPages(String notebookId) async {
    try {
      final rows = await _pages.find(
        db,
        finder: Finder(
          filter: Filter.equals('notebookId', notebookId),
          sortOrders: [SortOrder('order')],
        ),
      );
      return <NotePage>[
        for (final row in rows)
          if (migratePage(row.value) case final page?) page,
      ];
    } catch (_) {
      return [];
    }
  }

  @override
  Future<void> putPage(NotePage page) async {
    try {
      await _pages.record(page.id).put(db, encodePage(page));
    } catch (_) {
      // ignore
    }
  }

  @override
  Future<void> putPages(List<NotePage> pages) async {
    try {
      await db.transaction((txn) async {
        for (final page in pages) {
          await _pages.record(page.id).put(txn, encodePage(page));
        }
      });
    } catch (_) {
      // ignore
    }
  }

  @override
  Future<void> deletePage(String pageId) async {
    try {
      await _pages.record(pageId).delete(db);
    } catch (_) {
      // ignore
    }
  }

  // -- assets (immutable once written) -------------------------------------

  @override
  Future<void> putAsset(AssetRecord rec) async {
    try {
      await _assets.record(rec.id).put(db, {
        'id': rec.id,
        'notebookId': rec.notebookId,
        'kind': rec.kind.name,
        'mime': rec.mime,
        'blob': Blob(rec.blob),
        'createdAt': rec.createdAt,
      });
    } catch (_) {
      // ignore
    }
  }

  @override
  Future<AssetRecord?> getAsset(String id) async {
    try {
      final raw = await _assets.record(id).get(db);
      return raw == null ? null : _assetFrom(raw);
    } catch (_) {
      return null;
    }
  }

  @override
  Future<void> deleteAssets(List<String> ids) async {
    try {
      await db.transaction((txn) async {
        for (final id in ids) {
          await _assets.record(id).delete(txn);
        }
      });
    } catch (_) {
      // ignore
    }
  }

  // -- sync meta (Drive sync bookkeeping; app-side extras) ------------------

  /// sync record for a notebook, or null
  Future<SyncMetaRecord?> getSyncMeta(String notebookId) async {
    try {
      final raw = await _syncMeta.record(notebookId).get(db);
      if (raw == null) return null;
      return SyncMetaRecord(
        notebookId: raw['notebookId'] is String
            ? raw['notebookId'] as String
            : notebookId,
        lastSyncedRev: raw['lastSyncedRev'] is num
            ? (raw['lastSyncedRev'] as num).toInt()
            : 0,
        lastSyncedAt: raw['lastSyncedAt'] is num
            ? (raw['lastSyncedAt'] as num).toInt()
            : 0,
        driveFileId: raw['driveFileId'] is String
            ? raw['driveFileId'] as String
            : null,
        dirty: raw['dirty'] == true,
      );
    } catch (_) {
      return null;
    }
  }

  /// insert or update a sync record
  Future<void> putSyncMeta(SyncMetaRecord rec) async {
    try {
      await _syncMeta
          .record(rec.notebookId)
          .put(db, encodeSyncMeta(rec));
    } catch (_) {
      // ignore
    }
  }

  @override
  Future<StorageUsage?> storageUsage() async => null; // no quota API here

  // -- internals -------------------------------------------------------------

  AssetRecord? _assetFrom(Map<String, Object?> raw) {
    try {
      final blobRaw = raw['blob'];
      Uint8List bytes;
      if (blobRaw is Blob) {
        bytes = blobRaw.bytes;
      } else if (blobRaw is Uint8List) {
        bytes = blobRaw; // some backends hand the raw list back
      } else if (blobRaw is String) {
        bytes = base64Decode(blobRaw); // legacy base64 rows
      } else {
        bytes = Uint8List(0);
      }
      return AssetRecord(
        id: raw['id'] as String,
        notebookId: raw['notebookId'] as String,
        kind: AssetKind.values
            .byName(raw['kind'] is String ? raw['kind'] as String : 'thumb'),
        mime: raw['mime'] is String
            ? raw['mime'] as String
            : 'application/octet-stream',
        blob: bytes,
        createdAt: raw['createdAt'] is num
            ? (raw['createdAt'] as num).toInt()
            : 0,
      );
    } catch (_) {
      return null;
    }
  }
}
