/// Byte-level PDF tokenizer/parser. Parses one object at a time from a
/// [PdfBytes] cursor — never materializes a token list, so huge documents
/// parse lazily at whatever offset the xref points to.
library;

import 'dart:typed_data';

import 'errors.dart';
import 'objects.dart';

/// Callback that resolves `/Length` values which are indirect references.
/// Returns the direct integer for the object, or null when unresolvable.
typedef LengthResolver = int? Function(int objNum);

/// Whitespace per spec §7.2 (NUL, TAB, LF, FF, CR, SPACE).
bool isWhitespace(int c) =>
    c == 0x00 || c == 0x09 || c == 0x0A || c == 0x0C || c == 0x0D || c == 0x20;

/// Delimiters per spec §7.2.
bool isDelimiter(int c) =>
    c == 0x28 || // (
    c == 0x29 || // )
    c == 0x3C || // <
    c == 0x3E || // >
    c == 0x5B || // [
    c == 0x5D || // ]
    c == 0x7B || // {
    c == 0x7D || // }
    c == 0x2F || // /
    c == 0x25; // %

bool isRegular(int c) => !isWhitespace(c) && !isDelimiter(c);

/// Tokenizer over a byte buffer.
class PdfTokenizer {
  final Uint8List b;
  int pos;
  final LengthResolver? resolveLength;

  PdfTokenizer(this.b, {this.pos = 0, this.resolveLength});

  bool get atEnd => pos >= b.length;

  int _peek([int ahead = 0]) => pos + ahead < b.length ? b[pos + ahead] : -1;

  void skipWhitespaceAndComments() {
    while (pos < b.length) {
      final c = b[pos];
      if (isWhitespace(c)) {
        pos++;
      } else if (c == 0x25) {
        // % comment → skip to EOL
        while (pos < b.length && b[pos] != 0x0A && b[pos] != 0x0D) {
          pos++;
        }
      } else {
        return;
      }
    }
  }

  bool _matchKeyword(String kw) {
    skipWhitespaceAndComments();
    if (pos + kw.length > b.length) return false;
    for (var i = 0; i < kw.length; i++) {
      if (b[pos + i] != kw.codeUnitAt(i)) return false;
    }
    final after = _peek(kw.length);
    if (after != -1 && isRegular(after)) return false;
    pos += kw.length;
    return true;
  }

  bool tryKeyword(String kw) {
    final save = pos;
    if (_matchKeyword(kw)) return true;
    pos = save;
    return false;
  }

  /// Parse the object starting at [pos]. Returns null at EOF.
  PdfValue? readObject() {
    skipWhitespaceAndComments();
    if (pos >= b.length) return null;
    final c = b[pos];
    switch (c) {
      case 0x2F: // /
        return _readName();
      case 0x28: // (
        return _readLiteralString();
      case 0x3C: // <
        if (_peek(1) == 0x3C) return _readDict();
        return _readHexString();
      case 0x5B: // [
        return _readArray();
      case 0x74: // t → true / trailer
        if (tryKeyword('true')) return const PdfBool(true);
        throw const _UnexpectedToken('true');
      case 0x66: // f → false
        if (tryKeyword('false')) return const PdfBool(false);
        throw const _UnexpectedToken('false');
      case 0x6E: // n → null
        if (tryKeyword('null')) return const PdfNullValue();
        throw const _UnexpectedToken('null');
      default:
        return _readNumberOrRef();
    }
  }

  PdfValue _readName() {
    pos++; // consume '/'
    final out = BytesBuilder();
    while (pos < b.length && isRegular(b[pos])) {
      final c = b[pos];
      if (c == 0x23 && pos + 2 < b.length) {
        final hi = _hexVal(b[pos + 1]);
        final lo = _hexVal(b[pos + 2]);
        if (hi != -1 && lo != -1) {
          out.addByte(hi * 16 + lo);
          pos += 3;
          continue;
        }
      }
      out.addByte(c);
      pos++;
    }
    return PdfName(String.fromCharCodes(out.takeBytes()));
  }

  int _hexVal(int c) {
    if (c >= 0x30 && c <= 0x39) return c - 0x30;
    if (c >= 0x41 && c <= 0x46) return c - 0x41 + 10;
    if (c >= 0x61 && c <= 0x66) return c - 0x61 + 10;
    return -1;
  }

  PdfValue _readLiteralString() {
    pos++; // consume '('
    final out = BytesBuilder();
    var depth = 1;
    while (pos < b.length) {
      final c = b[pos];
      if (c == 0x5C) {
        // backslash escape
        pos++;
        if (pos >= b.length) break;
        final e = b[pos];
        switch (e) {
          case 0x6E:
            out.addByte(0x0A);
            pos++;
            continue; // n
          case 0x72:
            out.addByte(0x0D);
            pos++;
            continue; // r
          case 0x74:
            out.addByte(0x09);
            pos++;
            continue; // t
          case 0x62:
            out.addByte(0x08);
            pos++;
            continue; // b
          case 0x66:
            out.addByte(0x0C);
            pos++;
            continue; // f
          case 0x28:
            out.addByte(0x28);
            pos++;
            continue; // (
          case 0x29:
            out.addByte(0x29);
            pos++;
            continue; // )
          case 0x5C:
            out.addByte(0x5C);
            pos++;
            continue; // \
        }
        // octal escape: up to 3 digits
        if (e >= 0x30 && e <= 0x37) {
          var v = 0;
          var digits = 0;
          while (digits < 3 &&
              pos < b.length &&
              b[pos] >= 0x30 &&
              b[pos] <= 0x37) {
            v = v * 8 + (b[pos] - 0x30);
            pos++;
            digits++;
          }
          out.addByte(v & 0xFF);
          continue;
        }
        // \<EOL> line continuation → emit nothing
        if (e == 0x0D) {
          pos++;
          if (pos < b.length && b[pos] == 0x0A) pos++;
          continue;
        }
        if (e == 0x0A) {
          pos++;
          continue;
        }
        // unknown escape → the char itself
        out.addByte(e);
        pos++;
        continue;
      }
      if (c == 0x28) {
        depth++;
        out.addByte(c);
        pos++;
        continue;
      }
      if (c == 0x29) {
        depth--;
        pos++;
        if (depth == 0) return PdfString(out.takeBytes());
        out.addByte(c);
        continue;
      }
      out.addByte(c);
      pos++;
    }
    // Unterminated string — accept what we parsed (lenient like most readers).
    return PdfString(out.takeBytes());
  }

  PdfValue _readHexString() {
    pos += 1; // consume '<' (not '<<' — caller checked)
    final digits = <int>[];
    while (pos < b.length) {
      final c = b[pos];
      if (c == 0x3E) {
        pos++;
        break;
      }
      final v = _hexVal(c);
      if (v != -1) digits.add(v);
      pos++;
    }
    if (digits.length.isOdd) digits.add(0);
    final out = Uint8List(digits.length ~/ 2);
    for (var i = 0; i + 1 < digits.length; i += 2) {
      out[i ~/ 2] = digits[i] * 16 + digits[i + 1];
    }
    return PdfString(out, isHex: true);
  }

  PdfValue _readArray() {
    pos++; // '['
    final items = <PdfValue>[];
    // Reference lookahead: `int int R` inside an array/dict value position.
    final pendingNums = <int>[];
    void flushPending() {
      for (final n in pendingNums) {
        items.add(PdfNum(n));
      }
      pendingNums.clear();
    }

    while (true) {
      skipWhitespaceAndComments();
      if (pos >= b.length) break;
      final c = b[pos];
      if (c == 0x5D) {
        pos++;
        break;
      }
      if (c == 0x52 && pendingNums.length >= 2) {
        // 'R' right after two numbers → reference
        pos++;
        final gen = pendingNums.removeLast();
        final num = pendingNums.removeLast();
        flushPending();
        items.add(PdfRef(num, gen));
        continue;
      }
      final v = readObject();
      if (v == null) break;
      if (v is PdfNum && v.isInt) {
        pendingNums.add(v.asInt);
        // cap lookahead — a long run of ints is just numbers
        if (pendingNums.length > 2) {
          items.add(PdfNum(pendingNums.removeAt(0)));
        }
        continue;
      }
      flushPending();
      items.add(v);
    }
    flushPending();
    return PdfArray(items);
  }

  PdfValue _readDict() {
    pos += 2; // '<<'
    final entries = <String, PdfValue>{};
    while (true) {
      skipWhitespaceAndComments();
      if (pos >= b.length) break;
      if (b[pos] == 0x3E && _peek(1) == 0x3E) {
        pos += 2;
        break;
      }
      if (b[pos] != 0x2F) {
        // Not a key — malformed dict; skip one token to make progress.
        readObject();
        continue;
      }
      final key =
          '/${(_readName() as PdfName).value}'; // dict keys keep the '/'
      skipWhitespaceAndComments();
      // `int int R` value
      final save = pos;
      final maybeRef = _tryReadRef();
      if (maybeRef != null) {
        entries[key] = maybeRef;
        continue;
      }
      pos = save;
      final v = readObject();
      if (v == null) break;
      entries[key] = v;
    }
    final dict = PdfDict(entries);

    // Stream? A dict directly followed by 'stream' keyword.
    final save = pos;
    if (tryKeyword('stream')) {
      final stream = _readStreamBody(dict);
      if (stream != null) return stream;
      pos = save;
    }
    return dict;
  }

  /// After the 'stream' keyword: optional EOL, then [Length] bytes.
  PdfStreamValue? _readStreamBody(PdfDict dict) {
    // EOL after 'stream': CRLF per spec, bare LF tolerated. CR alone is NOT
    // valid (a lone CR could be binary data), but we accept it as a fallback.
    if (_peek() == 0x0D && _peek(1) == 0x0A) {
      pos += 2;
    } else if (_peek() == 0x0A) {
      pos++;
    } else if (_peek() == 0x0D) {
      pos++;
    }
    var length = -1;
    final lenVal = dict['/Length'];
    if (lenVal is PdfNum) {
      length = lenVal.asInt;
    } else if (lenVal is PdfRef && resolveLength != null) {
      final resolved = resolveLength!(lenVal.objNum);
      if (resolved != null) length = resolved;
    }
    final start = pos;
    if (length >= 0 && start + length <= b.length) {
      final candidate = pos + length;
      // Sanity: 'endstream' should follow (allowing an EOL).
      var p = candidate;
      while (p < b.length && (b[p] == 0x0A || b[p] == 0x0D)) {
        p++;
      }
      if (_matches(p, 'endstream')) {
        pos = candidate;
      } else {
        length = -1; // wrong /Length — fall back to scanning
      }
    } else {
      length = -1;
    }
    if (length < 0) {
      // Scan forward for 'endstream'.
      final idx = _find('endstream', start);
      if (idx == -1) return null;
      // Trim one preceding EOL if present.
      var end = idx;
      if (end > start && b[end - 1] == 0x0A) end--;
      if (end > start && b[end - 1] == 0x0D) end--;
      length = end - start;
      pos = idx;
    }
    final bytes = Uint8List.sublistView(b, start, start + length);
    // consume 'endstream'
    skipWhitespaceAndComments();
    if (_matches(pos, 'endstream')) pos += 'endstream'.length;
    return PdfStreamValue(dict, bytes);
  }

  bool _matches(int at, String kw) {
    if (at + kw.length > b.length) return false;
    for (var i = 0; i < kw.length; i++) {
      if (b[at + i] != kw.codeUnitAt(i)) return false;
    }
    return true;
  }

  int _find(String kw, int from) {
    // naive search is fine: called only on the rare wrong-/Length path
    final first = kw.codeUnitAt(0);
    for (var i = from; i + kw.length <= b.length; i++) {
      if (b[i] != first) continue;
      if (_matches(i, kw)) return i;
    }
    return -1;
  }

  /// Try to read `int int R` at [pos]; returns null (position untouched) if
  /// the pattern doesn't match.
  PdfRef? _tryReadRef() {
    skipWhitespaceAndComments();
    final numStart = pos;
    final num = _readIntFast();
    if (num == null) return null;
    skipWhitespaceAndComments();
    final gen = _readIntFast();
    if (gen == null) return null;
    skipWhitespaceAndComments();
    if (pos < b.length && b[pos] == 0x52) {
      final after = _peek(1);
      if (after == -1 || !isRegular(after)) {
        pos++;
        return PdfRef(num, gen);
      }
    }
    pos = numStart;
    return null;
  }

  PdfValue _readNumberOrRef() {
    final first = b[pos];
    if (first != 0x2B &&
        first != 0x2D &&
        first != 0x2E &&
        (first < 0x30 || first > 0x39)) {
      throw _UnexpectedToken('number', pos);
    }
    final start = pos;
    var isReal = false;
    if (first == 0x2B || first == 0x2D) pos++;
    while (pos < b.length) {
      final c = b[pos];
      if (c >= 0x30 && c <= 0x39) {
        pos++;
      } else if (c == 0x2E) {
        isReal = true;
        pos++;
      } else {
        break;
      }
    }
    final text = String.fromCharCodes(b.sublist(start, pos));
    final v = num.tryParse(text);
    if (v == null) throw _UnexpectedToken('number', start);
    return isReal ? PdfNum(v.toDouble()) : PdfNum(v);
  }

  int? _readIntFast() {
    if (pos >= b.length) return null;
    var p = pos;
    var sign = 1;
    if (b[p] == 0x2B) {
      p++;
    } else if (b[p] == 0x2D) {
      sign = -1;
      p++;
    }
    if (p >= b.length || b[p] < 0x30 || b[p] > 0x39) return null;
    var v = 0;
    while (p < b.length && b[p] >= 0x30 && b[p] <= 0x39) {
      v = v * 10 + (b[p] - 0x30);
      p++;
    }
    final after = p < b.length ? b[p] : -1;
    if (after != -1 && (after == 0x2E || isRegular(after))) {
      return null; // real or name-ish
    }
    pos = p;
    return sign * v;
  }
}

class _UnexpectedToken extends PdfStructureException {
  const _UnexpectedToken(String want, [int? at])
      : super('expected $want${at != null ? ' at offset $at' : ''}');
}
