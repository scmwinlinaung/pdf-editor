/// JPEG parsing + DCTDecode XObject emission. Pixels are never decoded —
/// bytes go straight into the PDF (same as the website's embedJpg path).
library;

import 'dart:typed_data';

import 'errors.dart';
import 'objects.dart';
import 'writer.dart';

class JpegInfo {
  final int width;
  final int height;
  final int channels;
  const JpegInfo(this.width, this.height, this.channels);

  /// Device color space name for the component count.
  String get colorSpace => switch (channels) {
        1 => 'DeviceGray',
        3 => 'DeviceRGB',
        4 => 'DeviceCMYK',
        _ => throw PdfStructureException(
            'Unsupported JPEG channel count: $channels'),
      };
}

/// Walk JPEG markers to the SOF segment for dimensions (SOF0/1/2 baseline,
/// extended, progressive). Throws [PdfStructureException] on invalid data.
JpegInfo parseJpeg(Uint8List bytes) {
  if (bytes.length < 4 || bytes[0] != 0xFF || bytes[1] != 0xD8) {
    throw const PdfStructureException('Not a valid JPEG image');
  }
  var i = 2;
  while (i + 4 <= bytes.length) {
    if (bytes[i] != 0xFF) {
      // skip non-marker padding
      i++;
      continue;
    }
    var marker = bytes[i + 1];
    if (marker == 0xFF) {
      // fill bytes before the marker
      i++;
      continue;
    }
    if (marker == 0xD8 ||
        marker == 0x01 ||
        (marker >= 0xD0 && marker <= 0xD7)) {
      // no length payload
      i += 2;
      continue;
    }
    final length = (bytes[i + 2] << 8) | bytes[i + 3];
    if (length < 2) break;
    const sof = {
      0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, //
      0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF,
    };
    if (sof.contains(marker)) {
      // segment layout after the 2-byte length: precision(1) height(2)
      // width(2) components(1)
      if (i + 9 >= bytes.length) break;
      final height = (bytes[i + 5] << 8) | bytes[i + 6];
      final width = (bytes[i + 7] << 8) | bytes[i + 8];
      final channels = bytes[i + 9];
      if (width <= 0 || height <= 0) {
        throw const PdfStructureException('Invalid JPEG dimensions');
      }
      return JpegInfo(width, height, channels);
    }
    i += 2 + length;
  }
  throw const PdfStructureException('Not a valid JPEG image');
}

/// Build the `/Subtype /Image` XObject (DCTDecode) for JPEG [bytes].
/// Returns the reference; pixels are passed through untouched.
PdfRef embedJpeg(PdfWriter writer, Uint8List bytes) {
  final info = parseJpeg(bytes);
  final dict = PdfDict({
    '/Type': const PdfName('XObject'),
    '/Subtype': const PdfName('Image'),
    '/Width': PdfNum(info.width),
    '/Height': PdfNum(info.height),
    '/ColorSpace': PdfName(info.colorSpace),
    '/BitsPerComponent': const PdfNum(8),
    '/Filter': const PdfName('DCTDecode'),
  });
  return writer.addStream(dict, bytes);
}
