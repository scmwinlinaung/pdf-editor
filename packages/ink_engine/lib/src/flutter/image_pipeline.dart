// Turn picked image bytes into the blob we actually store: validated,
// downsampled past a sane maximum, re-encoded. Phone photos arrive
// 12 MP+/4 MB+ — storing them raw bloats the store, backups, and PDF
// export for no visible gain. Sources already within the limit keep
// their original bytes verbatim (no double-encode quality loss).

import 'dart:async';
import 'dart:isolate';
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:image/image.dart' as im;

/// Longest stored edge, in px — 2048 keeps A4 prints crisp.
const int imageMaxDimPx = 2048;

/// Reject absurd picks before decoding them.
const int imageMaxInputBytes = 25 * 1024 * 1024;

/// A validated, possibly downsampled image ready to store as an asset.
class PreparedImage {
  /// encoded bytes (verbatim when already within [imageMaxDimPx])
  final Uint8List bytes;

  /// stored MIME type ('image/png' | 'image/jpeg')
  final String mime;

  /// decoded bitmap width
  final int width;

  /// decoded bitmap height
  final int height;

  /// width/height of the decoded bitmap — stored on the item for
  /// aspect-locked resize
  final double aspect;

  const PreparedImage({
    required this.bytes,
    required this.mime,
    required this.width,
    required this.height,
    required this.aspect,
  });
}

/// Validation/downsampling failure with a short reason suitable for
/// surfacing directly to the user.
class ImagePrepException implements Exception {
  ImagePrepException(this.message);

  final String message;

  @override
  String toString() => message;
}

/// Validate + downsample picked image bytes. Throws [ImagePrepException]
/// with a short user-facing reason. Pass an empty [mime] when the source
/// type is unknown — the bytes are sniffed.
Future<PreparedImage> prepareImageBytes(
  Uint8List input, {
  String mime = '',
  int maxDimPx = imageMaxDimPx,
  int maxInputBytes = imageMaxInputBytes,
}) async {
  if (input.lengthInBytes > maxInputBytes) {
    throw ImagePrepException('Image is too large (max 25 MB).');
  }
  if (mime.isNotEmpty && !mime.startsWith('image/')) {
    throw ImagePrepException('Please choose an image file.');
  }
  final ui.ImmutableBuffer headerBuffer;
  try {
    headerBuffer = await ui.ImmutableBuffer.fromUint8List(input);
  } catch (_) {
    throw ImagePrepException(
        'That image could not be read — try a JPG or PNG.');
  }
  final ui.ImageDescriptor descriptor;
  try {
    descriptor = await ui.ImageDescriptor.encoded(headerBuffer);
  } catch (_) {
    throw ImagePrepException(
        'That image could not be read — try a JPG or PNG.');
  } finally {
    headerBuffer.dispose();
  }
  final srcW = descriptor.width;
  final srcH = descriptor.height;
  final effectiveMime = mime.isEmpty ? _sniffMime(input) : mime;
  if (srcW <= maxDimPx && srcH <= maxDimPx) {
    return PreparedImage(
      bytes: input,
      mime: effectiveMime.isEmpty ? 'image/png' : effectiveMime,
      width: srcW,
      height: srcH,
      aspect: srcH > 0 ? srcW / srcH : 1,
    );
  }

  // oversized — decode downscaled, then re-encode (PNG keeps alpha
  // screenshots, everything else lands as JPEG 0.9)
  final scale = maxDimPx / (srcW > srcH ? srcW : srcH);
  final w = srcW * scale < 1 ? 1 : (srcW * scale).round();
  final h = srcH * scale < 1 ? 1 : (srcH * scale).round();
  final keepPng = effectiveMime == 'image/png' || effectiveMime == 'image/webp';
  final ui.Codec codec;
  try {
    codec = await ui.instantiateImageCodec(
      input,
      targetWidth: w,
      targetHeight: h,
    );
  } catch (_) {
    throw ImagePrepException(
        'That image could not be read — try a JPG or PNG.');
  }
  final frame = await codec.getNextFrame();
  final img = frame.image;
  Uint8List out;
  try {
    final data = await img.toByteData(format: ui.ImageByteFormat.rawRgba);
    if (data == null) {
      throw ImagePrepException(
          'That image could not be read — try a JPG or PNG.');
    }
    final rgba = data.buffer.asUint8List();
    // no isolates on the web — encode inline there
    out = kIsWeb
        ? _encodeScaled(rgba, w, h, keepPng)
        : await Isolate.run(() => _encodeScaled(rgba, w, h, keepPng));
  } on ImagePrepException {
    rethrow;
  } catch (_) {
    throw ImagePrepException(
        'That image could not be read — try a JPG or PNG.');
  } finally {
    img.dispose();
    codec.dispose();
  }
  return PreparedImage(
    bytes: out,
    mime: keepPng ? 'image/png' : 'image/jpeg',
    width: w,
    height: h,
    aspect: h > 0 ? w / h : 1,
  );
}

/// rgba bytes → encoded PNG/JPEG via the pure-Dart codec (runs in a
/// background isolate on io).
Uint8List _encodeScaled(Uint8List rgba, int w, int h, bool keepPng) {
  final image = im.Image.fromBytes(
    width: w,
    height: h,
    bytes: rgba.buffer,
    order: im.ChannelOrder.rgba,
  );
  return keepPng
      ? Uint8List.fromList(im.encodePng(image))
      : Uint8List.fromList(im.encodeJpg(image, quality: 90));
}

/// magic-byte sniff for sources with no reported MIME type
String _sniffMime(Uint8List b) {
  if (b.length < 12) return '';
  if (b[0] == 0x89 && b[1] == 0x50 && b[2] == 0x4E && b[3] == 0x47) {
    return 'image/png';
  }
  if (b[0] == 0xFF && b[1] == 0xD8 && b[2] == 0xFF) return 'image/jpeg';
  if (b[0] == 0x52 &&
      b[1] == 0x49 &&
      b[2] == 0x46 &&
      b[3] == 0x46 &&
      b[8] == 0x57 &&
      b[9] == 0x45 &&
      b[10] == 0x42 &&
      b[11] == 0x50) {
    return 'image/webp';
  }
  if (b[0] == 0x47 && b[1] == 0x49 && b[2] == 0x46) return 'image/gif';
  return '';
}
