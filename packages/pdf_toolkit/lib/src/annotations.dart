/// Editor-state history — the undo/redo primitive for hosts building an
/// annotation UI on top of this package. The website's PdfEditor keeps the
/// same shape of state (an immutable items list; every insert/move/resize/
/// property edit/remove is one [apply]), so a Flutter host gets the exact
/// editor behavior the site has.
library;

/// Undo/redo over immutable state snapshots. [T] is a whole editor state —
/// for stamps, `List<StampItem>` (copy the list on every edit; the items
/// themselves are immutable [StampItem]s).
///
/// ```dart
/// final history = AnnotationHistory(<StampItem>[]);
/// history.apply([...history.current, newStamp]); // insert
/// history.apply(history.current.map((s) => s.id == id ? s.copyWith(rotDeg: 30) : s).toList());
/// history.undo(); // back one step
/// history.redo();
/// ```
class AnnotationHistory<T> {
  AnnotationHistory(T initial)
      : _current = initial,
        _undo = [],
        _redo = [];

  /// Undo depth cap — the oldest steps fall off (memory bound for long
  /// sessions; the website's editor behaves the same way).
  static const int maxDepth = 100;

  T _current;
  final List<T> _undo;
  final List<T> _redo;

  /// The present state.
  T get current => _current;

  bool get canUndo => _undo.isNotEmpty;
  bool get canRedo => _redo.isNotEmpty;

  /// Commit [next] as the new state. A fresh apply discards the redo stack
  /// (standard editor semantics: after undo + edit you cannot redo).
  void apply(T next) {
    _undo.add(_current);
    if (_undo.length > maxDepth) _undo.removeAt(0);
    _redo.clear();
    _current = next;
  }

  /// Step back. Returns false when there is nothing to undo.
  bool undo() {
    if (_undo.isEmpty) return false;
    _redo.add(_current);
    _current = _undo.removeLast();
    return true;
  }

  /// Step forward. Returns false when there is nothing to redo.
  bool redo() {
    if (_redo.isEmpty) return false;
    _undo.add(_current);
    _current = _redo.removeLast();
    return true;
  }
}
