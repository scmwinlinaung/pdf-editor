// Pure shape geometry helpers.

/// Normalized top-left origin rectangle (fractions or px, caller decides).
class NoteRect {
  /// left edge
  final double x;

  /// top edge
  final double y;

  /// width
  final double w;

  /// height
  final double h;

  /// Constant rects make test fixtures cheap.
  const NoteRect(
      {required this.x, required this.y, required this.w, required this.h});
}

/// Normalize drag-anywhere coords into a top-left origin rect.
NoteRect normalizeRect(double x0, double y0, double x1, double y1) => NoteRect(
      x: x0 < x1 ? x0 : x1,
      y: y0 < y1 ? y0 : y1,
      w: (x1 - x0).abs(),
      h: (y1 - y0).abs(),
    );

/// Degenerate drags (accidental taps) don't become shapes.
bool isShapeDrag(double x0, double y0, double x1, double y1,
    {double minPx = 8, double cssW = 1000}) {
  final dx = (x1 - x0) * cssW;
  final dy = (y1 - y0) * cssW;
  return (dx * dx + dy * dy) >= minPx * minPx;
}
