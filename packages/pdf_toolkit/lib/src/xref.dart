/// Cross-reference parsing: classic tables, xref streams (PDF 1.5+, with PNG
/// predictors), hybrid `/XRefStm` files, `/Prev` chains, and a brute-force
/// object-scan recovery fallback for broken files.
library;

import 'dart:typed_data';

import 'errors.dart';
import 'inflate.dart';
import 'objects.dart';
import 'tokenizer.dart';

/// One row of the cross-reference table.
sealed class XrefEntry {
  const XrefEntry();
}

/// Object lives at a byte offset (`type 1`).
class OffsetEntry extends XrefEntry {
  final int offset;
  const OffsetEntry(this.offset);
}

/// Object lives inside an object stream (`type 2`).
class CompressedEntry extends XrefEntry {
  final int objstmNum;
  final int index;
  const CompressedEntry(this.objstmNum, this.index);
}

/// The merged result of following the whole `/Prev` chain.
class XrefChain {
  /// Newest entry wins — older links only fill keys absent here.
  final Map<int, XrefEntry> entries = {};

  /// The newest trailer dictionary (holds `/Root`, maybe `/Encrypt`).
  PdfDict? trailer;
}

/// Callback returning the first-occurrence byte offset of `objNum 0 obj`,
/// used to resolve indirect `/Length` values while parsing (rare, but real).
typedef ScanResolver = int Function(int objNum);

/// Parse the xref chain of [b]. Throws [PdfStructureException] when even the
/// recovery scan can't find a usable structure.
XrefChain parseXref(Uint8List b, ScanResolver scanResolver) {
  final chain = XrefChain();
  final start = _findLast(b, 'startxref');
  var offset = -1;
  if (start != -1) {
    final tok = PdfTokenizer(b, pos: start)..skipWhitespaceAndComments();
    if (tok.tryKeyword('startxref')) {
      final v = tok.readObject();
      if (v is PdfNum && v.isInt) offset = v.asInt;
    }
  }
  if (offset <= 0 || offset >= b.length) return _recover(b, chain);

  final visited = <int>{};
  while (offset > 0 && offset < b.length && !visited.contains(offset)) {
    visited.add(offset);
    final link = _parseLink(b, offset, scanResolver);
    if (link == null) break;
    // walking newest → oldest, so putIfAbsent keeps the newest entry
    link.entries.forEach((n, e) => chain.entries.putIfAbsent(n, () => e));
    chain.trailer ??= link.trailer;

    // hybrid files: /XRefStm holds newer entries than the classic table
    final xrefStm = link.trailer.num('/XRefStm');
    if (xrefStm != null &&
        xrefStm.asInt > 0 &&
        !visited.contains(xrefStm.asInt)) {
      visited.add(xrefStm.asInt);
      final stmLink = _parseLink(b, xrefStm.asInt, scanResolver);
      if (stmLink != null) {
        stmLink.entries
            .forEach((n, e) => chain.entries.putIfAbsent(n, () => e));
      }
    }

    final prev = link.trailer.num('/Prev');
    if (prev == null || prev.asInt <= 0) break;
    offset = prev.asInt;
  }
  if (chain.trailer == null) return _recover(b, chain);
  return chain;
}

/// Parse one link (classic table or xref stream) at [offset].
({Map<int, XrefEntry> entries, PdfDict trailer})? _parseLink(
    Uint8List b, int offset, ScanResolver scanResolver) {
  final tok =
      PdfTokenizer(b, pos: offset, resolveLength: (n) => scanResolver(n));
  tok.skipWhitespaceAndComments();
  if (tok.tryKeyword('xref')) return _parseClassicTable(tok);
  // xref stream: `N G obj << … >> stream`
  tok.skipWhitespaceAndComments();
  final objTok = tok.readObject();
  if (objTok is! PdfNum || !objTok.isInt) return null;
  tok.skipWhitespaceAndComments();
  final genTok = tok.readObject();
  if (genTok is! PdfNum || !genTok.isInt) return null;
  if (!tok.tryKeyword('obj')) return null;
  final value = tok.readObject();
  if (value is! PdfStreamValue) return null;
  return _parseXrefStream(value);
}

({Map<int, XrefEntry> entries, PdfDict trailer})? _parseClassicTable(
    PdfTokenizer tok) {
  final entries = <int, XrefEntry>{};
  while (true) {
    tok.skipWhitespaceAndComments();
    if (tok.atEnd) return null;
    if (tok.tryKeyword('trailer')) break;
    final startTok = tok.readObject();
    if (startTok is! PdfNum || !startTok.isInt) return null;
    tok.skipWhitespaceAndComments();
    final countTok = tok.readObject();
    if (countTok is! PdfNum || !countTok.isInt) return null;
    var objNum = startTok.asInt;
    for (var i = 0; i < countTok.asInt; i++) {
      final row = _parseRow(tok);
      if (row == null) return null;
      if (row.$1) entries[objNum] = row.$2;
      objNum++;
    }
  }
  final trailerTok = tok.readObject();
  if (trailerTok is! PdfDict) return null;
  return (entries: entries, trailer: trailerTok);
}

/// Returns `(present, entry)`; present=false for free rows.
(bool, XrefEntry)? _parseRow(PdfTokenizer tok) {
  final b = tok.b;
  var p = tok.pos;
  // spec form is `nnnnnnnnnn ggggg n` + 2-char EOL (20 bytes), but real
  // files vary — parse char-wise, tolerant of spacing
  int readDigits(int maxLen) {
    var v = 0;
    var len = 0;
    while (len < maxLen && p < b.length && b[p] >= 0x30 && b[p] <= 0x39) {
      v = v * 10 + (b[p] - 0x30);
      p++;
      len++;
    }
    return v;
  }

  void skipWs() {
    while (p < b.length && isWhitespace(b[p])) {
      p++;
    }
  }

  skipWs(); // between the subsection header and the first row
  final offset = readDigits(10);
  skipWs();
  final gen = readDigits(5);
  skipWs();
  if (p >= b.length) return null;
  final type = String.fromCharCode(b[p]);
  p++;
  // consume the EOL after the type char
  while (p < b.length &&
      (b[p] == 0x0A || b[p] == 0x0D || b[p] == 0x20 || b[p] == 0x09)) {
    p++;
  }
  tok.pos = p;
  switch (type) {
    case 'n':
      return (true, OffsetEntry(offset));
    case 'f':
      return (false, const OffsetEntry(0)); // free row
    case 'c':
      // legacy 'c' form: (objstm number, index)
      return (true, CompressedEntry(offset, gen));
    default:
      return (false, const OffsetEntry(0)); // tolerate broken rows
  }
}

({Map<int, XrefEntry> entries, PdfDict trailer})? _parseXrefStream(
    PdfStreamValue stm) {
  final data = _decodeStream(stm);
  if (data == null) return null;
  final dict = stm.dict;
  final wArr = dict.array('/W');
  if (wArr == null || wArr.items.isEmpty) return null;
  final w = wArr.items.map((v) => v is PdfNum ? v.asInt : 0).toList();
  final totalWidth = w.fold(0, (a, b) => a + b);
  if (totalWidth <= 0) return null;

  final pairs = <int>[];
  final indexArr = dict.array('/Index');
  if (indexArr != null) {
    for (final v in indexArr.items) {
      if (v is PdfNum && v.isInt) pairs.add(v.asInt);
    }
  } else {
    final size = dict.num('/Size')?.asInt ?? 0;
    pairs
      ..add(0)
      ..add(size);
  }

  // PNG predictors (10–15) are common in Acrobat-produced xref streams.
  final decoded = _applyPredictors(data, w, dict);

  final entries = <int, XrefEntry>{};
  var rowBase = 0;
  for (var pi = 0; pi + 1 < pairs.length; pi += 2) {
    final startNum = pairs[pi];
    final n = pairs[pi + 1];
    for (var i = 0; i < n; i++) {
      final off = (rowBase + i) * totalWidth;
      if (off + totalWidth > decoded.length) break;
      final type = w[0] > 0 ? _readCols(decoded, off, w[0]) : 1;
      final f2 = w.length > 1 ? _readCols(decoded, off + w[0], w[1]) : 0;
      final f3 = w.length > 2 ? _readCols(decoded, off + w[0] + w[1], w[2]) : 0;
      switch (type) {
        case 1:
          entries[startNum + i] = OffsetEntry(f2);
        case 2:
          entries[startNum + i] = CompressedEntry(f2, f3);
      }
    }
    rowBase += n;
  }
  return (entries: entries, trailer: dict);
}

Uint8List? _decodeStream(PdfStreamValue stm) {
  final filter = stm.dict.name('/Filter')?.value;
  if (filter == null) return Uint8List.fromList(stm.bytes);
  if (filter == 'FlateDecode') return flateDecode(stm.bytes);
  return null;
}

/// Apply `/DecodeParms` predictors to the raw inflated bytes.
Uint8List _applyPredictors(Uint8List data, List<int> w, PdfDict streamDict) {
  final parms = streamDict['/DecodeParms'];
  final pDict = switch (parms) {
    final PdfDict d => d,
    final PdfArray a => a.items.whereType<PdfDict>().firstOrNull,
    _ => null,
  };
  if (pDict == null) return data;
  final predictor = pDict.num('/Predictor')?.asInt ?? 1;
  final rowLen = w.fold(0, (a, b) => a + b);
  if (predictor <= 1 || rowLen <= 0) return data;

  if (predictor == 2) {
    // TIFF predictor: horizontal byte differencing
    final rows = data.length ~/ rowLen;
    final out = Uint8List.fromList(data);
    for (var r = 1; r < rows; r++) {
      for (var c = 0; c < rowLen; c++) {
        final i = r * rowLen + c;
        out[i] = (out[i] + out[i - rowLen]) & 0xFF;
      }
    }
    return out;
  }
  // PNG predictors: one filter byte per row
  final stride = rowLen + 1;
  final rowCount = data.length ~/ stride;
  final out = Uint8List(rowCount * rowLen);
  for (var r = 0; r < rowCount; r++) {
    final filterType = data[r * stride];
    final src = r * stride + 1;
    final dst = r * rowLen;
    for (var c = 0; c < rowLen; c++) {
      final x = data[src + c];
      final left = c >= w[0] ? out[dst + c - w[0]] : 0;
      final up = r > 0 ? out[dst - rowLen + c] : 0;
      final upLeft = r > 0 && c >= w[0] ? out[dst - rowLen + c - w[0]] : 0;
      int v;
      switch (filterType) {
        case 0: // None
          v = x;
        case 1: // Sub
          v = x + left;
        case 2: // Up
          v = x + up;
        case 3: // Average
          v = x + ((left + up) ~/ 2);
        case 4: // Paeth
          final p = left + up - upLeft;
          final pa = (p - left).abs();
          final pb = (p - up).abs();
          final pc = (p - upLeft).abs();
          final pred = pa <= pb && pa <= pc ? left : (pb <= pc ? up : upLeft);
          v = x + pred;
        default:
          v = x;
      }
      out[dst + c] = v & 0xFF;
    }
  }
  return out;
}

int _readCols(Uint8List data, int offset, int width) {
  var v = 0;
  for (var i = 0; i < width; i++) {
    v = (v << 8) | data[offset + i];
  }
  return v;
}

/// Recovery: brute-force scan every `N G obj` marker. Only fills entries the
/// chain missed (first occurrence wins) — it must never override what the
/// chain found, because incremental updates leave stale object copies behind.
XrefChain _recover(Uint8List b, XrefChain chain) {
  final offsets = scanObjectOffsets(b);
  offsets.forEach((objNum, off) {
    chain.entries.putIfAbsent(objNum, () => OffsetEntry(off));
  });
  chain.trailer ??= _findTrailerByCatalog(b, offsets);
  if (chain.trailer == null) {
    throw const PdfStructureException('Could not parse the PDF structure');
  }
  return chain;
}

/// First-occurrence offsets of every `N G obj` marker (recovery + indirect
/// /Length resolution).
Map<int, int> scanObjectOffsets(Uint8List b) {
  final text = String.fromCharCodes(b);
  final out = <int, int>{};
  for (final m in _objMarkerRe.allMatches(text)) {
    out.putIfAbsent(int.parse(m.group(1)!), () => m.start);
  }
  return out;
}

final RegExp _objMarkerRe = RegExp(r'(\d+)\s+(\d+)\s+obj');

/// Synthesize a trailer by locating the `/Type /Catalog` object.
PdfDict _findTrailerByCatalog(Uint8List b, Map<int, int> offsets) {
  final text = String.fromCharCodes(b);
  final m = RegExp(r'/Type\s*/Catalog').firstMatch(text);
  if (m == null) return const PdfDict();
  int? bestNum;
  var bestOff = -1;
  offsets.forEach((objNum, off) {
    if (off <= m.start && off > bestOff) {
      bestOff = off;
      bestNum = objNum;
    }
  });
  if (bestNum == null) return const PdfDict();
  return PdfDict({'/Root': PdfRef(bestNum!, 0)});
}

/// Byte offset of the last occurrence of [kw] in [b], or -1.
int _findLast(Uint8List b, String kw) {
  final codes = kw.codeUnits;
  outer:
  for (var i = b.length - codes.length; i >= 0; i--) {
    for (var j = 0; j < codes.length; j++) {
      if (b[i + j] != codes[j]) continue outer;
    }
    return i;
  }
  return -1;
}
