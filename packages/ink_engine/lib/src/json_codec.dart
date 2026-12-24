// JSON encoding for the note document model — the write side of the
// migration API in model.dart. Field names match the web app's store and
// backup-bundle schema exactly, so JSON written here restores on the site
// (migrateNotebook/migratePage) and vice versa. Assets carry their bytes
// base64-encoded.

import 'dart:convert';

import 'model.dart';

/// Encode a notebook for storage. Pair with [migrateNotebook] to read back.
Map<String, dynamic> encodeNotebook(NoteNotebook nb) => {
      'id': nb.id,
      'v': nb.v,
      'name': nb.name,
      'createdAt': nb.createdAt,
      'updatedAt': nb.updatedAt,
      'paper': nb.paper.name,
      'ruled': nb.ruled,
      'pageCount': nb.pageCount,
      if (nb.thumbAssetId != null) 'thumbAssetId': nb.thumbAssetId,
      'audioIds': List<String>.of(nb.audioIds),
      if (nb.folderId != null) 'folderId': nb.folderId,
    };

/// Encode a page (with all strokes/texts/shapes/images) for storage. Pair
/// with [migratePage] to read back.
Map<String, dynamic> encodePage(NotePage page) => {
      'id': page.id,
      'notebookId': page.notebookId,
      'order': page.order,
      'aspect': page.aspect,
      'strokes': [for (final s in page.strokes) _encodeStroke(s)],
      'texts': [for (final t in page.texts) _encodeText(t)],
      'shapes': [for (final s in page.shapes) _encodeShape(s)],
      'images': [for (final i in page.images) _encodeImage(i)],
      if (page.underlay != null)
        'underlay': {
          'assetId': page.underlay!.assetId,
          'pageIndex': page.underlay!.pageIndex,
        },
      if (page.ocr != null)
        'ocr': {
          'text': page.ocr!.text,
          'rev': page.ocr!.rev,
          'doneAt': page.ocr!.doneAt,
        },
      'rev': page.rev,
      'updatedAt': page.updatedAt,
    };

Map<String, dynamic> _encodeStroke(NoteStroke s) => {
      'id': s.id,
      'kind': s.kind.name,
      'color': s.color,
      'widthFrac': s.widthFrac,
      'points': [
        for (final p in s.points)
          {'x': p.x, 'y': p.y, if (p.p != null) 'p': p.p},
      ],
      if (s.widths != null) 'widths': List<double>.of(s.widths!),
      if (s.audioId != null) 'audioId': s.audioId,
      if (s.t0 != null) 't0': s.t0,
      if (s.t1 != null) 't1': s.t1,
    };

Map<String, dynamic> _encodeText(NoteTextItem t) => {
      'id': t.id,
      'x': t.x,
      'y': t.y,
      if (t.wFrac != null) 'wFrac': t.wFrac,
      'fontSizeFrac': t.fontSizeFrac,
      'color': t.color,
      'text': t.text,
      if (t.backgroundColor != null) 'backgroundColor': t.backgroundColor,
    };

Map<String, dynamic> _encodeShape(NoteShapeItem s) => {
      'id': s.id,
      'kind': s.kind.name,
      'x0': s.x0,
      'y0': s.y0,
      'x1': s.x1,
      'y1': s.y1,
      'color': s.color,
      'widthFrac': s.widthFrac,
      if (s.fill != null) 'fill': s.fill,
    };

Map<String, dynamic> _encodeImage(NoteImageItem i) => {
      'id': i.id,
      'assetId': i.assetId,
      'x': i.x,
      'y': i.y,
      'wFrac': i.wFrac,
      'aspect': i.aspect,
    };

/// Encode an asset — bytes are base64 text, safe for any JSON store.
/// Pair with [assetFromJson] to read back.
Map<String, dynamic> encodeAsset(AssetRecord rec) => {
      'id': rec.id,
      'notebookId': rec.notebookId,
      'kind': rec.kind.name,
      'mime': rec.mime,
      'blob': base64Encode(rec.blob),
      'createdAt': rec.createdAt,
    };

/// Decode an asset encoded by [encodeAsset].
AssetRecord assetFromJson(Map<String, dynamic> raw) => AssetRecord(
      id: raw['id'] as String,
      notebookId: raw['notebookId'] as String,
      kind: AssetKind.values
          .byName(raw['kind'] is String ? raw['kind'] as String : 'thumb'),
      mime: raw['mime'] is String
          ? raw['mime'] as String
          : 'application/octet-stream',
      blob: base64Decode(raw['blob'] is String ? raw['blob'] as String : ''),
      createdAt: raw['createdAt'] is num
          ? (raw['createdAt'] as num).toInt()
          : DateTime.now().millisecondsSinceEpoch,
    );

/// Encode sync bookkeeping for storage (see [SyncMetaRecord]).
Map<String, dynamic> encodeSyncMeta(SyncMetaRecord m) => {
      'notebookId': m.notebookId,
      'lastSyncedRev': m.lastSyncedRev,
      'lastSyncedAt': m.lastSyncedAt,
      if (m.driveFileId != null) 'driveFileId': m.driveFileId,
      'dirty': m.dirty,
    };

/// Convenience: encode + jsonEncode in one call (for text-file stores).
String encodePageJson(NotePage page) => jsonEncode(encodePage(page));

/// Convenience: decode a JSON page string through [migratePage]. Returns
/// null for unrecoverable records (same contract as migratePage).
NotePage? decodePageJson(String raw) {
  try {
    final decoded = jsonDecode(raw);
    return migratePage(decoded is Map ? decoded.cast<String, dynamic>() : null);
  } catch (_) {
    return null;
  }
}
