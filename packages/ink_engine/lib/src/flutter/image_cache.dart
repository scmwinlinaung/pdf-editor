// LRU bitmap cache for placed images (web parity: 32 entries, re-insert
// refresh, inflight dedup, version bump on fill). Instance-based — the
// stage owns one; tests and multiple editors never share state.

import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';

import '../model.dart';

/// Decodes asset blobs to [ui.Image]s behind an injected getter, so the
/// same cache serves any NoteStore (Sembast, sqlite, memory).
class ImageCacheFlutter {
  ImageCacheFlutter({
    required Future<AssetRecord?> Function(String id) getAsset,
    this.capacity = 32,
  }) : _getAsset = getAsset;

  final Future<AssetRecord?> Function(String id) _getAsset;

  /// max cached bitmaps
  final int capacity;

  /// bumps whenever a bitmap lands — image painters listen and repaint
  final ValueNotifier<int> version = ValueNotifier(0);

  final Map<String, ui.Image> _map = {};
  final Map<String, Future<ui.Image?>> _inflight = {};

  /// Synchronous hit for the painter's hot path; null = not (yet) loaded.
  ui.Image? peek(String assetId) => _map[assetId];

  /// Async load; concurrent calls for one asset dedup into one decode.
  Future<ui.Image?> load(String assetId) =>
      _inflight.putIfAbsent(assetId, () => _load(assetId));

  Future<ui.Image?> _load(String assetId) async {
    try {
      final rec = await _getAsset(assetId);
      if (rec == null) return null;
      final codec = await ui.instantiateImageCodec(rec.blob);
      final frame = await codec.getNextFrame();
      final image = frame.image;
      // re-insert refresh: most-recently-used sits last
      _map.remove(assetId);
      _map[assetId] = image;
      while (_map.length > capacity) {
        _map.remove(_map.keys.first);
      }
      version.value++;
      return image;
    } catch (_) {
      return null; // decode failures render nothing, like the web cache
    } finally {
      _inflight.remove(assetId);
    }
  }

  void dispose() {
    for (final image in _map.values) {
      image.dispose();
    }
    _map.clear();
    version.dispose();
  }
}
