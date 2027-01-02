/// [PdfDocument]: an in-memory PDF assembled from pages of one or more
/// source documents, or built from scratch. Pages can receive extra content
/// streams (text stamps) whose resources are merged under Tk-prefixed names
/// that can't collide with the pages' own (/TkF1, /TkGS1, /TkIm1).
library;

import 'dart:typed_data';

import 'content.dart';
import 'fonts.dart' show encodeWinAnsi;
import 'image.dart';
import 'objects.dart';
import 'reader.dart';
import 'writer.dart';

/// One page slot: either copied from a source reader or built from scratch.
/// Extra content/resources are applied at [save] time.
sealed class _PageSlot {
  /// ops appended to the page's content streams, in order
  final List<String> extraOps = [];

  /// resource tree entries to merge in: `{'/Font': {'/TkF1': ref}}`
  final Map<String, Map<String, PdfValue>> extraResources = {};
}

class _SourcePage extends _PageSlot {
  final PageInfo info;
  final int rotateDelta;
  _SourcePage(this.info, this.rotateDelta);
}

class _RawPage extends _PageSlot {
  final PdfDict dict;
  _RawPage(this.dict);
}

final class PdfDocument {
  final PdfWriter _writer;
  final List<_PageSlot> _pages = [];
  final List<PdfReader> _readers = [];
  final Map<PdfReader, List<PageInfo>> _pageCache = {};
  final Map<String, PdfValue> _catalogExtras = {};
  final Map<int, List<void Function(PdfDict pageDict, PdfRef pageRef)>>
      _pageDictHooks = {};

  /// A new empty document.
  PdfDocument() : _writer = PdfWriter();

  /// Parse [bytes]; every page of the document becomes a page of this one.
  factory PdfDocument.open(List<int> bytes) {
    final doc = PdfDocument();
    doc.appendDocument(bytes);
    return doc;
  }

  PdfReader _readerFor(List<int> bytes) {
    for (final reader in _readers) {
      if (identical(reader.bytes, bytes)) return reader;
    }
    final reader = PdfReader(Uint8List.fromList(bytes));
    _readers.add(reader);
    _pageCache[reader] = reader.pages();
    return reader;
  }

  /// Append every page of [bytes], in order.
  void appendDocument(List<int> bytes) {
    final infos = _pageCache[_readerFor(bytes)]!;
    for (final info in infos) {
      _pages.add(_SourcePage(info, 0));
    }
  }

  /// Append one page of [bytes] (0-based [pageIndex]) with an optional
  /// [rotateDelta] (0/90/180/270) applied on top of its original rotation.
  void appendPage(List<int> bytes, int pageIndex, {int rotateDelta = 0}) {
    final infos = _pageCache[_readerFor(bytes)]!;
    if (pageIndex < 0 || pageIndex >= infos.length) {
      throw ArgumentError(
          'Page ${pageIndex + 1} is out of range (${infos.length} pages)');
    }
    _pages.add(_SourcePage(infos[pageIndex], rotateDelta));
  }

  /// Add a brand-new page built from scratch. [content] must reference
  /// objects created by this document ([addImage], [addContentStream]).
  void addPage({
    required double width,
    required double height,
    required PdfRef content,
    Map<String, PdfValue> resources = const {},
  }) {
    final dict = PdfDict({
      '/Type': const PdfName('Page'),
      '/MediaBox': PdfArray([
        const PdfNum(0),
        const PdfNum(0),
        PdfNum(width),
        PdfNum(height),
      ]),
      '/Resources': PdfDict(resources),
      '/Contents': content,
      '/Rotate': const PdfNum(0),
    });
    _pages.add(_RawPage(dict));
  }

  /// Embed JPEG bytes as a DCTDecode image XObject.
  PdfRef addImage(List<int> jpegBytes) =>
      embedJpeg(_writer, Uint8List.fromList(jpegBytes));

  /// Add [ops] (content-stream text) as a new stream object.
  PdfRef addContentStream(String ops) =>
      _writer.addStream(const PdfDict({}), Uint8List.fromList(ops.codeUnits));

  /// Add a raw stream object with custom dictionary entries (e.g. Form XObjects
  /// or appearance streams). `/Length` is stamped at write time.
  PdfRef addRawStream(PdfDict dict, List<int> bytes) =>
      _writer.addStream(dict, Uint8List.fromList(bytes));

  /// Add any value as a new object (font dicts, ExtGStates, …).
  PdfRef newObject(PdfValue v) => _writer.add(v);

  /// Attach an extra entry to the saved document's `/Catalog` dictionary
  /// (for example `/AcroForm` when preserving or rewriting interactive forms).
  void setCatalogEntry(String key, PdfValue value) {
    _catalogExtras[key] = value;
  }

  /// Update a page's dictionary after [save] or during page mutation by
  /// attaching a callback that runs right after all pages are materialized.
  void updatePageDict(
      int index, void Function(PdfDict pageDict, PdfRef pageRef) fn) {
    _pageDictHooks.putIfAbsent(index, () => []).add(fn);
  }

  /// Number of pages currently in the document.
  int get pageCount => _pages.length;

  /// MediaBox (x, y, width, height) of page [index] — the unrotated box,
  /// matching pdf-lib's `getSize()`.
  ({double x, double y, double width, double height}) pageBox(int index) {
    final slot = _pages[index];
    return switch (slot) {
      final _SourcePage s => s.info.mediaBox(),
      final _RawPage r => _rawBox(r.dict),
    };
  }

  /// Resolve a direct or indirect [PdfValue] owned by this document's writer
  /// (for use inside [updatePageDict] callbacks where references have already
  /// been renumbered into writer space).
  PdfValue? resolveWriterValue(PdfValue? value) =>
      value is PdfRef ? _writer.own(value) : value;

  /// Effective rotation of page [index]: `((original + delta) % 360 + 360) % 360`.
  int pageRotation(int index) {
    final slot = _pages[index];
    final (base, delta) = switch (slot) {
      final _SourcePage s => (s.info.rotation(), s.rotateDelta),
      final _RawPage r => (r.dict.num('/Rotate')?.asInt ?? 0, 0),
    };
    return ((base + delta) % 360 + 360) % 360;
  }

  /// Append a content stream to page [index], merging [resources] into the
  /// page's resource tree (e.g. `{'/Font': {'/TkF1': fontRef}}`).
  void stampPageContent(
      int index, String ops, Map<String, Map<String, PdfValue>> resources) {
    final slot = _pages[index];
    slot.extraOps.add(ops);
    resources.forEach((tree, entries) {
      slot.extraResources.putIfAbsent(tree, () => {}).addAll(entries);
    });
  }

  /// Materialize every page (copy, apply extras) and serialize. The document
  /// should not be modified after saving.
  ({String name, Uint8List bytes}) save([String name = 'output.pdf']) {
    final pageRefs = <PdfRef>[];
    for (final slot in _pages) {
      switch (slot) {
        case final _SourcePage s:
          final copied =
              _writer.copyPageInfo(s.info, rotateDelta: s.rotateDelta);
          if (s.extraOps.isNotEmpty) _applyExtras(copied.dict, s);
          pageRefs.add(copied.ref);
        case final _RawPage r:
          if (r.extraOps.isNotEmpty) _applyExtras(r.dict, r);
          pageRefs.add(_writer.add(r.dict));
      }
    }

    _pageDictHooks.forEach((idx, hooks) {
      if (idx < 0 || idx >= _pages.length) return;
      final ref = pageRefs[idx];
      final dict = _writer.own(ref);
      if (dict is PdfDict) {
        for (final h in hooks) {
          h(dict, ref);
        }
      }
    });

    final pagesRoot = _writer.add(PdfDict({
      '/Type': const PdfName('Pages'),
      '/Kids': PdfArray(pageRefs),
      '/Count': PdfNum(pageRefs.length),
    }));
    final catalog = _writer.add(PdfDict({
      '/Type': const PdfName('Catalog'),
      '/Pages': pagesRoot,
      ..._catalogExtras,
    }));
    return (name: name, bytes: _writer.build(root: catalog));
  }

  void _applyExtras(PdfDict pageDict, _PageSlot slot) {
    // resources: materialize as a direct (writable) dict and merge each tree
    final resources = _writableResources(pageDict);
    slot.extraResources.forEach((tree, entries) {
      final sub = switch (resources[tree]) {
        final PdfDict d => d,
        _ => PdfDict({}),
      };
      entries.forEach((k, v) => sub.entries[k] = v);
      resources.entries[tree] = sub;
    });
    pageDict.entries['/Resources'] = resources;

    // contents: append the extra ops as a new stream
    final contentRef = addContentStream(slot.extraOps.join());
    final existing = pageDict['/Contents'];
    if (existing == null) {
      pageDict.entries['/Contents'] = contentRef;
    } else if (existing is PdfArray) {
      existing.items.add(contentRef);
    } else {
      pageDict.entries['/Contents'] = PdfArray([existing, contentRef]);
    }
  }

  PdfDict _writableResources(PdfDict pageDict) {
    final v = pageDict['/Resources'];
    if (v is PdfDict) return v;
    if (v is PdfRef) {
      final own = _writer.own(v);
      if (own is PdfDict) return own;
    }
    final fresh = PdfDict({});
    pageDict.entries['/Resources'] = fresh;
    return fresh;
  }

  /// Convenience: text-stamp ops with WinAnsi encoding applied.
  String textOps({
    required double x,
    required double y,
    required double fontSize,
    required String text,
    required ({double r, double g, double b}) color,
    String? gsName,
    double angleDeg = 0,
  }) =>
      textStampOps(
        x: x,
        y: y,
        fontSize: fontSize,
        encodedText: encodeWinAnsi(text),
        color: color,
        gsName: gsName,
        angleDeg: angleDeg,
      );
}

({double x, double y, double width, double height}) _rawBox(PdfDict dict) {
  final box = dict.array('/MediaBox');
  if (box != null && box.items.length >= 4) {
    final n = box.items.map((v) => v is PdfNum ? v.asDouble : 0.0).toList();
    return (x: n[0], y: n[1], width: n[2] - n[0], height: n[3] - n[1]);
  }
  return (x: 0, y: 0, width: 612, height: 792);
}
