// Shared types for the ink engine. Platform-free: pure Dart, no dart:ui.

/// One ink sample: position in page fractions (0..1, top-left origin),
/// pressure 0..1, timestamp in ms (monotonic clock).
class InkSample implements StrokePointLike {
  /// fraction of page width (0..1)
  @override
  final double x;

  /// fraction of page height (0..1)
  @override
  final double y;

  /// pressure 0..1
  @override
  final double p;

  /// ms, monotonic clock
  final double t;

  /// Live segment width as a fraction of page width, captured while the
  /// stroke was drawn. Commit reuses it so pen-up is pixel-identical to the
  /// wet ink instead of re-deriving (thinner) widths.
  @override
  final double? wf;

  /// Constant samples make test fixtures cheap.
  const InkSample({
    required this.x,
    required this.y,
    required this.p,
    required this.t,
    this.wf,
  });
}

/// Minimal point contract accepted by the pure geometry helpers — works for
/// both live [InkSample]s and stored `StrokePoint`s.
abstract class StrokePointLike {
  /// fraction of page width (0..1)
  double get x;

  /// fraction of page height (0..1)
  double get y;

  /// pressure 0..1; null on records that predate pressure capture
  double? get p;

  /// live width fraction carried through smoothing (see [InkSample.wf]);
  /// null when the stroke was drawn without live width capture
  double? get wf;
}

/// Which ink a stroke renders as.
enum InkToolKind { pen, highlighter }

/// Top-level editor tool. `image` is an action, not a sticky mode: hosts
/// treat picking it as "open the image picker, keep the current tool".
enum NoteTool { pen, highlighter, eraser, select, text, shape, image }

/// Live tool settings while drawing.
class InkStyle {
  /// which ink the stroke renders as
  final InkToolKind kind;

  /// hex color
  final String color;

  /// base width as a fraction of page width
  final double widthFrac;

  /// Constant styles make test fixtures cheap.
  const InkStyle({
    required this.kind,
    required this.color,
    required this.widthFrac,
  });
}

/// Backing-store transform: fraction -> px. `fx(x) = x * cssW * dpr`.
class CanvasTransform {
  /// css width of the page (px)
  final double cssW;

  /// css height of the page (px)
  final double cssH;

  /// backing-store device pixel ratio
  final double dpr;

  /// Constant transforms make test fixtures cheap.
  const CanvasTransform({
    required this.cssW,
    required this.cssH,
    required this.dpr,
  });
}

/// Draft handed to the host on pointer-up: raw decimated samples. The host
/// runs the commit pipeline (simplify -> smooth -> per-point widths).
class StrokeDraft {
  /// raw decimated samples
  final List<InkSample> points;

  /// style the stroke was drawn with
  final InkStyle style;

  /// clock timestamps (audio-relative when recording, else wall time)
  final double t0Ms;
  final double t1Ms;

  /// Constant drafts make test fixtures cheap.
  const StrokeDraft({
    required this.points,
    required this.style,
    required this.t0Ms,
    required this.t1Ms,
  });
}
