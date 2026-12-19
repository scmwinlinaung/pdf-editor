/// [PdfReader]: opens a byte buffer, resolves objects through the xref chain,
/// and walks the page tree collecting inherited attributes.
library;

import 'dart:typed_data';

import 'errors.dart';
import 'object_stream.dart';
import 'objects.dart';
import 'tokenizer.dart';
import 'xref.dart';

/// One page of a document: its dict plus the attributes inherited from the
/// page-tree ancestors ([MediaBox] [CropBox] [Resources] [Rotate]).
class PageInfo {
  final PdfDict page;
  final PdfReader reader;
  final Map<String, PdfValue> inherited;
  PageInfo(this.page, this.reader, this.inherited);

  /// Page attribute with ancestor fallback.
  PdfValue? attr(String key) => page[key] ?? inherited[key];

  /// `/MediaBox` or `/CropBox` fallback as (x, y, w, h); defaults to Letter.
  ({double x, double y, double width, double height}) mediaBox() {
    final box = switch (attr('/MediaBox')) {
      final PdfArray a => reader.resolve(a),
      _ => null,
    };
    if (box is PdfArray && box.items.length >= 4) {
      final n = box.items.map((v) => v is PdfNum ? v.asDouble : 0.0).toList();
      return (x: n[0], y: n[1], width: n[2] - n[0], height: n[3] - n[1]);
    }
    return (x: 0, y: 0, width: 612, height: 792);
  }

  int rotation() =>
      attr('/Rotate') is PdfNum ? (attr('/Rotate') as PdfNum).asInt : 0;
}

/// Reads one PDF byte buffer.
class PdfReader {
  final Uint8List bytes;
  late final XrefChain _chain;
  final Map<int, PdfValue?> _objectCache = {};
  late final ObjectStreamReader _objstm;
  Map<int, int>? _scanOffsets;

  PdfReader(this.bytes) {
    _sniffHeader();
    _chain = parseXref(bytes, (objNum) {
      _scanOffsets ??= scanObjectOffsets(bytes);
      return _scanOffsets![objNum] ?? -1;
    });
    if (_chain.trailer!.has('/Encrypt')) {
      throw const PdfEncryptedException();
    }
    _objstm = ObjectStreamReader(_loadObjstm);
  }

  void _sniffHeader() {
    final limit = bytes.length < 1024 ? bytes.length : 1024;
    const sig = [0x25, 0x50, 0x44, 0x46, 0x2D]; // %PDF-
    for (var i = 0; i + 5 <= limit; i++) {
      var ok = true;
      for (var j = 0; j < 5; j++) {
        if (bytes[i + j] != sig[j]) {
          ok = false;
          break;
        }
      }
      if (ok) return;
    }
    throw const PdfStructureException('Not a PDF file (missing %PDF header)');
  }

  /// Trailer `/Root` reference.
  PdfRef? get rootRef => switch (_chain.trailer!['/Root']) {
        final PdfRef r => r,
        _ => null,
      };

  /// Dispatch by object number through the xref (with cache).
  PdfValue? object(int objNum) {
    if (objNum <= 0) return null;
    if (_objectCache.containsKey(objNum)) return _objectCache[objNum];
    final entry = _chain.entries[objNum];
    PdfValue? value;
    switch (entry) {
      case final OffsetEntry e:
        value = _parseAt(e.offset);
      case final CompressedEntry e:
        value = _objstm.load(e);
      default:
        value = null;
    }
    if (value == null && _scanOffsets == null) {
      // stale offset — fall back to the first-occurrence scan
      _scanOffsets ??= scanObjectOffsets(bytes);
      final off = _scanOffsets![objNum];
      value = off != null ? _parseAt(off) : null;
    }
    return _objectCache[objNum] = value;
  }

  PdfValue? _parseAt(int offset) {
    if (offset < 0 || offset >= bytes.length) return null;
    final tok = PdfTokenizer(bytes, pos: offset, resolveLength: (n) {
      final v = object(n);
      return v is PdfNum ? v.asInt : null;
    });
    tok.skipWhitespaceAndComments();
    tok.readObject(); // obj num
    tok.skipWhitespaceAndComments();
    tok.readObject(); // gen
    if (!tok.tryKeyword('obj')) return null;
    return tok.readObject();
  }

  /// Follow reference chains until a direct value (or null) — cycle-guarded.
  PdfValue? resolve(PdfValue? v) {
    var depth = 0;
    while (v is PdfRef && depth < 64) {
      v = object(v.objNum);
      depth++;
    }
    return v;
  }

  PdfStreamValue? _loadObjstm(int objstmNum) {
    final v = resolve(object(objstmNum));
    return v is PdfStreamValue ? v : null;
  }

  /// Walk `/Root → /Pages` collecting pages in tree order.
  List<PageInfo> pages() {
    final root = resolve(rootRef);
    if (root is! PdfDict) {
      throw const PdfStructureException('Missing document catalog');
    }
    final pagesRoot = resolve(root['/Pages']);
    if (pagesRoot is! PdfDict) {
      throw const PdfStructureException('Missing page tree');
    }
    final out = <PageInfo>[];
    _walk(pagesRoot, const {}, {pagesRoot.hashCode}, out);
    if (out.isEmpty) {
      throw const PdfStructureException('The document has no pages');
    }
    return out;
  }

  void _walk(PdfDict node, Map<String, PdfValue> inherited, Set<int> visited,
      List<PageInfo> out) {
    // gather inheritable attributes (nearest ancestor wins)
    final next = Map<String, PdfValue>.from(inherited);
    for (final k in const ['/MediaBox', '/CropBox', '/Resources', '/Rotate']) {
      final v = node[k];
      if (v != null && !next.containsKey(k)) next[k] = v;
    }
    final kids = resolve(node['/Kids']);
    if (kids is PdfArray) {
      for (final kid in kids.items) {
        final resolved = resolve(kid);
        if (resolved is! PdfDict) continue;
        final type = resolved.name('/Type')?.value;
        if (type == 'Pages') {
          final key = resolved.hashCode;
          if (!visited.contains(key)) {
            visited.add(key);
            _walk(resolved, next, visited, out);
          }
        } else if (type == 'Page') {
          out.add(PageInfo(resolved, this, next));
        } else if (type == null && resolved.has('/Contents')) {
          // kid without /Type but with /Contents — treat as a page
          out.add(PageInfo(resolved, this, next));
        }
      }
    }
  }
}
