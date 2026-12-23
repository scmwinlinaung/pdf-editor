// Batteries-included reference NoteStore over plain maps — the Dart twin of
// the web package's IndexedDB defaultNoteStore (minus the disk). Persists for
// the lifetime of the object, so it suits tests, previews, and demos; real
// apps copy its shape over sqflite/Hive/files (see the README recipe).

import 'model.dart';
import 'store.dart';

/// A complete [NoteStore] in memory. Lists come back in the same order the
/// interface promises (notebooks newest-first, pages by order).
class MemoryNoteStore implements NoteStore {
  final Map<String, NoteNotebook> _notebooks = {};
  final Map<String, NotePage> _pages = {};
  final Map<String, AssetRecord> _assets = {};

  @override
  Future<List<NoteNotebook>> listNotebooks() async {
    final list = [..._notebooks.values];
    // newest-first; ties keep store (insertion) order — Dart's List.sort is
    // unstable and same-millisecond updatedAt must not flip rows (the web
    // twin's Array.sort is stable, so this matches it)
    final indexed = List<MapEntry<int, NoteNotebook>>.generate(
        list.length, (i) => MapEntry(i, list[i]));
    indexed.sort((x, y) {
      final c = y.value.updatedAt.compareTo(x.value.updatedAt);
      return c != 0 ? c : x.key.compareTo(y.key);
    });
    return indexed.map((e) => e.value).toList();
  }

  @override
  Future<NoteNotebook?> getNotebook(String id) async => _notebooks[id];

  @override
  Future<void> putNotebook(NoteNotebook nb) async {
    _notebooks[nb.id] = nb;
  }

  @override
  Future<void> deleteNotebookCascade(String id) async {
    _notebooks.remove(id);
    _pages.removeWhere((_, p) => p.notebookId == id);
    _assets.removeWhere((_, a) => a.notebookId == id);
  }

  @override
  Future<List<NotePage>> listPages(String notebookId) async {
    final list =
        _pages.values.where((p) => p.notebookId == notebookId).toList();
    list.sort((a, b) => a.order.compareTo(b.order));
    return list;
  }

  @override
  Future<void> putPage(NotePage page) async {
    _pages[page.id] = page;
  }

  @override
  Future<void> putPages(List<NotePage> pages) async {
    for (final p in pages) {
      _pages[p.id] = p;
    }
  }

  @override
  Future<void> deletePage(String pageId) async {
    _pages.remove(pageId);
  }

  @override
  Future<void> putAsset(AssetRecord rec) async {
    _assets[rec.id] = rec;
  }

  @override
  Future<AssetRecord?> getAsset(String id) async => _assets[id];

  @override
  Future<void> deleteAssets(List<String> ids) async {
    for (final id in ids) {
      _assets.remove(id);
    }
  }

  @override
  Future<StorageUsage?> storageUsage() async =>
      const StorageUsage(usage: 0, quota: 0);
}
