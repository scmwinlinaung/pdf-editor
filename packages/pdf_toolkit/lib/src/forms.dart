/// Pure-Dart AcroForm inspection, filling, and flattening engine — the Dart
/// twin of `@winlinaung/pdf-toolkit/forms`.
///
/// Supports text fields (single-line & multiline, optional `/MaxLen`),
/// checkboxes, radio groups, dropdowns, and option lists. Silently protects
/// read-only fields, generates appearance streams (`/AP /N`) for reliable
/// rendering across PDF viewers, and optionally flattens filled fields into
/// static page content streams with all interactive widgets removed.
library;

import 'dart:convert';
import 'dart:math' as math;
import 'dart:typed_data';

import 'colors.dart';
import 'content.dart';
import 'document.dart';
import 'errors.dart';
import 'fonts.dart';
import 'objects.dart';
import 'operations.dart' show ToolOutput;
import 'reader.dart';
import 'stamps.dart' show wrapText;
import 'writer.dart';

/// Supported AcroForm field types.
enum FormFieldType { text, checkbox, radio, dropdown, optionlist }

/// Page-space rectangle `[x1, y1, x2, y2]` in PDF points (bottom-left origin).
typedef PdfRect = ({double x1, double y1, double x2, double y2});

/// Metadata and current state of one AcroForm field.
class PdfFormField {
  const PdfFormField({
    required this.name,
    required this.type,
    required this.pageIndex,
    required this.label,
    required this.value,
    this.checked,
    this.options = const [],
    this.readOnly = false,
    this.required = false,
    this.multiline = false,
    this.maxLength,
    this.rect,
    this.fieldObjNum,
    this.widgetObjNums = const [],
  });

  /// Exact AcroForm partial/full field name used when writing values back.
  final String name;

  final FormFieldType type;

  /// 0-based page index of the field's first widget annotation (defaults to 0).
  final int pageIndex;

  /// Clean human-readable label derived from [name].
  final String label;

  /// Current string value (`'true'` / `'false'` for checkbox; selected option
  /// or `''` for radio/dropdown/optionlist).
  final String value;

  /// Current checkbox state when [type] is [FormFieldType.checkbox].
  final bool? checked;

  /// Selectable option values for radio, dropdown, and optionlist fields.
  final List<String> options;

  final bool readOnly;
  final bool required;
  final bool multiline;
  final int? maxLength;

  /// Widget bounding box on [pageIndex], if present.
  final PdfRect? rect;

  /// Source object number of the field dictionary (internal helper).
  final int? fieldObjNum;

  /// Source object numbers of widget annotations belonging to this field.
  final List<int> widgetObjNums;
}

/// Result returned by [fillPdfForm].
class FillFormResult {
  const FillFormResult({
    required this.output,
    required this.totalFields,
    required this.filledCount,
    required this.skippedReadOnly,
    required this.flattened,
  });

  final ToolOutput output;
  Uint8List get bytes => output.bytes;
  String get name => output.name;
  final int totalFields;
  final int filledCount;
  final int skippedReadOnly;
  final bool flattened;
}

/// Turn hierarchical PDF field names (e.g. `form1[0].Page1[0].first_name[0]`)
/// into readable form labels (`First Name`).
String humanizeFieldName(String name) {
  final parts = name.split('.');
  final leaf = parts.isNotEmpty ? parts.last : name;
  final cleaned = leaf
      .replaceAll(RegExp(r'\[\d+\]'), '')
      .replaceAll(RegExp(r'[_-]+'), ' ')
      .replaceAllMapped(
        RegExp(r'([a-z0-9])([A-Z])'),
        (m) => '${m[1]} ${m[2]}',
      )
      .replaceAll(RegExp(r'\s+'), ' ')
      .trim();
  if (cleaned.isEmpty) return name;
  return cleaned.replaceAllMapped(
    RegExp(r'\b\w'),
    (m) => m[0]!.toUpperCase(),
  );
}

/// Decode a PDF string (UTF-16BE BOM `FE FF`, UTF-8 BOM `EF BB BF`, or
/// WinAnsi/Latin-1 bytes) into a Dart [String].
String decodePdfText(PdfString s) {
  final b = s.bytes;
  if (b.length >= 2 && b[0] == 0xFE && b[1] == 0xFF) {
    final units = <int>[];
    for (var i = 2; i + 1 < b.length; i += 2) {
      units.add((b[i] << 8) | b[i + 1]);
    }
    return String.fromCharCodes(units);
  }
  if (b.length >= 3 && b[0] == 0xEF && b[1] == 0xBB && b[2] == 0xBF) {
    return utf8.decode(b.sublist(3), allowMalformed: true);
  }
  return String.fromCharCodes(b);
}

/// Encode a Dart [String] into PDF string bytes (WinAnsi when representable,
/// UTF-16BE with BOM otherwise).
PdfString encodePdfText(String value) {
  if (isWinAnsi(value)) {
    final encoded = encodeWinAnsi(value);
    return PdfString(encoded.codeUnits, isHex: false);
  }
  final out = <int>[0xFE, 0xFF];
  for (final unit in value.codeUnits) {
    out.add((unit >> 8) & 0xFF);
    out.add(unit & 0xFF);
  }
  return PdfString(out, isHex: true);
}

/// Whether [fieldDict] (resolving inherited `/FT` through `/Parent`) is a
/// digital signature field (`/FT /Sig`).
bool isSignatureField(PdfDict fieldDict, PdfReader reader) {
  PdfDict? cur = fieldDict;
  var depth = 0;
  while (cur != null && depth < 32) {
    final ft = reader.resolve(cur['/FT']);
    if (ft is PdfName) return ft.value == 'Sig';
    final parent = reader.resolve(cur['/Parent']);
    cur = parent is PdfDict ? parent : null;
    depth++;
  }
  return false;
}

/// Internal resolved tree node for an AcroForm field or widget.
class _AcroNode {
  _AcroNode({
    required this.objNum,
    required this.dict,
    required this.fullName,
    required this.partialName,
    required this.ft,
    required this.ff,
    required this.kids,
    required this.parentObjNum,
  });

  final int? objNum;
  final PdfDict dict;
  final String fullName;
  final String partialName;
  final String? ft;
  final int ff;
  final List<_AcroNode> kids;
  final int? parentObjNum;

  bool get isReadOnly => (ff & 1) != 0;
  bool get isRequired => (ff & 2) != 0;
  bool get isPushButton => (ff & (1 << 16)) != 0;
  bool get isMultiline => (ff & (1 << 12)) != 0;
  bool get isCombo => (ff & (1 << 17)) != 0;
}

/// Internal widget binding collected during traversal.
class _WidgetInfo {
  _WidgetInfo({
    required this.fieldNode,
    required this.widgetNode,
    required this.pageIndex,
    required this.rect,
    required this.objNum,
    required this.pageRef,
    required this.parentRef,
  });

  final _AcroNode fieldNode;
  final _AcroNode widgetNode;
  final int pageIndex;
  final PdfRect? rect;
  final int? objNum;
  final PdfRef? pageRef;
  final PdfRef? parentRef;
}

String _joinFieldName(String prefix, String part) {
  if (part.isEmpty) return prefix;
  if (prefix.isEmpty) return part;
  return '$prefix.$part';
}

PdfRect? _parseRect(PdfReader reader, PdfValue? raw) {
  final resolved = reader.resolve(raw);
  if (resolved is! PdfArray || resolved.items.length < 4) return null;
  final nums = <double>[];
  for (var i = 0; i < 4; i++) {
    final v = reader.resolve(resolved.items[i]);
    if (v is! PdfNum) return null;
    nums.add(v.asDouble);
  }
  final x1 = math.min(nums[0], nums[2]);
  final y1 = math.min(nums[1], nums[3]);
  final x2 = math.max(nums[0], nums[2]);
  final y2 = math.max(nums[1], nums[3]);
  return (x1: x1, y1: y1, x2: x2, y2: y2);
}

List<String> _parseOptions(PdfReader reader, PdfDict dict) {
  final opt = reader.resolve(dict['/Opt']);
  if (opt is! PdfArray) return const [];
  final out = <String>[];
  for (final item in opt.items) {
    final v = reader.resolve(item);
    if (v is PdfString) {
      out.add(decodePdfText(v));
    } else if (v is PdfArray && v.items.isNotEmpty) {
      final first = reader.resolve(v.items.first);
      if (first is PdfString) out.add(decodePdfText(first));
    }
  }
  return out;
}

String? _resolveFieldType(PdfReader reader, PdfDict dict) {
  PdfDict? cur = dict;
  var depth = 0;
  while (cur != null && depth < 32) {
    final ft = reader.resolve(cur['/FT']);
    if (ft is PdfName) return ft.value;
    final parent = reader.resolve(cur['/Parent']);
    cur = parent is PdfDict ? parent : null;
    depth++;
  }
  return null;
}

int _resolveFieldFlags(PdfReader reader, PdfDict dict) {
  PdfDict? cur = dict;
  var depth = 0;
  while (cur != null && depth < 32) {
    final ff = reader.resolve(cur['/Ff']);
    if (ff is PdfNum) return ff.asInt;
    final parent = reader.resolve(cur['/Parent']);
    cur = parent is PdfDict ? parent : null;
    depth++;
  }
  return 0;
}

PdfValue? _resolveInheritedAttr(PdfReader reader, PdfDict dict, String key) {
  PdfDict? cur = dict;
  var depth = 0;
  while (cur != null && depth < 32) {
    if (cur.has(key)) return reader.resolve(cur[key]);
    final parent = reader.resolve(cur['/Parent']);
    cur = parent is PdfDict ? parent : null;
    depth++;
  }
  return null;
}

/// Map indirect annotation object numbers & page object numbers to 0-based
/// page indices.
({Map<int, int> annotToPage, Map<int, int> pageObjToIndex}) _buildPageMaps(
  PdfReader reader,
  List<PageInfo> pages,
) {
  final annotToPage = <int, int>{};
  final pageObjToIndex = <int, int>{};

  void recordRef(PdfRef ref, int pageIndex) {
    annotToPage.putIfAbsent(ref.objNum, () => pageIndex);
  }

  for (var i = 0; i < pages.length; i++) {
    final page = pages[i];
    // Try matching indirect page ref via catalog tree walk? We can track
    // widget /P references by identity against page.page.
    pageObjToIndex[page.page.hashCode] = i;
    final annots = reader.resolve(page.page['/Annots']);
    if (annots is PdfArray) {
      for (final item in annots.items) {
        if (item is PdfRef) {
          recordRef(item, i);
        }
      }
    }
  }
  return (annotToPage: annotToPage, pageObjToIndex: pageObjToIndex);
}

List<_AcroNode> _collectAcroNodes(
  PdfReader reader,
  PdfArray fieldArr,
  String prefix,
  int? parentObjNum,
  Set<int> visited,
) {
  final out = <_AcroNode>[];
  for (final item in fieldArr.items) {
    final objNum = item is PdfRef ? item.objNum : null;
    if (objNum != null && !visited.add(objNum)) continue;
    final resolved = reader.resolve(item);
    if (resolved is! PdfDict) continue;

    final tRaw = reader.resolve(resolved['/T']);
    final part = tRaw is PdfString ? decodePdfText(tRaw) : '';
    final full = _joinFieldName(prefix, part);
    final ft = _resolveFieldType(reader, resolved);
    final ff = _resolveFieldFlags(reader, resolved);

    final childKids = <_AcroNode>[];
    final kidsRaw = reader.resolve(resolved['/Kids']);
    if (kidsRaw is PdfArray) {
      childKids.addAll(
        _collectAcroNodes(reader, kidsRaw, full, objNum, visited),
      );
    }

    out.add(_AcroNode(
      objNum: objNum,
      dict: resolved,
      fullName: full,
      partialName: part,
      ft: ft,
      ff: ff,
      kids: childKids,
      parentObjNum: parentObjNum,
    ));
  }
  return out;
}

/// Flatten tree into terminal widgets (carrying their parent field context).
void _collectWidgets(
  PdfReader reader,
  _AcroNode node,
  Map<int, int> annotToPage,
  Map<int, int> pageObjToIndex,
  List<_WidgetInfo> out,
) {
  final kids = node.kids;
  if (kids.isNotEmpty) {
    // Distinguish intermediate field-group nodes (have /T or no /Rect) from
    // terminal fields whose /Kids are widget annotations (same /T or no /T).
    final childHasName = kids.any((k) => k.partialName.isNotEmpty);
    if (childHasName) {
      for (final k in kids) {
        _collectWidgets(reader, k, annotToPage, pageObjToIndex, out);
      }
      return;
    }
    // Kids are widget annotations of this terminal field.
    for (final k in kids) {
      final pageIndex =
          _widgetPageIndex(reader, k, annotToPage, pageObjToIndex);
      out.add(_WidgetInfo(
        fieldNode: node,
        widgetNode: k,
        pageIndex: pageIndex,
        rect: _parseRect(reader, k.dict['/Rect']) ??
            _parseRect(reader, node.dict['/Rect']),
        objNum: k.objNum,
        pageRef: _pageRef(reader, k.dict),
        parentRef: node.objNum != null ? PdfRef(node.objNum ?? 0, 0) : null,
      ));
    }
    return;
  }

  // Merged field + widget dictionary.
  final pageIndex = _widgetPageIndex(reader, node, annotToPage, pageObjToIndex);
  out.add(_WidgetInfo(
    fieldNode: node,
    widgetNode: node,
    pageIndex: pageIndex,
    rect: _parseRect(reader, node.dict['/Rect']),
    objNum: node.objNum,
    pageRef: _pageRef(reader, node.dict),
    parentRef: node.parentObjNum != null ? PdfRef(node.parentObjNum!, 0) : null,
  ));
}

PdfRef? _pageRef(PdfReader reader, PdfDict dict) {
  final p = dict['/P'];
  return p is PdfRef ? p : null;
}

int _widgetPageIndex(
  PdfReader reader,
  _AcroNode widget,
  Map<int, int> annotToPage,
  Map<int, int> pageObjToIndex,
) {
  if (widget.objNum != null && annotToPage.containsKey(widget.objNum)) {
    return annotToPage[widget.objNum]!;
  }
  final pRaw = widget.dict['/P'];
  if (pRaw is PdfRef) {
    final pageDict = reader.resolve(pRaw);
    if (pageDict != null && pageObjToIndex.containsKey(pageDict.hashCode)) {
      return pageObjToIndex[pageDict.hashCode]!;
    }
  }
  return 0;
}

String _extractFieldValue(PdfReader reader, PdfDict dict) {
  final v = _resolveInheritedAttr(reader, dict, '/V');
  if (v is PdfString) return decodePdfText(v);
  if (v is PdfName) return v.value;
  return '';
}

/// Inspect all fillable AcroForm fields in [bytes].
///
/// Non-fillable widgets (push buttons, digital signature fields) are omitted.
/// Returns an empty list for PDFs without an `/AcroForm` dictionary.
/// Throws [PdfEncryptedException] on password-protected input.
List<PdfFormField> inspectFormFields(List<int> bytes) {
  final reader = PdfReader(Uint8List.fromList(bytes));
  final root = reader.resolve(reader.rootRef);
  if (root is! PdfDict) return const [];

  final acroForm = reader.resolve(root['/AcroForm']);
  if (acroForm is! PdfDict) return const [];

  final fieldsArr = reader.resolve(acroForm['/Fields']);
  if (fieldsArr is! PdfArray) return const [];

  final pages = reader.pages();
  final maps = _buildPageMaps(reader, pages);
  final roots = _collectAcroNodes(reader, fieldsArr, '', null, <int>{});

  final widgets = <_WidgetInfo>[];
  for (final node in roots) {
    _collectWidgets(
        reader, node, maps.annotToPage, maps.pageObjToIndex, widgets);
  }

  // Group widgets by field name (radio groups have multiple widgets sharing
  // one field name, each with an /AP /N on-state name).
  final grouped = <String, List<_WidgetInfo>>{};
  final order = <String>[];
  for (final w in widgets) {
    final name = w.fieldNode.fullName;
    if (name.isEmpty) continue;
    if (w.fieldNode.ft == 'Btn' && w.fieldNode.isPushButton) continue;
    if (isSignatureField(w.fieldNode.dict, reader)) continue;
    if (!grouped.containsKey(name)) {
      grouped[name] = [];
      order.add(name);
    }
    grouped[name]!.add(w);
  }

  final result = <PdfFormField>[];
  for (final name in order) {
    final group = grouped[name]!;
    final primary = group.first;
    final dict = primary.fieldNode.dict;
    final ft = primary.fieldNode.ft;
    final readOnly = primary.fieldNode.isReadOnly;
    final required = primary.fieldNode.isRequired;
    final pageIndex = primary.pageIndex;
    final label = humanizeFieldName(name);
    final widgetObjNums =
        group.where((w) => w.objNum != null).map((w) => w.objNum!).toList();

    if (ft == 'Tx') {
      final maxLenVal = _resolveInheritedAttr(reader, dict, '/MaxLen');
      final maxLen =
          maxLenVal is PdfNum && maxLenVal.asInt > 0 ? maxLenVal.asInt : null;
      result.add(PdfFormField(
        name: name,
        type: FormFieldType.text,
        pageIndex: pageIndex,
        label: label,
        value: _extractFieldValue(reader, dict),
        readOnly: readOnly,
        required: required,
        multiline: primary.fieldNode.isMultiline,
        maxLength: maxLen,
        rect: primary.rect,
        fieldObjNum: primary.fieldNode.objNum,
        widgetObjNums: widgetObjNums,
      ));
    } else if (ft == 'Btn') {
      final isRadio = (primary.fieldNode.ff & (1 << 15)) != 0 ||
          group.length > 1 ||
          _parseOptions(reader, dict).isNotEmpty;
      if (isRadio) {
        var options = List<String>.from(_parseOptions(reader, dict));
        if (options.isEmpty) {
          final seen = <String>{};
          for (final w in group) {
            final state = _radioOnState(reader, w.widgetNode.dict);
            if (state != null && state != 'Off' && seen.add(state)) {
              options.add(state);
            }
          }
        }
        final selected = _extractRadioValue(reader, dict, group);
        result.add(PdfFormField(
          name: name,
          type: FormFieldType.radio,
          pageIndex: pageIndex,
          label: label,
          value: selected,
          options: options,
          readOnly: readOnly,
          required: required,
          rect: primary.rect,
          fieldObjNum: primary.fieldNode.objNum,
          widgetObjNums: widgetObjNums,
        ));
      } else {
        final checked =
            _isCheckboxChecked(reader, dict, primary.widgetNode.dict);
        result.add(PdfFormField(
          name: name,
          type: FormFieldType.checkbox,
          pageIndex: pageIndex,
          label: label,
          value: checked ? 'true' : 'false',
          checked: checked,
          readOnly: readOnly,
          required: required,
          rect: primary.rect,
          fieldObjNum: primary.fieldNode.objNum,
          widgetObjNums: widgetObjNums,
        ));
      }
    } else if (ft == 'Ch') {
      final options = _parseOptions(reader, dict);
      final selected = _extractFieldValue(reader, dict);
      result.add(PdfFormField(
        name: name,
        type: primary.fieldNode.isCombo
            ? FormFieldType.dropdown
            : FormFieldType.optionlist,
        pageIndex: pageIndex,
        label: label,
        value: selected,
        options: options,
        readOnly: readOnly,
        required: required,
        rect: primary.rect,
        fieldObjNum: primary.fieldNode.objNum,
        widgetObjNums: widgetObjNums,
      ));
    }
  }

  return result;
}

String? _radioOnState(PdfReader reader, PdfDict widgetDict) {
  final ap = reader.resolve(widgetDict['/AP']);
  if (ap is! PdfDict) return null;
  final n = reader.resolve(ap['/N']);
  if (n is! PdfDict) return null;
  for (final key in n.entries.keys) {
    if (key.startsWith('/') && key != '/Off') {
      return key.substring(1);
    }
  }
  return null;
}

String _extractRadioValue(
  PdfReader reader,
  PdfDict fieldDict,
  List<_WidgetInfo> group,
) {
  final v = _resolveInheritedAttr(reader, fieldDict, '/V');
  if (v is PdfName && v.value != 'Off') return v.value;
  if (v is PdfString && decodePdfText(v).isNotEmpty) {
    return decodePdfText(v);
  }
  for (final w in group) {
    final asVal = reader.resolve(w.widgetNode.dict['/AS']);
    if (asVal is PdfName && asVal.value != 'Off') return asVal.value;
  }
  return '';
}

String _checkboxOnState(PdfReader reader, PdfDict dict) {
  final ap = reader.resolve(dict['/AP']);
  if (ap is PdfDict) {
    final n = reader.resolve(ap['/N']);
    if (n is PdfDict) {
      for (final key in n.entries.keys) {
        if (key.startsWith('/') && key != '/Off') {
          return key.substring(1);
        }
      }
    }
  }
  return 'Yes';
}

bool _isCheckboxChecked(
  PdfReader reader,
  PdfDict fieldDict,
  PdfDict widgetDict,
) {
  final v = _resolveInheritedAttr(reader, fieldDict, '/V');
  if (v is PdfName) return v.value != 'Off' && v.value.isNotEmpty;
  if (v is PdfString) {
    final s = decodePdfText(v);
    return s.isNotEmpty && s != 'Off' && s != 'false';
  }
  if (v is PdfBool) return v.value;
  final asVal = reader.resolve(widgetDict['/AS']);
  if (asVal is PdfName) return asVal.value != 'Off';
  return false;
}

/// Count how many editable fields currently have a non-empty value or checked
/// box. Read-only fields are ignored.
int countFilledFormValues(
  List<PdfFormField> fields,
  Map<String, Object> values,
) {
  var count = 0;
  for (final field in fields) {
    if (field.readOnly) continue;
    final val = values[field.name];
    if (field.type == FormFieldType.checkbox) {
      if (val == true || val == 'true' || val == '1' || val == 'yes') {
        count++;
      }
    } else if (val is String && val.trim().isNotEmpty) {
      count++;
    }
  }
  return count;
}

double _parseFontSizeFromDa(
    PdfReader reader, PdfDict fieldDict, PdfDict? acroForm) {
  final daRaw = _resolveInheritedAttr(reader, fieldDict, '/DA') ??
      (acroForm != null ? reader.resolve(acroForm['/DA']) : null);
  if (daRaw is PdfString) {
    final da = decodePdfText(daRaw);
    final m = RegExp(r'(\d+(?:\.\d+)?)\s+Tf').firstMatch(da);
    if (m != null) {
      final parsed = double.tryParse(m[1]!);
      if (parsed != null && parsed > 0) return parsed;
    }
  }
  return 0; // 0 = auto-size based on box height
}

/// Build a Form XObject appearance stream (`/AP /N`) for a text/dropdown/list
/// widget so PDF viewers display the filled text reliably.
PdfRef _buildTextAppearance(
  PdfDocument doc,
  PdfRef fontRef,
  String fontResourceName,
  PdfRect rect,
  String text,
  double fontSize,
  bool multiline,
) {
  final w = math.max(10.0, rect.x2 - rect.x1);
  final h = math.max(10.0, rect.y2 - rect.y1);
  final padX = 2.0;
  var fs = fontSize > 0 ? fontSize : math.min(12.0, math.max(7.0, h * 0.62));
  if (fontSize == 0 && !multiline && text.isNotEmpty) {
    final measured = widthOfTextAtSize(text, fs);
    final avail = math.max(8.0, w - padX * 2);
    if (measured > avail) {
      fs = math.max(6.0, fs * (avail / measured));
    }
  }

  final lines = multiline
      ? wrapText(text, size: fs, maxWidth: math.max(8.0, w - padX * 2))
      : <String>[text.replaceAll('\n', ' ')];
  final lineH = fs * 1.2;
  final startY = multiline
      ? math.max(fs * 0.4, h - padX - fs * 0.85)
      : math.max(fs * 0.35, (h - fs) / 2 + fs * 0.15);

  final buf = StringBuffer();
  buf.write('/Tx BMC\n');
  buf.write('q\n');
  buf.write('0 0 ${pdfNum(w)} ${pdfNum(h)} re W n\n');
  buf.write('0 0 0 rg\n');
  buf.write('BT\n');
  buf.write('$fontResourceName ${pdfNum(fs)} Tf\n');
  for (var i = 0; i < lines.length; i++) {
    final y = startY - i * lineH;
    if (y + fs * 0.3 < 0) break;
    buf.write('${pdfNum(padX)} ${pdfNum(y)} Td ');
    buf.write('(${escapePdfString(encodeWinAnsi(lines[i]))}) Tj\n');
    buf.write('${pdfNum(-padX)} ${pdfNum(-y)} Td\n');
  }
  buf.write('ET\n');
  buf.write('Q\n');
  buf.write('EMC\n');

  final ownRes = PdfDict({
    '/Font': PdfDict({fontResourceName: fontRef}),
  });
  final formDict = PdfDict({
    '/Type': const PdfName('XObject'),
    '/Subtype': const PdfName('Form'),
    '/BBox': PdfArray([
      const PdfNum(0),
      const PdfNum(0),
      PdfNum(w),
      PdfNum(h),
    ]),
    '/Resources': ownRes,
  });
  return doc.addRawStream(formDict, utf8.encode(buf.toString()));
}

/// Build an appearance stream for a checkbox or radio button state.
PdfRef _buildToggleAppearance(
  PdfDocument doc,
  PdfRect rect,
  bool checked,
) {
  final w = math.max(8.0, rect.x2 - rect.x1);
  final h = math.max(8.0, rect.y2 - rect.y1);
  final buf = StringBuffer();
  if (checked) {
    buf.write('q\n');
    buf.write('0 0 0 RG\n');
    buf.write('${pdfNum(math.max(1.0, math.min(w, h) * 0.1))} w\n');
    buf.write('1 J 1 j\n');
    // Crisp vector checkmark inside the widget box
    buf.write('${pdfNum(w * 0.18)} ${pdfNum(h * 0.52)} m\n');
    buf.write('${pdfNum(w * 0.42)} ${pdfNum(h * 0.24)} l\n');
    buf.write('${pdfNum(w * 0.84)} ${pdfNum(h * 0.78)} l\n');
    buf.write('S\n');
    buf.write('Q\n');
  }
  final formDict = PdfDict({
    '/Type': const PdfName('XObject'),
    '/Subtype': const PdfName('Form'),
    '/BBox': PdfArray([
      const PdfNum(0),
      const PdfNum(0),
      PdfNum(w),
      PdfNum(h),
    ]),
    '/Resources': PdfDict({}),
  });
  return doc.addRawStream(formDict, utf8.encode(buf.toString()));
}

/// Build static page content-stream ops that draw a flattened widget directly
/// onto the page (no interactive widget annotation left behind).
String _flattenWidgetOps({
  required PdfRect rect,
  required FormFieldType type,
  required String value,
  required bool checked,
  required bool multiline,
  required double fontSize,
  required String fontResourceName,
}) {
  final x = rect.x1;
  final y = rect.y1;
  final w = math.max(8.0, rect.x2 - rect.x1);
  final h = math.max(8.0, rect.y2 - rect.y1);
  final buf = StringBuffer();
  buf.write('q\n');
  buf.write('${pdfNum(x)} ${pdfNum(y)} ${pdfNum(w)} ${pdfNum(h)} re W n\n');

  if (type == FormFieldType.checkbox || type == FormFieldType.radio) {
    if (checked) {
      buf.write('0 0 0 RG\n');
      buf.write('${pdfNum(math.max(1.0, math.min(w, h) * 0.1))} w\n');
      buf.write('1 J 1 j\n');
      if (type == FormFieldType.radio) {
        // Filled inner circle using 4-cubic bezier approximation
        final cx = x + w / 2;
        final cy = y + h / 2;
        final r = math.min(w, h) * 0.28;
        const k = 0.55228475;
        final kr = r * k;
        buf.write('0 0 0 rg\n');
        buf.write('${pdfNum(cx + r)} ${pdfNum(cy)} m\n');
        buf.write(
            '${pdfNum(cx + r)} ${pdfNum(cy + kr)} ${pdfNum(cx + kr)} ${pdfNum(cy + r)} ${pdfNum(cx)} ${pdfNum(cy + r)} c\n');
        buf.write(
            '${pdfNum(cx - kr)} ${pdfNum(cy + r)} ${pdfNum(cx - r)} ${pdfNum(cy + kr)} ${pdfNum(cx - r)} ${pdfNum(cy)} c\n');
        buf.write(
            '${pdfNum(cx - r)} ${pdfNum(cy - kr)} ${pdfNum(cx - kr)} ${pdfNum(cy - r)} ${pdfNum(cx)} ${pdfNum(cy - r)} c\n');
        buf.write(
            '${pdfNum(cx + kr)} ${pdfNum(cy - r)} ${pdfNum(cx + r)} ${pdfNum(cy - kr)} ${pdfNum(cx + r)} ${pdfNum(cy)} c\n');
        buf.write('f\n');
      } else {
        buf.write('${pdfNum(x + w * 0.18)} ${pdfNum(y + h * 0.52)} m\n');
        buf.write('${pdfNum(x + w * 0.42)} ${pdfNum(y + h * 0.24)} l\n');
        buf.write('${pdfNum(x + w * 0.84)} ${pdfNum(y + h * 0.78)} l\n');
        buf.write('S\n');
      }
    }
  } else if (value.isNotEmpty) {
    const padX = 2.0;
    var fs = fontSize > 0 ? fontSize : math.min(12.0, math.max(7.0, h * 0.62));
    if (fontSize == 0 && !multiline) {
      final measured = widthOfTextAtSize(value, fs);
      final avail = math.max(8.0, w - padX * 2);
      if (measured > avail) {
        fs = math.max(6.0, fs * (avail / measured));
      }
    }
    final lines = multiline
        ? wrapText(value, size: fs, maxWidth: math.max(8.0, w - padX * 2))
        : <String>[value.replaceAll('\n', ' ')];
    final lineH = fs * 1.2;
    final startY = multiline
        ? math.max(y + fs * 0.4, y + h - padX - fs * 0.85)
        : y + math.max(fs * 0.35, (h - fs) / 2 + fs * 0.15);

    final col = hexToRgb01('#000000');
    buf.write('${pdfNum(col.r)} ${pdfNum(col.g)} ${pdfNum(col.b)} rg\n');
    buf.write('BT\n');
    buf.write('$fontResourceName ${pdfNum(fs)} Tf\n');
    for (var i = 0; i < lines.length; i++) {
      final ly = startY - i * lineH;
      if (ly + fs * 0.3 < y) break;
      buf.write('${pdfNum(x + padX)} ${pdfNum(ly)} Td ');
      buf.write('(${escapePdfString(encodeWinAnsi(lines[i]))}) Tj\n');
      buf.write('${pdfNum(-(x + padX))} ${pdfNum(-ly)} Td\n');
    }
    buf.write('ET\n');
  }

  buf.write('Q\n');
  return buf.toString();
}

String _baseName(String fileName) => fileName.toLowerCase().endsWith('.pdf')
    ? fileName.substring(0, fileName.length - 4)
    : fileName;

/// Fill AcroForm fields in [bytes] and optionally flatten them into static PDF
/// page content.
///
/// Silently skips unknown or read-only fields (counting skipped read-only
/// fields in [FillFormResult.skippedReadOnly]). Throws
/// [PdfEncryptedException] on password-protected PDFs.
FillFormResult fillPdfForm(
  List<int> bytes, {
  required Map<String, Object> values,
  bool flatten = false,
  String outputSuffix = 'filled',
  String fileName = 'document.pdf',
}) {
  final srcBytes = Uint8List.fromList(bytes);
  final reader = PdfReader(srcBytes);
  final pages = reader.pages();
  final root = reader.resolve(reader.rootRef);
  final acroFormRaw =
      root is PdfDict ? reader.resolve(root['/AcroForm']) : null;
  final acroForm = acroFormRaw is PdfDict ? acroFormRaw : null;

  final doc = PdfDocument();
  doc.appendDocument(srcBytes);

  if (acroForm == null) {
    final outName = outputSuffix.isNotEmpty
        ? '${_baseName(fileName)}-$outputSuffix.pdf'
        : '${_baseName(fileName)}.pdf';
    return FillFormResult(
      output: doc.save(outName),
      totalFields: 0,
      filledCount: 0,
      skippedReadOnly: 0,
      flattened: flatten,
    );
  }

  final fieldsArr = reader.resolve(acroForm['/Fields']);
  final maps = _buildPageMaps(reader, pages);
  final roots = fieldsArr is PdfArray
      ? _collectAcroNodes(reader, fieldsArr, '', null, <int>{})
      : <_AcroNode>[];

  final widgets = <_WidgetInfo>[];
  for (final node in roots) {
    _collectWidgets(
        reader, node, maps.annotToPage, maps.pageObjToIndex, widgets);
  }

  // Group widgets by field name.
  final grouped = <String, List<_WidgetInfo>>{};
  final order = <String>[];
  for (final w in widgets) {
    final name = w.fieldNode.fullName;
    if (name.isEmpty) continue;
    if (!grouped.containsKey(name)) {
      grouped[name] = [];
      order.add(name);
    }
    grouped[name]!.add(w);
  }

  // Shared standard Helvetica font for appearance streams & flattening.
  final helvRef = doc.newObject(PdfDict({
    '/Type': const PdfName('Font'),
    '/Subtype': const PdfName('Type1'),
    '/BaseFont': const PdfName('Helvetica'),
    '/Encoding': const PdfName('WinAnsiEncoding'),
  }));

  // Map source widget objNums → target state for flattening / annot filtering.
  final flattenOpsByPage = <int, List<String>>{};
  final widgetObjNumsToRemove = <int>{};
  final widgetRefsByPage = <int, Set<int>>{};
  for (var i = 0; i < pages.length; i++) {
    final annots = reader.resolve(pages[i].page['/Annots']);
    if (annots is PdfArray) {
      widgetRefsByPage[i] =
          annots.items.whereType<PdfRef>().map((r) => r.objNum).toSet();
    }
  }

  // Track new AcroForm /Fields entries when NOT flattening.
  final outFieldRefs = <PdfRef>[];
  var filledCount = 0;
  var skippedReadOnly = 0;
  final totalFields = inspectFormFields(srcBytes).length;

  PdfDict cloneMutableDict(PdfDict source) {
    final entries = <String, PdfValue>{};
    for (final e in source.entries.entries) {
      if (e.key == '/Parent' || e.key == '/P' || e.key == '/Kids') continue;
      entries[e.key] = reader.resolve(e.value) ?? e.value;
    }
    return PdfDict(entries);
  }

  for (final name in order) {
    final group = grouped[name]!;
    final primary = group.first;
    final ft = primary.fieldNode.ft;
    if (ft == null || (ft == 'Btn' && primary.fieldNode.isPushButton)) {
      continue;
    }
    if (isSignatureField(primary.fieldNode.dict, reader)) continue;

    final isRadio = ft == 'Btn' &&
        ((primary.fieldNode.ff & (1 << 15)) != 0 ||
            group.length > 1 ||
            _parseOptions(reader, primary.fieldNode.dict).isNotEmpty);
    final fType = switch (ft) {
      'Tx' => FormFieldType.text,
      'Btn' => isRadio ? FormFieldType.radio : FormFieldType.checkbox,
      'Ch' => primary.fieldNode.isCombo
          ? FormFieldType.dropdown
          : FormFieldType.optionlist,
      _ => null,
    };
    if (fType == null) continue;

    final readOnly = primary.fieldNode.isReadOnly;
    final multiline = primary.fieldNode.isMultiline;
    final maxLenVal =
        _resolveInheritedAttr(reader, primary.fieldNode.dict, '/MaxLen');
    final maxLen =
        maxLenVal is PdfNum && maxLenVal.asInt > 0 ? maxLenVal.asInt : null;
    final options = _parseOptions(reader, primary.fieldNode.dict);
    final fontSize =
        _parseFontSizeFromDa(reader, primary.fieldNode.dict, acroForm);

    var curText = _extractFieldValue(reader, primary.fieldNode.dict);
    var curChecked = fType == FormFieldType.checkbox
        ? _isCheckboxChecked(
            reader, primary.fieldNode.dict, primary.widgetNode.dict)
        : false;
    var curRadio = fType == FormFieldType.radio
        ? _extractRadioValue(reader, primary.fieldNode.dict, group)
        : '';

    final hasInput = values.containsKey(name);
    if (hasInput) {
      if (readOnly) {
        skippedReadOnly++;
      } else {
        final val = values[name];
        switch (fType) {
          case FormFieldType.text:
            var textVal = val is String ? val : val.toString();
            if (maxLen != null && textVal.length > maxLen) {
              textVal = textVal.substring(0, maxLen);
            }
            curText = textVal;
            if (textVal.isNotEmpty) filledCount++;
          case FormFieldType.checkbox:
            curChecked = val is bool
                ? val
                : (val == 'true' || val == '1' || val == 'yes');
            if (curChecked) filledCount++;
          case FormFieldType.radio:
            final optStr = val is String ? val : val.toString();
            final effectiveOpts = options.isNotEmpty
                ? options
                : group
                    .map((w) => _radioOnState(reader, w.widgetNode.dict))
                    .whereType<String>()
                    .toList();
            if (optStr.isNotEmpty && effectiveOpts.contains(optStr)) {
              curRadio = optStr;
              filledCount++;
            }
          case FormFieldType.dropdown:
          case FormFieldType.optionlist:
            final optStr = val is String ? val : val.toString();
            if (optStr.isNotEmpty && options.contains(optStr)) {
              curText = optStr;
              filledCount++;
            }
        }
      }
    }

    if (flatten) {
      for (final w in group) {
        if (w.objNum != null) widgetObjNumsToRemove.add(w.objNum!);
        final rect = w.rect;
        if (rect == null) continue;
        final widgetChecked = fType == FormFieldType.radio
            ? (_radioOnState(reader, w.widgetNode.dict) == curRadio &&
                curRadio.isNotEmpty)
            : curChecked;
        final displayVal = fType == FormFieldType.radio ? curRadio : curText;
        flattenOpsByPage
            .putIfAbsent(w.pageIndex, () => [])
            .add(_flattenWidgetOps(
              rect: rect,
              type: fType,
              value: displayVal,
              checked: widgetChecked,
              multiline: multiline,
              fontSize: fontSize,
              fontResourceName: '/TkF1',
            ));
      }
      continue;
    }

    // Interactive mode: write fresh field + widget dicts with updated /V, /AS,
    // and /AP /N appearance streams.
    if (group.length == 1 && primary.fieldNode.parentObjNum == null) {
      // Simple merged field+widget dictionary.
      final map = cloneMutableDict(primary.fieldNode.dict);
      final wPageIndex = primary.pageIndex;
      final onName = fType == FormFieldType.checkbox
          ? _checkboxOnState(reader, primary.fieldNode.dict)
          : '';
      _writeFieldValues(
        doc: doc,
        reader: reader,
        target: map,
        fType: fType,
        text: curText,
        checked: curChecked,
        checkboxOnName: onName,
        radioValue: curRadio,
        options: options,
        rect: primary.rect,
        fontSize: fontSize,
        multiline: multiline,
        helvRef: helvRef,
      );
      final fieldRef = doc.newObject(map);
      outFieldRefs.add(fieldRef);
      // Replace the matching annotation ref on the page with our updated ref.
      if (primary.objNum != null) {
        final srcAnnots = reader.resolve(pages[wPageIndex].page['/Annots']);
        final replacementMap = <int, PdfRef>{primary.objNum!: fieldRef};
        doc.updatePageDict(wPageIndex, (pageDict, pageRef) {
          map.entries['/P'] = pageRef;
          _replaceAnnotRefsBySource(
            doc,
            srcAnnots,
            pageDict,
            replacementMap,
          );
        });
      }
    } else {
      // Parent field + separate widget kid(s).
      final parentMap = cloneMutableDict(primary.fieldNode.dict);
      parentMap.entries.remove('/Rect');
      parentMap.entries.remove('/AP');
      parentMap.entries.remove('/AS');
      final kidsRefs = <PdfRef>[];
      final replacements = <int, PdfRef>{};

      // Reserve parent ref first so kids can point /Parent → parentRef.
      final parentRef = doc.newObject(parentMap);

      for (final w in group) {
        final kidMap = cloneMutableDict(w.widgetNode.dict);
        kidMap.entries['/Parent'] = parentRef;
        kidMap.entries['/FT'] = PdfName(ft);
        kidMap.entries['/Ff'] = PdfNum(primary.fieldNode.ff);
        if (readOnly) kidMap.entries['/Ff'] = PdfNum(primary.fieldNode.ff | 1);

        final onState = fType == FormFieldType.radio
            ? (_radioOnState(reader, w.widgetNode.dict) ?? curRadio)
            : _checkboxOnState(reader, w.widgetNode.dict);
        _writeWidgetValues(
          doc: doc,
          reader: reader,
          target: kidMap,
          fType: fType,
          text: curText,
          checked: curChecked,
          radioOnState: onState,
          radioSelected: curRadio.isNotEmpty && curRadio == onState,
          options: options,
          rect: w.rect,
          fontSize: fontSize,
          multiline: multiline,
          helvRef: helvRef,
        );
        final kidRef = doc.newObject(kidMap);
        kidsRefs.add(kidRef);
        if (w.objNum != null) replacements[w.objNum!] = kidRef;

        doc.updatePageDict(w.pageIndex, (pageDict, pageRef) {
          kidMap.entries['/P'] = pageRef;
        });
      }
      parentMap.entries['/Kids'] = PdfArray(kidsRefs);
      if (fType == FormFieldType.text ||
          fType == FormFieldType.dropdown ||
          fType == FormFieldType.optionlist) {
        parentMap.entries['/V'] = encodePdfText(curText);
      } else if (fType == FormFieldType.checkbox) {
        final onName = _checkboxOnState(reader, primary.widgetNode.dict);
        parentMap.entries['/V'] = PdfName(curChecked ? onName : 'Off');
      } else if (fType == FormFieldType.radio) {
        parentMap.entries['/V'] = PdfName(
          curRadio.isNotEmpty ? escapePdfName(curRadio) : 'Off',
        );
      }
      outFieldRefs.add(parentRef);

      // Apply widget ref replacements per page.
      final byPage = <int, Map<int, PdfRef>>{};
      for (final w in group) {
        if (w.objNum != null && replacements.containsKey(w.objNum)) {
          byPage.putIfAbsent(w.pageIndex, () => {})[w.objNum!] =
              replacements[w.objNum!]!;
        }
      }
      byPage.forEach((pageIdx, rep) {
        final srcAnnots = reader.resolve(pages[pageIdx].page['/Annots']);
        doc.updatePageDict(pageIdx, (pageDict, _) {
          _replaceAnnotRefsBySource(doc, srcAnnots, pageDict, rep);
        });
      });
    }
  }

  // Flatten mode: stamp baked ops onto each page, strip widget annotations,
  // and empty /AcroForm /Fields so the document has zero interactive fields.
  if (flatten) {
    final fontRes = {
      '/Font': {'/TkF1': helvRef},
    };
    flattenOpsByPage.forEach((pageIndex, opsList) {
      doc.stampPageContent(pageIndex, opsList.join(), fontRes);
    });
    for (var i = 0; i < pages.length; i++) {
      final pageWidgets = widgetRefsByPage[i];
      if (pageWidgets == null) continue;
      final srcAnnots = reader.resolve(pages[i].page['/Annots']);
      final srcItems =
          srcAnnots is PdfArray ? srcAnnots.items : const <PdfValue>[];
      doc.updatePageDict(i, (pageDict, _) {
        final annotsVal = doc.resolveWriterValue(pageDict['/Annots']);
        if (annotsVal is PdfArray) {
          final kept = <PdfValue>[];
          for (var k = 0; k < annotsVal.items.length; k++) {
            final item = annotsVal.items[k];
            if (k < srcItems.length) {
              final srcItem = srcItems[k];
              if (srcItem is PdfRef &&
                  widgetObjNumsToRemove.contains(srcItem.objNum)) {
                continue;
              }
              final srcResolved = reader.resolve(srcItem);
              final srcSub = srcResolved is PdfDict
                  ? reader.resolve(srcResolved['/Subtype'])
                  : null;
              if (srcResolved is PdfDict &&
                  ((srcSub is PdfName && srcSub.value == 'Widget') ||
                      srcResolved.entries.containsKey('/Kids'))) {
                continue;
              }
            }
            final resolved = doc.resolveWriterValue(item);
            final resSub = resolved is PdfDict
                ? doc.resolveWriterValue(resolved['/Subtype'])
                : null;
            if (resolved is PdfDict &&
                ((resSub is PdfName && resSub.value == 'Widget') ||
                    resolved.entries.containsKey('/Kids'))) {
              continue;
            }
            kept.add(item);
          }
          if (kept.isEmpty) {
            pageDict.entries.remove('/Annots');
          } else {
            pageDict.entries['/Annots'] = PdfArray(kept);
          }
        } else {
          pageDict.entries.remove('/Annots');
        }
      });
    }
    doc.setCatalogEntry(
      '/AcroForm',
      doc.newObject(PdfDict({
        '/Fields': PdfArray(const []),
      })),
    );
  } else {
    // Preserve non-field AcroForm entries (like /DR, /DA, /NeedAppearances).
    final newAcro = <String, PdfValue>{
      '/Fields': PdfArray(outFieldRefs),
      '/NeedAppearances': const PdfBool(true),
      '/DA': PdfString('/Helv 12 Tf 0 g'.codeUnits),
      '/DR': PdfDict({
        '/Font': PdfDict({'/Helv': helvRef}),
      }),
    };
    for (final e in acroForm.entries.entries) {
      if (e.key == '/Fields' ||
          e.key == '/DR' ||
          e.key == '/DA' ||
          e.key == '/NeedAppearances') {
        continue;
      }
      newAcro[e.key] = reader.resolve(e.value) ?? e.value;
    }
    doc.setCatalogEntry('/AcroForm', doc.newObject(PdfDict(newAcro)));
  }

  final outName = outputSuffix.isNotEmpty
      ? '${_baseName(fileName)}-$outputSuffix.pdf'
      : '${_baseName(fileName)}.pdf';
  return FillFormResult(
    output: doc.save(outName),
    totalFields: totalFields,
    filledCount: filledCount,
    skippedReadOnly: skippedReadOnly,
    flattened: flatten,
  );
}

void _replaceAnnotRefsBySource(
  PdfDocument doc,
  PdfValue? srcAnnots,
  PdfDict pageDict,
  Map<int, PdfRef> replacements,
) {
  final srcItems = srcAnnots is PdfArray ? srcAnnots.items : const <PdfValue>[];
  final pageAnnots = doc.resolveWriterValue(pageDict['/Annots']);
  if (pageAnnots is! PdfArray) return;
  for (var i = 0; i < pageAnnots.items.length && i < srcItems.length; i++) {
    final srcItem = srcItems[i];
    if (srcItem is PdfRef && replacements.containsKey(srcItem.objNum)) {
      pageAnnots.items[i] = replacements[srcItem.objNum]!;
    }
  }
}

/// Escape characters outside printable ASCII (plus `#` and PDF delimiters)
/// using `#XX` hex escapes per PDF 1.7 §7.3.5.
String escapePdfName(String raw) {
  final out = StringBuffer();
  for (final b in utf8.encode(raw)) {
    final isSpecial = b < 0x21 ||
        b > 0x7E ||
        b == 0x23 || // #
        b == 0x25 || // %
        b == 0x28 || // (
        b == 0x29 || // )
        b == 0x2F || // /
        b == 0x3C || // <
        b == 0x3E || // >
        b == 0x5B || // [
        b == 0x5D || // ]
        b == 0x7B || // {
        b == 0x7D; // }
    if (isSpecial) {
      out.write('#${b.toRadixString(16).toUpperCase().padLeft(2, '0')}');
    } else {
      out.writeCharCode(b);
    }
  }
  return out.toString();
}

void _writeFieldValues({
  required PdfDocument doc,
  required PdfReader reader,
  required PdfDict target,
  required FormFieldType fType,
  required String text,
  required bool checked,
  required String checkboxOnName,
  required String radioValue,
  required List<String> options,
  required PdfRect? rect,
  required double fontSize,
  required bool multiline,
  required PdfRef helvRef,
}) {
  _writeWidgetValues(
    doc: doc,
    reader: reader,
    target: target,
    fType: fType,
    text: text,
    checked: checked,
    checkboxOnName: checkboxOnName,
    radioOnState: radioValue.isNotEmpty ? radioValue : 'Yes',
    radioSelected: radioValue.isNotEmpty,
    options: options,
    rect: rect,
    fontSize: fontSize,
    multiline: multiline,
    helvRef: helvRef,
  );
  switch (fType) {
    case FormFieldType.text:
    case FormFieldType.dropdown:
    case FormFieldType.optionlist:
      target.entries['/V'] = encodePdfText(text);
    case FormFieldType.checkbox:
      final escaped = escapePdfName(checkboxOnName);
      target.entries['/V'] = PdfName(checked ? escaped : 'Off');
      target.entries['/AS'] = PdfName(checked ? escaped : 'Off');
    case FormFieldType.radio:
      target.entries['/V'] = PdfName(
        radioValue.isNotEmpty ? escapePdfName(radioValue) : 'Off',
      );
  }
}

void _writeWidgetValues({
  required PdfDocument doc,
  required PdfReader reader,
  required PdfDict target,
  required FormFieldType fType,
  required String text,
  required bool checked,
  String? checkboxOnName,
  required String radioOnState,
  required bool radioSelected,
  required List<String> options,
  required PdfRect? rect,
  required double fontSize,
  required bool multiline,
  required PdfRef helvRef,
}) {
  if (rect == null) return;
  switch (fType) {
    case FormFieldType.text:
      final ap = _buildTextAppearance(
          doc, helvRef, '/Helv', rect, text, fontSize, multiline);
      target.entries['/AP'] = PdfDict({'/N': ap});
      target.entries['/DA'] = PdfString(
        '/Helv ${pdfNum(fontSize > 0 ? fontSize : 12)} Tf 0 g'.codeUnits,
      );
    case FormFieldType.dropdown:
    case FormFieldType.optionlist:
      final ap = _buildTextAppearance(
          doc, helvRef, '/Helv', rect, text, fontSize, false);
      target.entries['/AP'] = PdfDict({'/N': ap});
      if (options.isNotEmpty) {
        target.entries['/Opt'] = PdfArray(
          options.map((o) => encodePdfText(o)).toList(),
        );
      }
    case FormFieldType.checkbox:
      final onName = escapePdfName(
        checkboxOnName ?? _checkboxOnState(reader, target),
      );
      final yesAp = _buildToggleAppearance(doc, rect, true);
      final offAp = _buildToggleAppearance(doc, rect, false);
      target.entries['/AP'] = PdfDict({
        '/N': PdfDict({
          '/$onName': yesAp,
          '/Off': offAp,
        }),
      });
      target.entries['/AS'] = PdfName(checked ? onName : 'Off');
    case FormFieldType.radio:
      final escapedState = escapePdfName(radioOnState);
      final onAp = _buildToggleAppearance(doc, rect, true);
      final offAp = _buildToggleAppearance(doc, rect, false);
      target.entries['/AP'] = PdfDict({
        '/N': PdfDict({
          '/$escapedState': onAp,
          '/Off': offAp,
        }),
      });
      target.entries['/AS'] = PdfName(radioSelected ? escapedState : 'Off');
  }
}
