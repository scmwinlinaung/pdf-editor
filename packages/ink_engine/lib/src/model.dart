// Notes document model — notebooks -> pages -> strokes/texts/shapes.
// Geometry is stored in page fractions (0..1, top-left origin) so items
// survive window resizes and zoom. Sync-ready: stable ids, updatedAt, rev.

import 'dart:math' as math;
import 'dart:typed_data';

import 'types.dart';

/// Schema version stamped on new notebooks — migration hook.
const int noteSchemaVersion = 1;

/// Which ink a stroke renders as — alias kept for parity with the web engine.
typedef InkKind = InkToolKind;

/// A stored stroke point: fraction coords + optional pressure.
class StrokePoint implements StrokePointLike {
  /// fraction of page width (0..1)
  @override
  final double x;

  /// fraction of page height (0..1)
  @override
  final double y;

  /// pressure 0..1 at this sample (null on older records)
  @override
  final double? p;

  /// live width fraction — always null on STORED points (widths[] is the
  /// stored truth); non-null only transiently inside the commit pipeline
  @override
  final double? wf;

  /// Constant points make test fixtures cheap.
  const StrokePoint({required this.x, required this.y, this.p, this.wf});
}

/// A committed ink stroke: simplified, smoothed points + per-point widths.
class NoteStroke {
  /// stable id — sync + undo identity
  final String id;

  /// which ink the stroke renders as
  final InkKind kind;

  /// hex color
  final String color;

  /// base stroke width as a fraction of page width
  final double widthFrac;

  /// simplified + smoothed points, page fractions (paint order)
  final List<StrokePoint> points;

  /// per-point rendered width (fraction of page width), aligned 1:1 with
  /// points — captures pressure/velocity taper for faithful PDF burn.
  final List<double>? widths;

  /// audio link — present only when captured while a recording was active
  final String? audioId;

  /// ms offsets into that recording's timeline
  final double? t0;
  final double? t1;

  /// Constant strokes make test fixtures cheap.
  const NoteStroke({
    required this.id,
    required this.kind,
    required this.color,
    required this.widthFrac,
    required this.points,
    this.widths,
    this.audioId,
    this.t0,
    this.t1,
  });

  /// Copy with a new id/points/widths; kind, color, and audio links carry over.
  NoteStroke copyWith(
          {String? id, List<StrokePoint>? points, List<double>? widths}) =>
      NoteStroke(
        id: id ?? this.id,
        kind: kind,
        color: color,
        widthFrac: widthFrac,
        points: points ?? List.of(this.points),
        widths: widths ?? (this.widths == null ? null : List.of(this.widths!)),
        audioId: audioId,
        t0: t0,
        t1: t1,
      );
}

/// A committed text box.
class NoteTextItem {
  /// stable id — sync + undo identity
  final String id;

  /// top-left anchor, fractions
  final double x;
  final double y;

  /// wrap width (fraction of page width)
  final double? wFrac;

  /// font size as a fraction of page width
  final double fontSizeFrac;

  /// hex color
  final String color;

  /// the text content (line breaks render literally)
  final String text;

  /// opaque backdrop under the text (white-out)
  final String? backgroundColor;

  /// Constant items make test fixtures cheap.
  const NoteTextItem({
    required this.id,
    required this.x,
    required this.y,
    this.wFrac,
    required this.fontSizeFrac,
    required this.color,
    required this.text,
    this.backgroundColor,
  });
}

/// Geometry-tool shapes.
enum ShapeKind { line, rect, ellipse }

/// A committed shape — atomic; the eraser removes it whole.
class NoteShapeItem {
  /// stable id — sync + undo identity
  final String id;

  /// which shape
  final ShapeKind kind;

  /// drag start x, fraction of page width
  final double x0;

  /// drag start y, fraction of page height
  final double y0;

  /// drag end x, fraction of page width
  final double x1;

  /// drag end y, fraction of page height
  final double y1;

  /// hex color
  final String color;

  /// outline width as a fraction of page width
  final double widthFrac;

  /// fill color; null = outline only
  final String? fill;

  /// Constant shapes make test fixtures cheap.
  const NoteShapeItem({
    required this.id,
    required this.kind,
    required this.x0,
    required this.y0,
    required this.x1,
    required this.y1,
    required this.color,
    required this.widthFrac,
    this.fill,
  });
}

/// Imported PDF page backing this note page.
class NoteUnderlay {
  /// assets-store id of the imported PDF
  final String assetId;

  /// 0-based page index inside that PDF
  final int pageIndex;

  const NoteUnderlay({required this.assetId, required this.pageIndex});
}

/// A raster image placed on a note page (photo/screenshot insert).
class NoteImageItem {
  /// stable id — sync + undo identity
  final String id;

  /// assets-store row holding the bitmap blob (kind 'image')
  final String assetId;

  /// top-left anchor, fractions
  final double x;
  final double y;

  /// width as a fraction of page width — height follows via aspect
  final double wFrac;

  /// natural bitmap h/w (matches page-aspect convention) — resize stays
  /// aspect-locked even before load
  final double aspect;

  /// Constant items make test fixtures cheap.
  const NoteImageItem({
    required this.id,
    required this.assetId,
    required this.x,
    required this.y,
    required this.wFrac,
    required this.aspect,
  });
}

/// Blank-page paper sizes (underlay pages derive their aspect from the PDF).
enum PaperKind { a4, letter, square }

/// height/width aspect of a page (h/w).
const Map<PaperKind, double> paperAspects = {
  PaperKind.a4: 1.4142,
  PaperKind.letter: 1.2941,
  PaperKind.square: 1.0,
};

/// Handwriting OCR cache, valid while ocr.rev == page rev.
class NoteOcr {
  /// recognized handwriting, whitespace-joined across hits
  final String text;

  /// page rev the OCR was computed against
  final int rev;

  /// epoch ms of completion (debug + cache TTL)
  final int doneAt;

  /// Constant caches make test fixtures cheap.
  const NoteOcr({required this.text, required this.rev, required this.doneAt});
}

/// One page of a notebook: strokes/texts/shapes plus an optional PDF underlay.
class NotePage {
  /// stable id
  final String id;

  /// owning notebook id
  final String notebookId;

  /// sort order inside the notebook
  final int order;

  /// h/w for blank pages; derived from the PDF viewport for underlay pages
  final double aspect;

  /// committed ink strokes (paint order)
  final List<NoteStroke> strokes;

  /// committed text boxes
  final List<NoteTextItem> texts;

  /// committed shapes
  final List<NoteShapeItem> shapes;

  /// placed raster images (below ink in paint order)
  final List<NoteImageItem> images;

  /// imported PDF page backing this page; null on blank pages
  final NoteUnderlay? underlay;

  /// handwriting OCR cache, valid while ocr.rev == rev
  final NoteOcr? ocr;

  /// bumped on every content mutation — OCR cache key + sync dirty detection
  final int rev;

  /// epoch ms — sync ordering
  final int updatedAt;

  /// Constant pages make test fixtures cheap.
  const NotePage({
    required this.id,
    required this.notebookId,
    required this.order,
    required this.aspect,
    required this.strokes,
    required this.texts,
    required this.shapes,
    this.images = const [],
    this.underlay,
    this.ocr,
    required this.rev,
    required this.updatedAt,
  });

  /// Copy with new strokes, bumping rev (OCR cache key) and updatedAt for sync.
  NotePage withStrokes(List<NoteStroke> strokes, {int? rev}) => NotePage(
        id: id,
        notebookId: notebookId,
        order: order,
        aspect: aspect,
        strokes: strokes,
        texts: texts,
        shapes: shapes,
        images: images,
        underlay: underlay,
        ocr: ocr,
        rev: rev ?? this.rev + 1,
        updatedAt: DateTime.now().millisecondsSinceEpoch,
      );
}

/// A notebook: library metadata; pages are stored separately.
class NoteNotebook {
  /// stable id
  final String id;

  /// noteSchemaVersion at last write — record-level migration hook
  final int v;

  /// display name (trimmed; empty names become 'Untitled note')
  final String name;

  /// epoch ms — library sort
  final int createdAt;

  /// epoch ms — library sort + sync ordering
  final int updatedAt;

  /// blank-page paper size
  final PaperKind paper;

  /// ruled writing lines on plain pages (underlay PDF pages stay untouched)
  final bool ruled;

  /// denormalized page count for the library grid
  final int pageCount;

  /// assets-store id of the cover JPEG
  final String? thumbAssetId;

  /// audio recording ids linked to this notebook
  final List<String> audioIds;

  /// library folder this notebook lives in (folder NAME is the sync
  /// identity on Drive — ids don't survive a cross-device restore);
  /// null = library root
  final String? folderId;

  /// Constant notebooks make test fixtures cheap.
  const NoteNotebook({
    required this.id,
    required this.v,
    required this.name,
    required this.createdAt,
    required this.updatedAt,
    required this.paper,
    required this.ruled,
    required this.pageCount,
    this.thumbAssetId,
    required this.audioIds,
    this.folderId,
  });

  /// Copy helper (the class is immutable).
  NoteNotebook withFolderId(String? folderId) => NoteNotebook(
        id: id,
        v: v,
        name: name,
        createdAt: createdAt,
        updatedAt: updatedAt,
        paper: paper,
        ruled: ruled,
        pageCount: pageCount,
        thumbAssetId: thumbAssetId,
        audioIds: audioIds,
        folderId: folderId,
      );
}

/// Binary asset types stored alongside notebooks.
enum AssetKind { pdf, audio, thumb, image }

/// An immutable binary asset: PDF underlay, audio recording, or cover JPEG.
class AssetRecord {
  /// stable id — referenced by pages and notebooks
  final String id;

  /// owning notebook id (cascade-deleted with it)
  final String notebookId;

  /// which kind of asset
  final AssetKind kind;

  /// MIME type (application/pdf, audio/webm, image/jpeg, …)
  final String mime;

  /// raw bytes
  final Uint8List blob;

  /// epoch ms — debug + storage pruning
  final int createdAt;

  /// Constant records make test fixtures cheap.
  const AssetRecord({
    required this.id,
    required this.notebookId,
    required this.kind,
    required this.mime,
    required this.blob,
    required this.createdAt,
  });
}

/// Per-notebook sync bookkeeping. Created with store schema v1.
class SyncMetaRecord {
  /// notebook this row tracks
  final String notebookId;

  /// notebook watermark at last successful push
  final int lastSyncedRev;

  /// epoch ms of the last successful push
  final int lastSyncedAt;

  /// remote file id once uploaded; null until the first push
  final String? driveFileId;

  /// true when local revs haven't been pushed yet
  final bool dirty;

  /// Constant records make test fixtures cheap.
  const SyncMetaRecord({
    required this.notebookId,
    required this.lastSyncedRev,
    required this.lastSyncedAt,
    this.driveFileId,
    required this.dirty,
  });
}

// ---------------------------------------------------------------------------
// Factories + normalization
// ---------------------------------------------------------------------------

final math.Random _random = math.Random.secure();

/// UUID v4-format id with enough entropy for note ids.
String newId() {
  final b = List<int>.generate(16, (_) => _random.nextInt(256));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  final h = b.map((x) => x.toRadixString(16).padLeft(2, '0')).join();
  return '${h.substring(0, 8)}-${h.substring(8, 12)}-${h.substring(12, 16)}-'
      '${h.substring(16, 20)}-${h.substring(20)}';
}

/// Create a notebook with fresh ids/timestamps; blank names get a default.
NoteNotebook createNotebook(String name,
    [PaperKind paper = PaperKind.a4, bool ruled = true]) {
  final now = DateTime.now().millisecondsSinceEpoch;
  final trimmed = name.trim();
  return NoteNotebook(
    id: newId(),
    v: noteSchemaVersion,
    name: trimmed.isEmpty ? 'Untitled note' : trimmed,
    createdAt: now,
    updatedAt: now,
    paper: paper,
    ruled: ruled,
    pageCount: 0,
    audioIds: [],
  );
}

/// Create a blank page (no content) at [order] with the given aspect.
NotePage createPage(String notebookId, int order, double aspect) => NotePage(
      id: newId(),
      notebookId: notebookId,
      order: order,
      aspect: aspect,
      strokes: [],
      texts: [],
      shapes: [],
      images: [],
      rev: 1,
      updatedAt: DateTime.now().millisecondsSinceEpoch,
    );

/// Copy a page for duplication flows: fresh lists, identical stroke content.
NotePage clonePage(NotePage page) => NotePage(
      id: page.id,
      notebookId: page.notebookId,
      order: page.order,
      aspect: page.aspect,
      strokes: [
        for (final s in page.strokes) s.copyWith(points: null, widths: null),
      ],
      texts: List.of(page.texts),
      shapes: List.of(page.shapes),
      images: List.of(page.images),
      underlay: page.underlay,
      ocr: page.ocr,
      rev: page.rev,
      updatedAt: page.updatedAt,
    );

// ---------------------------------------------------------------------------
// Migration: raw decoded JSON records -> validated models
// ---------------------------------------------------------------------------

bool _finiteIn(Object? v, [double lo = 0, double hi = 1]) =>
    v is num && v.isFinite && v >= lo && v <= hi;

double _numOr(Object? v, double fallback) =>
    v is num && v.isFinite ? v.toDouble() : fallback;

String _strOr(Object? v, String fallback) => v is String ? v : fallback;

int _intOr(Object? v, int fallback) =>
    v is num && v.isFinite ? v.toInt() : fallback;

/// Normalize a raw decoded store record into a [NoteNotebook], filling
/// defaults and dropping unknown fields so older records keep working
/// across app updates. Returns null when no id is present.
NoteNotebook? migrateNotebook(Map<String, dynamic>? raw) {
  if (raw == null) return null;
  final id = raw['id'];
  if (id is! String) return null;
  PaperKind paper = PaperKind.a4;
  final rawPaper = raw['paper'];
  if (rawPaper is String) {
    try {
      paper = PaperKind.values.byName(rawPaper);
    } catch (_) {
      paper = PaperKind.a4;
    }
  }
  final audioIds = <String>[
    if (raw['audioIds'] is List)
      for (final s in (raw['audioIds'] as List))
        if (s is String) s,
  ];
  final name = raw['name'];
  return NoteNotebook(
    id: id,
    v: noteSchemaVersion,
    name: name is String && name.trim().isNotEmpty ? name : 'Untitled note',
    createdAt: _intOr(raw['createdAt'], DateTime.now().millisecondsSinceEpoch),
    updatedAt: _intOr(raw['updatedAt'], DateTime.now().millisecondsSinceEpoch),
    paper: paper,
    ruled: raw['ruled'] != false,
    pageCount: math.max(0, _intOr(raw['pageCount'], 0)),
    thumbAssetId:
        raw['thumbAssetId'] is String ? raw['thumbAssetId'] as String : null,
    audioIds: audioIds,
    // folderId must survive migration (web bundles carry it) — an explicit
    // read keeps assignments from vanishing on every parse
    folderId:
        raw['folderId'] is String && (raw['folderId'] as String).isNotEmpty
            ? raw['folderId'] as String
            : null,
  );
}

/// Normalize a raw page record. Returns null for unrecoverable records.
NotePage? migratePage(Map<String, dynamic>? raw) {
  if (raw == null) return null;
  final id = raw['id'];
  final notebookId = raw['notebookId'];
  if (id is! String || notebookId is! String) return null;
  final strokes = <NoteStroke>[];
  if (raw['strokes'] is List) {
    for (final s in (raw['strokes'] as List)) {
      if (s is! Map) continue;
      final migrated = _migrateStroke(s.cast<String, dynamic>());
      if (migrated != null) strokes.add(migrated);
    }
  }
  final texts = <NoteTextItem>[
    if (raw['texts'] is List)
      for (final t in (raw['texts'] as List))
        if (t is Map) _migrateText(t.cast<String, dynamic>()),
  ];
  final shapes = <NoteShapeItem>[
    if (raw['shapes'] is List)
      for (final s in (raw['shapes'] as List))
        if (s is Map) _migrateShape(s.cast<String, dynamic>()),
  ];
  final images = <NoteImageItem>[];
  if (raw['images'] is List) {
    for (final i in (raw['images'] as List)) {
      if (i is! Map) continue;
      final migrated = _migrateImage(i.cast<String, dynamic>());
      if (migrated != null) images.add(migrated);
    }
  }
  final revRaw = raw['rev'];
  final rev = revRaw is num && revRaw >= 1 ? revRaw.toInt() : 1;
  final aspect = _numOr(raw['aspect'], paperAspects[PaperKind.a4]!);
  return NotePage(
    id: id,
    notebookId: notebookId,
    order: _intOr(raw['order'], 0),
    aspect: aspect > 0 ? aspect : paperAspects[PaperKind.a4]!,
    strokes: strokes,
    texts: texts,
    shapes: shapes,
    images: images,
    underlay: _migrateUnderlay(raw['underlay']),
    ocr: _migrateOcr(raw['ocr']),
    rev: rev,
    updatedAt: _intOr(raw['updatedAt'], DateTime.now().millisecondsSinceEpoch),
  );
}

NoteUnderlay? _migrateUnderlay(Object? raw) {
  if (raw is! Map) return null;
  final assetId = raw['assetId'];
  final pageIndex = raw['pageIndex'];
  if (assetId is! String || pageIndex is! num || pageIndex < 0) return null;
  return NoteUnderlay(assetId: assetId, pageIndex: pageIndex.toInt());
}

NoteOcr? _migrateOcr(Object? raw) {
  if (raw is! Map) return null;
  final text = raw['text'];
  final rev = raw['rev'];
  if (text is! String || rev is! num) return null;
  return NoteOcr(
    text: text,
    rev: rev.toInt(),
    doneAt: _intOr(raw['doneAt'], DateTime.now().millisecondsSinceEpoch),
  );
}

NoteStroke? _migrateStroke(Map<String, dynamic> raw) {
  final id = raw['id'];
  final rawPoints = raw['points'];
  if (id is! String || rawPoints is! List || rawPoints.isEmpty) return null;
  final points = <StrokePoint>[];
  for (final p in rawPoints) {
    if (p is! Map) continue;
    if (!_finiteIn(p['x']) || !_finiteIn(p['y'])) continue;
    final pp = p['p'];
    points.add(StrokePoint(
      x: (p['x'] as num).toDouble(),
      y: (p['y'] as num).toDouble(),
      p: _finiteIn(pp ?? -1) ? (pp as num).toDouble() : null,
    ));
  }
  if (points.isEmpty) return null;
  InkKind kind = InkToolKind.pen;
  final rawKind = raw['kind'];
  if (rawKind is String) {
    try {
      kind = InkToolKind.values.byName(rawKind);
    } catch (_) {
      kind = InkToolKind.pen;
    }
  }
  final rawWidths = raw['widths'];
  final widths = <double>[
    if (rawWidths is List)
      for (final w in rawWidths)
        if (w is num && w.isFinite) w.toDouble(),
  ];
  final rawAudio = raw['audioId'];
  return NoteStroke(
    id: id,
    kind: kind,
    color: _strOr(raw['color'], '#1f2937'),
    widthFrac: _finiteIn(raw['widthFrac'], 0.0005, 0.2)
        ? (raw['widthFrac'] as num).toDouble()
        : 0.004,
    points: points,
    widths: widths.isEmpty ? null : widths,
    audioId: rawAudio is String ? rawAudio : null,
    t0: raw['t0'] is num ? (raw['t0'] as num).toDouble() : null,
    t1: raw['t1'] is num ? (raw['t1'] as num).toDouble() : null,
  );
}

NoteTextItem _migrateText(Map<String, dynamic> raw) => NoteTextItem(
      id: _strOr(raw['id'], newId()),
      x: _numOr(raw['x'], 0),
      y: _numOr(raw['y'], 0),
      wFrac: raw['wFrac'] is num ? (raw['wFrac'] as num).toDouble() : null,
      fontSizeFrac: _numOr(raw['fontSizeFrac'], 0.02),
      color: _strOr(raw['color'], '#1f2937'),
      text: _strOr(raw['text'], ''),
      backgroundColor: raw['backgroundColor'] is String
          ? raw['backgroundColor'] as String
          : null,
    );

NoteShapeItem _migrateShape(Map<String, dynamic> raw) {
  ShapeKind kind = ShapeKind.rect;
  final rawKind = raw['kind'];
  if (rawKind is String) {
    try {
      kind = ShapeKind.values.byName(rawKind);
    } catch (_) {
      kind = ShapeKind.rect;
    }
  }
  return NoteShapeItem(
    id: _strOr(raw['id'], newId()),
    kind: kind,
    x0: _numOr(raw['x0'], 0),
    y0: _numOr(raw['y0'], 0),
    x1: _numOr(raw['x1'], 0),
    y1: _numOr(raw['y1'], 0),
    color: _strOr(raw['color'], '#1f2937'),
    widthFrac: _numOr(raw['widthFrac'], 0.004),
    fill: raw['fill'] is String ? raw['fill'] as String : null,
  );
}

/// Validate a raw image record — drops garbage rows instead of trusting them.
NoteImageItem? _migrateImage(Map<String, dynamic> raw) {
  final id = raw['id'];
  final assetId = raw['assetId'];
  if (id is! String || assetId is! String) return null;
  if (!_finiteIn(raw['x']) || !_finiteIn(raw['y'])) return null;
  if (!_finiteIn(raw['wFrac'], 0.005, 2)) return null;
  final aspect = raw['aspect'];
  if (aspect is! num || !aspect.isFinite || aspect < 0.05 || aspect > 20) {
    return null;
  }
  return NoteImageItem(
    id: id,
    assetId: assetId,
    x: (raw['x'] as num).toDouble(),
    y: (raw['y'] as num).toDouble(),
    wFrac: (raw['wFrac'] as num).toDouble(),
    aspect: aspect.toDouble(),
  );
}
