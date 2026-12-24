// PDF → notebook import — the Dart twin of the npm package's
// importPdf.ts. Creates a notebook whose pages back onto the PDF's pages
// (annotation underlay). The PDF renderer is INJECTED ([openDocument]
// over an UnderlayDoc the host implements) so this stays pure Dart.

import 'dart:typed_data';

import 'model.dart';
import 'store.dart';
import 'underlay_doc.dart';

/// Pure: page aspects (h/w) from rendered viewport sizes.
List<double> aspectsFromViewportSizes(
    List<({double width, double height})> sizes) {
  return sizes.map((s) => s.width > 0 ? s.height / s.width : 1.4142).toList();
}

/// Import PDF bytes as a NEW notebook: one page per PDF page with the
/// page's aspect and an underlay reference to the stored asset. The host
/// opens the document with its own renderer ([openDocument]) and disposes
/// of it however it likes. Returns the new notebook id.
///
/// Mirrors the npm importPdfAsNotebook: notebook named after the file
/// (extension stripped, empty → 'Imported PDF'), asset id `pdf-{notebookId}`,
/// `doc` closed in a finally.
Future<String> importPdfAsNotebook({
  required Uint8List bytes,
  required String fileName,
  required NoteStore store,
  required Future<UnderlayDoc> Function(Uint8List data) openDocument,
  String mime = 'application/pdf',
  String? folderId,
}) async {
  final doc = await openDocument(Uint8List.fromList(bytes));
  try {
    final sizes = <({double width, double height})>[];
    for (var i = 0; i < doc.numPages; i++) {
      final page = await doc.getPage(i);
      sizes.add((width: page.width, height: page.height));
    }
    final aspects = aspectsFromViewportSizes(sizes);
    final baseName = fileName
        .replaceFirst(RegExp(r'\.pdf$', caseSensitive: false), '')
        .trim();
    final seed = createNotebook(baseName.isEmpty ? 'Imported PDF' : baseName);
    final assetId = 'pdf-${seed.id}';
    // immutable model: build the final notebook/page objects directly
    final nb = NoteNotebook(
      id: seed.id,
      v: seed.v,
      name: seed.name,
      createdAt: seed.createdAt,
      updatedAt: seed.updatedAt,
      paper: seed.paper,
      ruled: seed.ruled,
      pageCount: aspects.length,
      audioIds: const [],
      folderId: folderId,
    );
    final pages = <NotePage>[
      for (var i = 0; i < aspects.length; i++)
        NotePage(
          id: createPage(nb.id, i, aspects[i]).id,
          notebookId: nb.id,
          order: i,
          aspect: aspects[i],
          strokes: const [],
          texts: const [],
          shapes: const [],
          underlay: NoteUnderlay(assetId: assetId, pageIndex: i),
          rev: 1,
          updatedAt: nb.createdAt,
        ),
    ];
    await store.putNotebook(nb);
    await store.putAsset(AssetRecord(
      id: assetId,
      notebookId: nb.id,
      kind: AssetKind.pdf,
      mime: mime.isEmpty ? 'application/pdf' : mime,
      blob: Uint8List.fromList(bytes),
      createdAt: nb.createdAt,
    ));
    await store.putPages(pages);
    return nb.id;
  } finally {
    await doc.destroy();
  }
}
