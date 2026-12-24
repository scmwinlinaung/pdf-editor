// Host-injected PDF renderer seam — the Dart twin of the npm package's
// underlayDoc.ts. ink_engine never links a PDF engine: a Flutter host
// implements [UnderlayDoc] over whatever plugin it chose (pdfrx, pdfium,
// …) and hands the instance to NoteEditorView / importPdfAsNotebook /
// exportNotebookToPdf. Pure Dart — no dart:ui here; the Flutter layer
// decodes the returned bytes.

import 'dart:typed_data';

/// A PDF document the host has opened. [numPages] is 1-based count; page
/// [index] parameters are 0-based, mirroring NotePage.underlay.pageIndex.
abstract class UnderlayDoc {
  int get numPages;

  /// Render page [index] at roughly [widthPx] logical pixels of width
  /// (implementations may round; the returned [UnderlayPageBytes.width]
  /// is authoritative). Bytes must be PNG or JPEG — both decode through
  /// the Flutter image cache unchanged.
  Future<UnderlayPageBytes> getPage(int index, {double widthPx});

  /// Release the native document (host plugin's close/dispose).
  Future<void> destroy();
}

class UnderlayPageBytes {
  final double width;
  final double height;
  final Uint8List bytes;
  final String mime;
  const UnderlayPageBytes({
    required this.width,
    required this.height,
    required this.bytes,
    this.mime = 'image/png',
  });
}
