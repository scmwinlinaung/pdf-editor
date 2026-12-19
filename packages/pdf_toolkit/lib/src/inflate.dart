import 'dart:typed_data';

import 'package:archive/archive.dart';

import 'errors.dart';

/// Decode a PDF `/Filter /FlateDecode` stream. PDF FlateDecode is zlib-wrapped
/// (RFC 1950), which is exactly what archive's [ZLibDecoder] expects — NOT raw
/// deflate.
Uint8List flateDecode(List<int> data) {
  try {
    final out = const ZLibDecoder().decodeBytes(data);
    return out is Uint8List ? out : Uint8List.fromList(out);
  } on PdfToolkitException {
    rethrow;
  } catch (_) {
    throw const PdfStructureException(
        'A compressed stream could not be decoded');
  }
}
