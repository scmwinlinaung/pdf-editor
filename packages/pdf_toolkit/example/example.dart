// Example: merge two PDFs, rotate a page, and stamp page numbers.
//
//   cd packages/pdf_toolkit && dart run example/example.dart
import 'dart:io';

import 'package:pdf_toolkit/pdf_toolkit.dart';

Future<void> main() async {
  // read two inputs (any reader works — dart:io, http, Flutter assets)
  final a = File('test/fixtures/classic-3p.pdf').readAsBytesSync();
  final b = File('test/fixtures/objstm-4p.pdf').readAsBytesSync();

  // 1. merge: every page of every input, in order
  final merged = mergePdfs([a, b]);
  await File('/tmp/pdf_toolkit-demo-merged.pdf').writeAsBytes(merged.bytes);
  print('merged → ${merged.name} (${merged.bytes.length} bytes, '
      '${PdfDocument.open(merged.bytes).pageCount} pages)');

  // 2. organize: reorder + rotate (last page first, +90°)
  final organized = organizePdf(
    b,
    [(srcIndex: 3, rotate: 90), (srcIndex: 0, rotate: 0)],
    fileName: 'demo.pdf',
  );
  await File('/tmp/pdf_toolkit-demo-organized.pdf')
      .writeAsBytes(organized.bytes);
  print('organized → ${organized.name} (${organized.bytes.length} bytes)');

  // 3. page numbers on the merged doc
  final numbered = addPageNumbers(merged.bytes, format: '{n} / {N}');
  await File('/tmp/pdf_toolkit-demo-numbered.pdf').writeAsBytes(numbered.bytes);
  print('numbered → ${numbered.name} (${numbered.bytes.length} bytes)');

  // 4. watermark
  final marked = watermarkPdf(merged.bytes, text: 'DEMO', opacity: 0.15);
  await File('/tmp/pdf_toolkit-demo-watermarked.pdf')
      .writeAsBytes(marked.bytes);
  print('watermarked → ${marked.name} (${marked.bytes.length} bytes)');
}
