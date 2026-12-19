/// The PDF object model: one sealed class per PDF value type (spec §7).
/// Strings keep their raw bytes — decoding is contextual (text vs
/// identifier), so [PdfString.text] is a best-effort WinAnsi/Latin-1 view.
library;

/// Any PDF value. Pattern-match with `switch` over the subtypes.
sealed class PdfValue {
  const PdfValue();
}

/// The `null` keyword.
class PdfNullValue extends PdfValue {
  const PdfNullValue();
}

/// `true` / `false`.
class PdfBool extends PdfValue {
  final bool value;
  const PdfBool(this.value);
}

/// Integer or real number.
class PdfNum extends PdfValue {
  final num value;
  const PdfNum(this.value);

  bool get isInt => value is int;
  int get asInt => value.toInt();
  double get asDouble => value.toDouble();
}

/// A string: literal (`(…)`) or hex (`<…>`). Raw bytes are kept as-is;
/// [text] decodes them Latin-1 (WinAnsi-compatible byte-for-byte for the
/// repertoire the toolkit writes).
class PdfString extends PdfValue {
  final List<int> bytes;
  final bool isHex;
  const PdfString(this.bytes, {this.isHex = false});

  String get text => String.fromCharCodes(bytes);
}

/// A name — stored decoded (`#xx` escapes resolved), without the leading `/`.
class PdfName extends PdfValue {
  final String value;
  const PdfName(this.value);
}

/// `[ … ]`
class PdfArray extends PdfValue {
  final List<PdfValue> items;
  const PdfArray(this.items);
}

/// `<< /Key value … >>`. Keys are decoded name strings with the leading `/`.
class PdfDict extends PdfValue {
  final Map<String, PdfValue> entries;
  const PdfDict([Map<String, PdfValue>? entries])
      : entries = entries ?? const {};

  PdfValue? operator [](String key) => entries[key];
  bool has(String key) => entries.containsKey(key);
}

/// A stream: dictionary + raw (still-encoded) byte content.
class PdfStreamValue extends PdfValue {
  final PdfDict dict;
  final List<int> bytes;
  const PdfStreamValue(this.dict, this.bytes);
}

/// An indirect reference: `num gen R`.
class PdfRef extends PdfValue {
  final int objNum;
  final int gen;
  const PdfRef(this.objNum, this.gen);

  @override
  String toString() => '$objNum $gen R';
}

/// Convenience accessors: return null when the key is absent or holds a
/// different type (including an unresolved [PdfRef] — resolve first).
extension PdfDictX on PdfDict {
  PdfDict? dict(String key) {
    final v = this[key];
    return v is PdfDict ? v : null;
  }

  PdfArray? array(String key) {
    final v = this[key];
    return v is PdfArray ? v : null;
  }

  PdfName? name(String key) {
    final v = this[key];
    return v is PdfName ? v : null;
  }

  PdfNum? num(String key) {
    final v = this[key];
    return v is PdfNum ? v : null;
  }

  PdfString? string(String key) {
    final v = this[key];
    return v is PdfString ? v : null;
  }
}
