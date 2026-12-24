// LRU raster cache for PDF-underlay pages. The host's UnderlayDoc renders
// a page to encoded bytes; this cache decodes them to ui.Images keyed by
// (assetId, pageIndex, pixelWidth) — the same peek-then-decode +
// version-bump pattern as ImageCacheFlutter.

import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';

import '../underlay_doc.dart';

class UnderlayCacheFlutter {
  UnderlayCacheFlutter({required this.doc, this.capacity = 8});

  /// the host's PDF renderer — [UnderlayDoc.getPage] does the rastering
  final UnderlayDoc doc;

  final int capacity;

  /// bumps whenever a raster lands — underlay painters listen and repaint
  final ValueNotifier<int> version = ValueNotifier(0);

  final Map<String, ui.Image> _map = {};
  final Map<String, Future<ui.Image?>> _inflight = {};

  String keyFor(String assetId, int pageIndex, int widthPx) =>
      '$assetId:$pageIndex:$widthPx';

  /// Synchronous hit for the painter's hot path; null = not (yet) rendered.
  ui.Image? peek(String assetId, int pageIndex, int widthPx) =>
      _map[keyFor(assetId, pageIndex, widthPx)];

  /// Async render+decode; concurrent calls for one key dedup into one job.
  Future<ui.Image?> load(String assetId, int pageIndex, int widthPx) {
    final key = keyFor(assetId, pageIndex, widthPx);
    return _inflight.putIfAbsent(key, () => _load(key, pageIndex, widthPx));
  }

  Future<ui.Image?> _load(String key, int pageIndex, int widthPx) async {
    try {
      final page = await doc.getPage(pageIndex, widthPx: widthPx.toDouble());
      final codec = await ui.instantiateImageCodec(page.bytes);
      final frame = await codec.getNextFrame();
      final image = frame.image;
      _map.remove(key);
      _map[key] = image;
      while (_map.length > capacity) {
        _map.remove(_map.keys.first);
      }
      version.value++;
      return image;
    } catch (_) {
      return null; // render failures leave the paper blank, like the web
    } finally {
      _inflight.remove(key);
    }
  }

  void dispose() {
    _map.clear();
    version.dispose();
  }
}
