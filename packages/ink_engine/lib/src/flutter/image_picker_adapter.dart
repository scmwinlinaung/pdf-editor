// Image picking seam — the default flows through file_selector (all six
// platforms); hosts and tests inject their own [PickImageFn].

import 'dart:typed_data';

import 'package:file_selector/file_selector.dart';

/// What the picker handed back, ready for [prepareImageBytes].
class PickedImage {
  /// raw file bytes
  final Uint8List bytes;

  /// reported MIME type ('' when unknown — the pipeline sniffs)
  final String mime;

  /// original file name (debug + error surfaces)
  final String name;

  const PickedImage({required this.bytes, this.mime = '', this.name = ''});
}

/// Signature of the image picker; return null when the user cancels.
typedef PickImageFn = Future<PickedImage?> Function();

/// Default picker: a native open dialog filtered to images on every
/// platform (file_selector backs iOS/Android/macOS/Windows/Linux/web).
Future<PickedImage?> pickImageViaFileSelector() async {
  const typeGroup = XTypeGroup(label: 'Images', mimeTypes: ['image/*']);
  final file = await openFile(acceptedTypeGroups: [typeGroup]);
  if (file == null) return null;
  final bytes = await file.readAsBytes();
  return PickedImage(
    bytes: bytes,
    mime: file.mimeType ?? '',
    name: file.name,
  );
}
