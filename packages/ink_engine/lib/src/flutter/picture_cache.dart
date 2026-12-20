// Recorded-picture cache for the committed ink/highlight layers. One
// ui.Picture per (layer, page, rev, size); a rev change records a fresh
// picture, so per-frame painting is a single drawPicture — and the eraser's
// throttled host mutations confirm themselves by rotation, not re-recording.

import 'dart:ui' as ui;

import 'engine.dart' show ErasePunch;

/// LRU of recorded pictures. Evicted pictures go through a two-generation
/// graveyard before [ui.Picture.dispose] so a RepaintBoundary-cached layer
/// can never touch a disposed picture.
class PictureCache {
  PictureCache({this.capacity = 8});

  /// max live pictures per layer
  final int capacity;

  final Map<String, ui.Picture> _map = {};
  final List<_Grave> _graveyard = [];
  int _stamp = 0;

  ui.Picture? get(String key) => _map[key];

  void put(String key, ui.Picture picture) {
    _stamp++;
    final old = _map[key];
    if (old != null) {
      _graveyard.add(_Grave(old, _stamp));
    }
    _map[key] = picture;
    while (_map.length > capacity) {
      _graveyard.add(_Grave(_map.remove(_map.keys.first)!, _stamp));
    }
    // dispose only entries from two generations back — any layer still
    // holding a reference has been rasterized by then
    _graveyard.removeWhere((g) {
      if (_stamp - g.stamp < 2) return false;
      g.picture.dispose();
      return true;
    });
  }

  void clear() {
    _map.clear();
    for (final g in _graveyard) {
      g.picture.dispose();
    }
    _graveyard.clear();
  }
}

class _Grave {
  final ui.Picture picture;
  final int stamp;
  _Grave(this.picture, this.stamp);
}

/// Accumulates the eraser's destination-out punches applied since the
/// current picture generation was recorded. The authoritative page mutation
/// lands a frame later (16ms throttle); until then every repaint replays the
/// cached picture plus all buffered punches — web's two-phase erase design.
class PunchBuffer {
  final List<ErasePunch> punches = [];
  int? _recordedRev;

  /// Record one eraser punch (the stage forwards engine punches here).
  void add(ErasePunch punch) => punches.add(punch);

  /// Drop buffered punches when the page rev moved — the fresh picture
  /// already contains the erased state. Called from the painter's paint().
  /// The first call adopts the current rev without clearing: punches buffered
  /// before any picture was recorded belong to the picture being painted.
  void clearForRev(int rev) {
    if (_recordedRev != null && _recordedRev != rev) {
      punches.clear();
    }
    _recordedRev = rev;
  }
}
