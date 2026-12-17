// Persistence seam for the note engine — platform-free so Flutter hosts can
// implement it over SQLite/sqflite, web hosts over IndexedDB, and tests over
// an in-memory map. Contract: all methods are best-effort — implementations
// may swallow write errors; reads return null/[] on miss or failure.

import 'dart:async';

import 'model.dart';

abstract class NoteStore {
  /// all notebooks, newest first
  Future<List<NoteNotebook>> listNotebooks();

  /// notebook by id, or null on miss/failure
  Future<NoteNotebook?> getNotebook(String id);

  /// insert or update a notebook
  Future<void> putNotebook(NoteNotebook nb);

  /// deletes a notebook plus its pages and assets (cascade)
  Future<void> deleteNotebookCascade(String id);

  /// pages of a notebook, sorted by page order
  Future<List<NotePage>> listPages(String notebookId);

  /// insert or update one page
  Future<void> putPage(NotePage page);

  /// insert or update pages as one batch
  Future<void> putPages(List<NotePage> pages);

  /// delete one page (assets untouched)
  Future<void> deletePage(String pageId);

  /// immutable binary assets (PDF underlays, audio recordings, thumbnails)
  Future<void> putAsset(AssetRecord rec);

  /// asset bytes by id, or null on miss/failure
  Future<AssetRecord?> getAsset(String id);

  /// bulk-delete assets by id (missing ids ignored)
  Future<void> deleteAssets(List<String> ids);

  /// rough storage pressure, when the platform can estimate it
  Future<StorageUsage?> storageUsage();
}

/// Storage pressure estimate, when the platform can provide one.
class StorageUsage {
  /// bytes currently used
  final int usage;

  /// bytes allowed; 0 = unknown
  final int quota;

  /// Constant estimates make test fixtures cheap.
  const StorageUsage({required this.usage, required this.quota});
}

/// Debounced page writer — pure (Timer), platform-free. The writer is
/// injected: hosts pass their store's putPage, tests an in-memory collector.
class PageSaver {
  /// schedule a page write; the latest version always wins
  void schedule(NotePage page) {
    _pending = page;
    _timer?.cancel();
    _timer = Timer(_delay, _doFlush);
  }

  /// write immediately (page switch / editor close / app pause)
  Future<void> flush() {
    _timer?.cancel();
    _timer = null;
    final page = _pending;
    _pending = null;
    return page != null ? _write(page) : Future.value();
  }

  /// [write] receives flushed pages; [delay] debounces rapid edits.
  PageSaver({
    required Future<void> Function(NotePage page) write,
    Duration delay = const Duration(milliseconds: 600),
  })  : _write = write,
        _delay = delay;

  final Future<void> Function(NotePage page) _write;
  final Duration _delay;
  NotePage? _pending;
  Timer? _timer;

  void _doFlush() {
    _timer = null;
    final page = _pending;
    _pending = null;
    if (page != null) unawaited(_write(page));
  }
}
