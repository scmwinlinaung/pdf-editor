// NoteDocController — the ChangeNotifier port of react/useNoteDoc.ts: loads
// a notebook + its pages into memory and owns ALL writes through the injected
// NoteStore. mutatePage is the single mutation path: snapshot → apply → rev
// bump → debounced save. Undo/redo history is per active page and lives here
// so there is exactly one owner of document state. Hosts drive lifecycle:
// call flush() from app-state observers (web's pagehide/visibilitychange
// analog) and load() when the target notebook changes.

import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/foundation.dart';

import '../model.dart';
import '../store.dart';

/// max undo snapshots kept per active page (web parity)
const int _undoCap = 49;

int _now() => DateTime.now().millisecondsSinceEpoch;

/// Document state for the note editor: notebook + pages + undo/redo +
/// persistence. One controller per open notebook.
class NoteDocController extends ChangeNotifier {
  NoteDocController({
    required NoteStore store,
    Duration saverDelay = const Duration(milliseconds: 600),
  })  : _store = store,
        _saver = PageSaver(write: store.putPage, delay: saverDelay);

  final NoteStore _store;
  final PageSaver _saver;

  bool _ready = false;
  NoteNotebook? _notebook;
  List<NotePage> _pages = [];
  int _pageIndex = 0;
  String? _activeId;
  final List<NotePage> _past = [];
  final List<NotePage> _future = [];
  int _loadEpoch = 0;

  /// load() finished — notebook may still be null (nothing at that id)
  bool get ready => _ready;

  /// open notebook, null until loaded / when the store has no such notebook
  NoteNotebook? get notebook => _notebook;

  /// pages in display order (unmodifiable view)
  List<NotePage> get pages => List.unmodifiable(_pages);

  /// current page index into [pages]
  int get pageIndex => _pageIndex;

  /// pages[pageIndex] or null
  NotePage? get activePage =>
      _pageIndex >= 0 && _pageIndex < _pages.length ? _pages[_pageIndex] : null;

  /// backing store — hosts (and the editor's image flow) write assets here
  NoteStore get store => _store;

  bool get canUndo => _past.isNotEmpty;
  bool get canRedo => _future.isNotEmpty;

  // -- load ------------------------------------------------------------

  /// Load [notebookId] from the store; an empty notebook bootstraps one
  /// blank first page (web parity). Reset state up front so a slow load
  /// never shows a previous notebook's pages; a newer load supersedes an
  /// older in-flight one.
  Future<void> load(String? notebookId) async {
    final epoch = ++_loadEpoch;
    _ready = false;
    _notebook = null;
    _pages = [];
    _pageIndex = 0;
    _activeId = null;
    _past.clear();
    _future.clear();
    notifyListeners();
    if (notebookId == null) return;

    var nb = await _store.getNotebook(notebookId);
    if (epoch != _loadEpoch) return; // superseded
    if (nb == null) {
      _ready = true;
      notifyListeners();
      return;
    }
    var loaded = await _store.listPages(nb.id);
    if (epoch != _loadEpoch) return;
    if (loaded.isEmpty) {
      final first = createPage(nb.id, 0, paperAspects[nb.paper]!);
      loaded = [first];
      await _store.putPages([first]);
      nb = _copyNb(nb, pageCount: 1);
      await _store.putNotebook(nb);
    }
    _past.clear();
    _future.clear();
    _activeId = loaded[0].id;
    _notebook = nb;
    _pages = loaded;
    _pageIndex = 0;
    _ready = true;
    notifyListeners();
  }

  // -- mutation + history ----------------------------------------------

  /// The single mutation path: snapshot → apply → rev bump → debounced save.
  /// [fn] receives a clone of the current page and returns the new page;
  /// rev becomes current.rev + 1 and updatedAt is stamped here regardless of
  /// what [fn] set. Pass snapshotUndo:false for intra-gesture deltas — take
  /// ONE snapshot at gesture start instead.
  void mutatePage(
    String pageId,
    NotePage Function(NotePage draft) fn, {
    bool snapshotUndo = true,
  }) {
    final idx = _pages.indexWhere((p) => p.id == pageId);
    if (idx == -1) return;
    final current = _pages[idx];
    if (snapshotUndo) {
      while (_past.length > _undoCap - 1) {
        _past.removeAt(0);
      }
      _past.add(clonePage(current));
      _future.clear();
    }
    final next = _bump(fn(clonePage(current)), rev: current.rev + 1);
    _saver.schedule(next);
    _pages = List.of(_pages)..[idx] = next;
    // notebook timestamp moves in memory only — the next putNotebook persists it
    if (_notebook != null) _notebook = _copyNb(_notebook!, updatedAt: _now());
    notifyListeners();
  }

  /// undo the latest snapshot on the active page
  void undo() {
    final idx = _pages.indexWhere((p) => p.id == _activeId);
    if (idx == -1 || _past.isEmpty) return;
    final snapshot = _past.removeLast();
    final current = _pages[idx];
    _future.insert(0, clonePage(current));
    if (_future.length > _undoCap) _future.removeLast();
    final restored = _bump(clonePage(snapshot), rev: current.rev + 1);
    _saver.schedule(restored);
    _pages = List.of(_pages)..[idx] = restored;
    notifyListeners();
  }

  /// redo the latest undone mutation on the active page
  void redo() {
    final idx = _pages.indexWhere((p) => p.id == _activeId);
    if (idx == -1 || _future.isEmpty) return;
    final next = _future.removeAt(0);
    final current = _pages[idx];
    while (_past.length > _undoCap) {
      _past.removeAt(0);
    }
    _past.add(clonePage(current));
    final restored = _bump(clonePage(next), rev: current.rev + 1);
    _saver.schedule(restored);
    _pages = List.of(_pages)..[idx] = restored;
    notifyListeners();
  }

  // -- page navigation + structure --------------------------------------

  /// switch pages: flush pending writes, clear history (undo never crosses
  /// page boundaries).
  void setPageIndex(int i) {
    unawaited(_saver.flush());
    if (i >= 0 && i < _pages.length) _activeId = _pages[i].id;
    _past.clear();
    _future.clear();
    _pageIndex = i;
    notifyListeners();
  }

  /// create a page, navigate to it, resolve with its id (null w/o notebook)
  Future<String?> addPage() async {
    final nb = _notebook;
    if (nb == null) return null;
    await _saver.flush();
    final next = createPage(nb.id, _pages.length, paperAspects[nb.paper]!);
    _pages = [..._pages, next];
    _activeId = next.id;
    await _store.putPages([next]);
    _notebook = _copyNb(nb, pageCount: _pages.length, updatedAt: _now());
    unawaited(_store.putNotebook(_notebook!));
    _past.clear();
    _future.clear();
    _pageIndex = _pages.length - 1;
    notifyListeners();
    return next.id;
  }

  /// insert a copy of [pageId] right after it, renumbering orders
  Future<void> duplicatePage(String pageId) async {
    final nb = _notebook;
    if (nb == null) return;
    final idx = _pages.indexWhere((p) => p.id == pageId);
    if (idx == -1) return;
    await _saver.flush();
    final src = _pages[idx];
    final copy = _rebuild(
      clonePage(src),
      id: newId(),
      notebookId: nb.id,
      rev: 1,
      updatedAt: _now(),
    );
    final out = List.of(_pages)..insert(idx + 1, copy);
    final renumbered = [
      for (var i = 0; i < out.length; i++) _rebuild(out[i], order: i),
    ];
    _pages = renumbered;
    await _store.putPages(renumbered);
    _notebook = _copyNb(nb, pageCount: renumbered.length, updatedAt: _now());
    unawaited(_store.putNotebook(_notebook!));
    notifyListeners();
  }

  /// delete [pageId], renumber orders, clamp the selection
  Future<void> removePage(String pageId) async {
    final nb = _notebook;
    if (nb == null) return;
    await _saver.flush();
    final remaining = [
      for (var i = 0; i < _pages.length; i++)
        if (_pages[i].id != pageId) _pages[i],
    ];
    final renumbered = [
      for (var i = 0; i < remaining.length; i++) _rebuild(remaining[i], order: i),
    ];
    await _store.deletePage(pageId);
    _pages = renumbered;
    _notebook = _copyNb(nb, pageCount: remaining.length, updatedAt: _now());
    unawaited(_store.putNotebook(_notebook!));
    // web parity: clamp to [0, len-1] where len-1 can be -1 → 0 on empty
    _pageIndex = math.max(0, math.min(_pageIndex, remaining.length - 1));
    _activeId = remaining.isNotEmpty
        ? remaining[
                math.max(0, math.min(_pageIndex, remaining.length - 1))]
            .id
        : null;
    _past.clear();
    _future.clear();
    notifyListeners();
  }

  // -- notebook metadata ------------------------------------------------

  /// rename the notebook; empty is allowed — migrateNotebook normalizes ''
  /// to 'Untitled note' on next load
  Future<void> rename(String name) async {
    final nb = _notebook;
    if (nb == null) return;
    _touchNb(_copyNb(nb, name: name.trim()));
  }

  /// register a finished recording on the notebook (dedup by id)
  Future<void> attachAudio(String assetId) async {
    final nb = _notebook;
    if (nb == null || nb.audioIds.contains(assetId)) return;
    _touchNb(_copyNb(nb, audioIds: [...nb.audioIds, assetId]));
  }

  // -- persistence ------------------------------------------------------

  /// write the pending page now + persist notebook state (page switch,
  /// editor close, app pause)
  Future<void> flush() async {
    await _saver.flush();
    final nb = _notebook;
    if (nb != null) await _store.putNotebook(nb);
  }

  bool _disposed = false;

  @override
  void dispose() {
    // idempotent — hosts may dispose both explicitly and via the editor
    if (_disposed) return;
    _disposed = true;
    unawaited(_saver.flush());
    super.dispose();
  }

  // -- internals --------------------------------------------------------

  /// persist a notebook change immediately (touch semantics from the web hook)
  void _touchNb(NoteNotebook nb) {
    final next = _copyNb(nb, updatedAt: _now());
    _notebook = next;
    unawaited(_store.putNotebook(next));
    notifyListeners();
  }

  /// NotePage with fresh rev + updatedAt (all other fields kept)
  NotePage _bump(NotePage p, {required int rev}) => NotePage(
        id: p.id,
        notebookId: p.notebookId,
        order: p.order,
        aspect: p.aspect,
        strokes: p.strokes,
        texts: p.texts,
        shapes: p.shapes,
        images: p.images,
        underlay: p.underlay,
        ocr: p.ocr,
        rev: rev,
        updatedAt: _now(),
      );

  NotePage _rebuild(
    NotePage p, {
    String? id,
    String? notebookId,
    int? order,
    int? rev,
    int? updatedAt,
  }) =>
      NotePage(
        id: id ?? p.id,
        notebookId: notebookId ?? p.notebookId,
        order: order ?? p.order,
        aspect: p.aspect,
        strokes: p.strokes,
        texts: p.texts,
        shapes: p.shapes,
        images: p.images,
        underlay: p.underlay,
        ocr: p.ocr,
        rev: rev ?? p.rev,
        updatedAt: updatedAt ?? p.updatedAt,
      );

  NoteNotebook _copyNb(
    NoteNotebook nb, {
    String? name,
    int? pageCount,
    int? updatedAt,
    List<String>? audioIds,
  }) =>
      NoteNotebook(
        id: nb.id,
        v: nb.v,
        name: name ?? nb.name,
        createdAt: nb.createdAt,
        updatedAt: updatedAt ?? nb.updatedAt,
        paper: nb.paper,
        ruled: nb.ruled,
        pageCount: pageCount ?? nb.pageCount,
        thumbAssetId: nb.thumbAssetId,
        audioIds: audioIds ?? nb.audioIds,
      );
}
