// ImageOverlay — selection chrome for a placed image: bounding box, drag the
// body to move, drag a corner to resize (aspect-locked — core/image does all
// the math), floating delete button. The overlay fills the page Stack (only
// the box/handles/pill absorb events), so every pointer position converts to
// page fractions through one origin: the overlay's own render box.

import 'package:flutter/widgets.dart';

import '../image.dart';
import '../model.dart';
import 'theme_data.dart';

/// Selection chrome for [item]; visible only under the select tool.
class ImageOverlay extends StatefulWidget {
  const ImageOverlay({
    required this.item,
    required this.cssW,
    required this.cssH,
    required this.onEditStart,
    required this.onUpdateImage,
    required this.onDeleteImage,
    super.key,
  });

  final NoteImageItem item;
  final double cssW;
  final double cssH;

  /// snapshot the page for undo — once per edit gesture, before the first
  /// change
  final VoidCallback onEditStart;

  /// live replacement during a drag (host applies with snapshotUndo:false)
  final ValueChanged<NoteImageItem> onUpdateImage;
  final VoidCallback onDeleteImage;

  @override
  State<ImageOverlay> createState() => _ImageOverlayState();
}

enum _DragKind { move, nw, ne, sw, se }

class _Drag {
  final _DragKind kind;
  final double startXF;
  final double startYF;
  final NoteImageItem item;
  bool started; // gates the one-shot undo snapshot

  _Drag(this.kind, this.startXF, this.startYF, this.item) : started = false;
}

class _ImageOverlayState extends State<ImageOverlay> {
  _Drag? _drag;

  double get _pageAspect => widget.cssH > 0 ? widget.cssH / widget.cssW : 1;

  double get _hFrac => imageHFrac(widget.item, _pageAspect);

  /// pointer position as page fractions — the overlay's render box IS the
  /// page box (Positioned.fill in the page Stack)
  (double, double)? _frac(Offset global) {
    final box = context.findRenderObject();
    if (box is! RenderBox || !box.attached || !box.hasSize) return null;
    final origin = box.localToGlobal(Offset.zero);
    return (
      ((global.dx - origin.dx) / widget.cssW).clamp(0.0, 1.0),
      ((global.dy - origin.dy) / widget.cssH).clamp(0.0, 1.0),
    );
  }

  void _begin(_DragKind kind, PointerDownEvent e) {
    final p = _frac(e.position);
    if (p == null) return;
    _drag = _Drag(kind, p.$1, p.$2, widget.item);
  }

  void _move(PointerMoveEvent e) {
    final d = _drag;
    if (d == null) return;
    final p = _frac(e.position);
    if (p == null) return;
    final (pXF, pYF) = p;
    if (!d.started &&
        (pXF - d.startXF).abs() < 0.001 &&
        (pYF - d.startYF).abs() < 0.001) {
      return;
    }
    if (!d.started) {
      d.started = true;
      widget.onEditStart();
    }
    final next = d.kind == _DragKind.move
        ? moveImageFrac(d.item, pXF - d.startXF, pYF - d.startYF, _pageAspect)
        : resizeImageCornerFrac(d.item, ImageCorner.values.byName(d.kind.name),
            pXF, pYF, _pageAspect);
    widget.onUpdateImage(next);
  }

  void _end(PointerEvent e) => _drag = null;

  @override
  Widget build(BuildContext context) {
    final accent = InkEditorThemeScope.of(context).accent;
    final item = widget.item;
    return Positioned.fill(
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          // bounding box — body drag = move
          Positioned(
            left: item.x * widget.cssW,
            top: item.y * widget.cssH,
            width: item.wFrac * widget.cssW,
            height: _hFrac * widget.cssH,
            child: Listener(
              behavior: HitTestBehavior.opaque,
              onPointerDown: (e) => _begin(_DragKind.move, e),
              onPointerMove: _move,
              onPointerUp: _end,
              onPointerCancel: _end,
              child: DecoratedBox(
                decoration: BoxDecoration(
                  border: Border.all(color: accent, width: 1.5),
                  boxShadow: [
                    BoxShadow(
                      color: accent.withAlpha((0.35 * 255).round()),
                      blurRadius: 0,
                      spreadRadius: 1,
                    ),
                  ],
                ),
              ),
            ),
          ),
          // delete pill — floats above-right of the image's top-right corner.
          // A sibling of the box (not its child): Stack hit-testing never
          // reaches children outside the stack bounds, and the pill sits
          // outside the image box on purpose.
          Positioned(
            left: (item.x + item.wFrac) * widget.cssW,
            top: item.y * widget.cssH,
            child: FractionalTranslation(
              translation: const Offset(0.2, -1.5),
              child: Listener(
                onPointerDown: (e) {}, // swallow — don't move the image
                child: GestureDetector(
                  onTap: widget.onDeleteImage,
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                        horizontal: 12, vertical: 6),
                    decoration: BoxDecoration(
                      color: const Color(0xFFE11D48),
                      borderRadius: BorderRadius.circular(999),
                      boxShadow: const [
                        BoxShadow(blurRadius: 8, color: Color(0x33000000)),
                      ],
                    ),
                    child: const Text(
                      'Delete',
                      style: TextStyle(
                        color: Color(0xFFFFFFFF),
                        fontSize: 12,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
          // corner handles — aspect-locked resize
          for (final corner in ImageCorner.values) _handle(corner, accent),
        ],
      ),
    );
  }

  Widget _handle(ImageCorner corner, Color accent) {
    final item = widget.item;
    final left = (corner == ImageCorner.nw || corner == ImageCorner.sw
            ? item.x
            : item.x + item.wFrac) *
        widget.cssW;
    final top = (corner == ImageCorner.nw || corner == ImageCorner.ne
            ? item.y
            : item.y + _hFrac) *
        widget.cssH;
    final kind = _DragKind.values.byName(corner.name);
    return Positioned(
      left: left,
      top: top,
      child: FractionalTranslation(
        translation: const Offset(-0.5, -0.5),
        child: Listener(
          behavior: HitTestBehavior.opaque,
          onPointerDown: (e) => _begin(kind, e),
          onPointerMove: _move,
          onPointerUp: _end,
          onPointerCancel: _end,
          child: Container(
            width: 22,
            height: 22,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: accent,
              border: Border.all(color: const Color(0xFFFFFFFF), width: 2),
              boxShadow: const [
                BoxShadow(blurRadius: 3, color: Color(0x4D000000)),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
