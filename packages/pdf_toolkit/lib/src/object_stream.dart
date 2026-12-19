/// Object-stream (objstm) loading for PDF 1.5+ compressed object storage:
/// `/Type /ObjStm` streams hold `N` objects after a `/First`-byte header of
/// `num offset` pairs (offsets relative to the header's end).
library;

import 'dart:typed_data';

import 'errors.dart';
import 'inflate.dart';
import 'objects.dart';
import 'tokenizer.dart';
import 'xref.dart';

/// Loads and caches individual objects out of object streams. [loadObjstm]
/// resolves an object stream by number (the reader dispatches through its
/// own xref entries).
class ObjectStreamReader {
  final PdfStreamValue? Function(int objstmNum) loadObjstm;
  final Map<int, PdfStreamValue?> _streams = {};
  final Map<int, PdfValue?> _objects = {};

  ObjectStreamReader(this.loadObjstm);

  /// Fetch object [index] of object stream [objstmNum], or null when missing.
  PdfValue? load(CompressedEntry e) {
    final key = e.objstmNum * 1000000 + e.index;
    if (_objects.containsKey(key)) return _objects[key];
    final stm = _objstm(e.objstmNum);
    if (stm == null) return _objects[key] = null;
    return _objects[key] = _readObject(stm, e.index);
  }

  PdfStreamValue? _objstm(int objstmNum) {
    if (_streams.containsKey(objstmNum)) return _streams[objstmNum];
    return _streams[objstmNum] = loadObjstm(objstmNum);
  }

  PdfValue? _readObject(PdfStreamValue stm, int index) {
    final data = _inflateObjstm(stm);
    if (data == null) return null;
    final n = stm.dict.num('/N')?.asInt ?? 0;
    final first = stm.dict.num('/First')?.asInt ?? 0;
    if (index < 0 || index >= n || first < 0 || first > data.length) {
      return null;
    }

    // header: `num offset` pairs; offsets are relative to `first`
    final header = String.fromCharCodes(data.sublist(0, first));
    final pairs = RegExp(r'(\d+)\s+(\d+)').allMatches(header).toList();
    if (index >= pairs.length) return null;
    final offset = int.parse(pairs[index].group(2)!);
    final pos = first + offset;
    if (pos >= data.length) return null;
    return PdfTokenizer(data, pos: pos).readObject();
  }

  Uint8List? _inflateObjstm(PdfStreamValue stm) {
    final filter = stm.dict.name('/Filter')?.value;
    try {
      if (filter == null) return Uint8List.fromList(stm.bytes);
      if (filter == 'FlateDecode') return flateDecode(stm.bytes);
      return null;
    } on PdfStructureException {
      return null;
    }
  }
}
