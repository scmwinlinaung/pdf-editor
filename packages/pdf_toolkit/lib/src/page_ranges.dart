/// Page-range expression parsing, an exact port of the website's
/// `core/ranges.ts`.
library;

class RangeParseResult {
  /// zero-based page indices, in the order given
  final List<int> pages;

  /// non-null when the expression is invalid
  final String? error;
  const RangeParseResult(this.pages, [this.error]);

  bool get hasError => error != null;
}

/// Parse a page-range expression like "1-3,5,8-10" into zero-based indices.
/// Negative or reversed ranges are invalid; "all" (or empty) selects every page.
RangeParseResult parsePageRanges(String input, int pageCount) {
  final trimmed = input.trim().toLowerCase();
  if (trimmed.isEmpty || trimmed == 'all') {
    return RangeParseResult(List.generate(pageCount, (i) => i));
  }
  final pages = <int>[];
  for (final part in trimmed.split(',')) {
    final seg = part.trim();
    if (seg.isEmpty) continue;
    final m = RegExp(r'^(\d+)(?:\s*-\s*(\d+))?$').firstMatch(seg);
    if (m == null) {
      return RangeParseResult(const [], '"$seg" is not a valid page or range');
    }
    final start = int.parse(m.group(1)!);
    final end = m.group(2) != null ? int.parse(m.group(2)!) : start;
    if (start < 1 || end < 1 || start > pageCount || end > pageCount) {
      return RangeParseResult(const [],
          'Pages $seg are out of range (document has $pageCount pages)');
    }
    if (end < start) {
      return RangeParseResult(
          const [], 'Range "$seg" is reversed — use e.g. 3-6');
    }
    for (var p = start; p <= end; p++) {
      pages.add(p - 1);
    }
  }
  if (pages.isEmpty) {
    return const RangeParseResult([], 'Enter at least one page');
  }
  return RangeParseResult(pages);
}
