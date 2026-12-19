/// [PdfWriter]: assembles output objects, deep-copies pages/values from
/// readers (renumbering as it goes, streams copied raw), and emits a classic
/// cross-reference PDF.
library;

import 'dart:typed_data';

import 'errors.dart';
import 'objects.dart';
import 'reader.dart';

/// A page slot staged in the writer by [PdfWriter.copyPage].
class CopiedPage {
  final PdfRef ref;
  final PdfDict dict;
  CopiedPage(this.ref, this.dict);
}

final class PdfWriter {
  final List<PdfValue> _objects = []; // 1-based: _objects[n - 1] is object n
  final Map<(PdfReader, int), PdfRef> _copies = {};

  /// Add a direct value as a new object; returns its reference.
  PdfRef add(PdfValue v) {
    _objects.add(v);
    return PdfRef(_objects.length, 0);
  }

  /// Add a stream; `/Length` is stamped at write time from the byte count.
  PdfRef addStream(PdfDict dict, List<int> bytes) {
    _objects.add(PdfStreamValue(dict, bytes));
    return PdfRef(_objects.length, 0);
  }

  /// The stored value for a reference this writer created (mutable).
  PdfValue? own(PdfRef ref) => ref.objNum >= 1 && ref.objNum <= _objects.length
      ? _objects[ref.objNum - 1]
      : null;

  /// Deep-copy [objNum] from [src]: every reachable reference becomes a fresh
  /// object here (reusing copies of the same source object within this
  /// writer), stream bytes are copied raw (never decompressed/re-compressed).
  PdfRef copy(PdfReader src, int objNum) {
    final key = (src, objNum);
    final existing = _copies[key];
    if (existing != null) return existing;

    final value = src.object(objNum);
    if (value == null) {
      throw PdfStructureException(
          'Object $objNum is missing from the source document');
    }
    // reserve the slot first so cyclic structures terminate
    final placeholder = add(const PdfNullValue());
    _copies[key] = placeholder;
    _objects[placeholder.objNum - 1] = _deepCopy(value, src);
    return placeholder;
  }

  /// Copy a value that is already resolved (deep, refs via [copy]).
  PdfValue deepCopy(PdfValue v, PdfReader src) => _deepCopy(v, src);

  PdfValue _deepCopy(PdfValue v, PdfReader src) {
    switch (v) {
      case PdfNullValue _:
      case PdfBool _:
      case PdfNum _:
      case PdfString _:
      case PdfName _:
        return v;
      case final PdfArray a:
        return PdfArray(a.items.map((i) => _deepCopy(i, src)).toList());
      case final PdfDict d:
        return PdfDict(d.entries.map((k, e) => MapEntry(k, _deepCopy(e, src))));
      case final PdfStreamValue s:
        // raw bytes stay exactly as they are in the source file
        return PdfStreamValue(_deepCopy(s.dict, src) as PdfDict, s.bytes);
      case final PdfRef r:
        return copy(src, r.objNum);
    }
  }

  /// Copy page [pageIndex] of [src], materializing inherited attributes onto
  /// the page dict and dropping `/Parent`. [rotateDelta] (0/90/180/270) is
  /// added to the page's effective rotation.
  CopiedPage copyPage(PdfReader src, int pageIndex, {int rotateDelta = 0}) =>
      copyPageInfo(src.pages()[pageIndex], rotateDelta: rotateDelta);

  /// Copy an already-walked [PageInfo] (avoids re-walking the page tree per
  /// page in large merges).
  CopiedPage copyPageInfo(PageInfo info, {int rotateDelta = 0}) {
    final src = info.reader;
    final entries = <String, PdfValue>{};
    info.page.entries.forEach((k, v) {
      if (k != '/Parent') entries[k] = _deepCopy(v, src);
    });
    for (final k in const ['/MediaBox', '/CropBox', '/Resources', '/Rotate']) {
      if (!entries.containsKey(k)) {
        final inherited = info.attr(k);
        if (inherited != null) entries[k] = _deepCopy(inherited, src);
      }
    }
    if (rotateDelta != 0) {
      final original = info.attr('/Rotate') is PdfNum
          ? (info.attr('/Rotate') as PdfNum).asInt
          : 0;
      final total = ((original + rotateDelta) % 360 + 360) % 360;
      entries['/Rotate'] = PdfNum(total);
    }
    final dict = PdfDict(entries);
    final ref = add(dict);
    return CopiedPage(ref, dict);
  }

  /// Serialize everything: header, objects, classic xref, trailer, startxref.
  Uint8List build({required PdfRef root, Map<String, PdfValue>? trailerExtra}) {
    final out = BytesBuilder();
    // header + binary comment line (marks the file as binary to PDF ~1.4 tools)
    out.add(const [
      0x25,
      0x50,
      0x44,
      0x46,
      0x2D,
      0x31,
      0x2E,
      0x37,
      0x0A
    ]); // %PDF-1.7\n
    out.add(const [0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]); // %âãÏÓ\n

    final offsets = List<int?>.filled(_objects.length + 1, null);
    for (var n = 1; n <= _objects.length; n++) {
      offsets[n] = out.length;
      out.add('$n 0 obj\n'.codeUnits);
      _serialize(out, _objects[n - 1]);
      out.add(
          const [0x0A, 0x65, 0x6E, 0x64, 0x6F, 0x62, 0x6A, 0x0A]); // \nendobj\n
    }

    final xrefOffset = out.length;
    out.add('xref\n'.codeUnits);
    out.add('0 ${_objects.length + 1}\n'.codeUnits);
    out.add('0000000000 65535 f \n'.codeUnits);
    for (var n = 1; n <= _objects.length; n++) {
      final off = offsets[n]!;
      out.add('${off.toString().padLeft(10, '0')} 00000 n \n'.codeUnits);
    }

    final trailerEntries = <String, PdfValue>{
      '/Size': PdfNum(_objects.length + 1),
      '/Root': root,
      if (trailerExtra != null) ...trailerExtra,
    };
    out.add('trailer\n'.codeUnits);
    _serialize(out, PdfDict(trailerEntries));
    out.add('\nstartxref\n$xrefOffset\n%%EOF\n'.codeUnits);
    return out.takeBytes();
  }

  void _serialize(BytesBuilder out, PdfValue v) {
    switch (v) {
      case PdfNullValue _:
        out.add('null'.codeUnits);
      case final PdfBool b:
        out.add((b.value ? 'true' : 'false').codeUnits);
      case final PdfNum n:
        out.add(pdfNum(n.value).codeUnits);
      case final PdfString s:
        out.add(const [0x28]); // (
        for (final byte in s.bytes) {
          switch (byte) {
            case 0x28 || 0x29 || 0x5C:
              out.add([0x5C, byte]); // \( \) \\
            case 0x0D:
              out.add(const [0x5C, 0x72]); // \r
            default:
              out.add([byte]);
          }
        }
        out.add(const [0x29]); // )
      case final PdfName name:
        out.add('/'.codeUnits);
        // stored values may carry a leading '/' (dict-key convention) — emit
        // exactly one
        final value =
            name.value.startsWith('/') ? name.value.substring(1) : name.value;
        for (final code in value.codeUnits) {
          if (code < 33 || code > 126 || _isDelimiter(code)) {
            out.add('#${code.toRadixString(16).padLeft(2, '0').toUpperCase()}'
                .codeUnits);
          } else {
            out.add([code]);
          }
        }
      case final PdfArray a:
        out.add(const [0x5B]); // [
        for (var i = 0; i < a.items.length; i++) {
          if (i > 0) out.add(const [0x20]); // space
          _serialize(out, a.items[i]);
        }
        out.add(const [0x5D]); // ]
      case final PdfDict d:
        out.add(const [0x3C, 0x3C]); // <<
        d.entries.forEach((k, value) {
          _serialize(out, PdfName(k));
          out.add(const [0x20]); // space
          _serialize(out, value);
        });
        out.add(const [0x3E, 0x3E]); // >>
      case final PdfStreamValue s:
        // /Length must be a direct integer matching the emitted bytes
        final entries = Map<String, PdfValue>.from(s.dict.entries);
        entries['/Length'] = PdfNum(s.bytes.length);
        _serialize(out, PdfDict(entries));
        out.add('\nstream\n'.codeUnits);
        out.add(s.bytes);
        out.add('\nendstream'.codeUnits);
      case final PdfRef r:
        out.add('${r.objNum} ${r.gen} R'.codeUnits);
    }
  }
}

bool _isDelimiter(int c) =>
    c == 0x28 ||
    c == 0x29 ||
    c == 0x3C ||
    c == 0x3E ||
    c == 0x5B ||
    c == 0x5D ||
    c == 0x7B ||
    c == 0x7D ||
    c == 0x2F ||
    c == 0x25;

/// Format a number for content streams / serialization: ints stay ints,
/// doubles lose a trailing `.0` (PDF treats `100` and `100.0` identically).
String pdfNum(num v) {
  if (v is int) return v.toString();
  final d = v.toDouble();
  if (!d.isFinite) return '0';
  if (d == d.roundToDouble() && d.abs() < 1e15) {
    return d.toInt().toString();
  }
  var s = d.toString();
  if (s.contains('e') || s.contains('E')) {
    // expand scientific notation (tiny doubles) into plain decimals
    s = _trimZeros(d.toStringAsFixed(6));
  }
  return s;
}

String _trimZeros(String s) {
  if (!s.contains('.')) return s;
  var t = s;
  while (t.endsWith('0')) {
    t = t.substring(0, t.length - 1);
  }
  if (t.endsWith('.')) t = t.substring(0, t.length - 1);
  return t;
}
