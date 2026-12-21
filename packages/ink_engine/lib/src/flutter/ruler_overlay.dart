// RulerOverlay — the physical-ruler straightedge: white body with tick marks
// and unit numbers hanging from the ticked (top) drawing edge. Drag the body
// to move, drag the knob to rotate (snaps within 3° of 45° multiples), drag
// an end handle to resize the length, drag the top grip to resize thickness.
// All clamping math lives in core/ruler; every change emits a FRESH
// RulerState (copy-then-replace). Drags track ABSOLUTE global positions from
// gesture start (web parity) — GestureDetector inside Transform.rotate
// reports rotated local deltas, so only globals are safe.

import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/widgets.dart';

import '../ruler.dart';
import 'theme_data.dart';

enum _DragKind { move, rotate, len, thick }

class _Drag {
  final _DragKind kind;
  final RulerState ruler; // gesture-start copy — deltas are anchored to it
  final Offset startPx; // pointer position in page px at gesture start

  _Drag(this.kind, this.ruler, this.startPx);
}

/// The straightedge overlay for [ruler]; positioned by the page Stack.
class RulerOverlay extends StatefulWidget {
  const RulerOverlay({
    required this.ruler,
    required this.cssW,
    required this.cssH,
    required this.viewportW,
    required this.viewportH,
    required this.onRulerChange,
    super.key,
  });

  final RulerState ruler;
  final double cssW;
  final double cssH;

  /// viewport size for the thickness clamp
  final double viewportW;
  final double viewportH;

  /// every drag delta
  final ValueChanged<RulerState> onRulerChange;

  @override
  State<RulerOverlay> createState() => _RulerOverlayState();
}

class _RulerOverlayState extends State<RulerOverlay> {
  _Drag? _drag;

  RulerState get _ruler => widget.ruler;

  /// thickness is ambient until the user drags the top grip — the explicit
  /// barHPx then rides the state
  double get _barH => _ruler.barHPx ?? rulerBarHPx;

  /// page-box top-left on screen (the overlay's render box IS the page box)
  Offset? _pageOrigin() {
    final box = context.findRenderObject();
    if (box is! RenderBox || !box.attached || !box.hasSize) return null;
    return box.localToGlobal(Offset.zero);
  }

  /// pointer position as page px (ruler math's natural unit)
  Offset? _pagePx(Offset global) {
    final origin = _pageOrigin();
    if (origin == null) return null;
    return global - origin;
  }

  void _begin(_DragKind kind, Offset global) {
    final px = _pagePx(global);
    if (px == null) return;
    // fresh copy per gesture — mutations below replace, never edit in place
    _drag = _Drag(
      kind,
      RulerState(
        xF: _ruler.xF,
        yF: _ruler.yF,
        angle: _ruler.angle,
        lenFrac: _ruler.lenFrac,
        barHPx: _ruler.barHPx,
      ),
      px,
    );
  }

  void _onGlobal(Offset global) {
    final d = _drag;
    if (d == null) return;
    final px = _pagePx(global);
    if (px == null) return;
    switch (d.kind) {
      case _DragKind.move:
        // drop barHPx — thickness stays ambient unless the user grips it
        widget.onRulerChange(RulerState(
          xF: (d.ruler.xF + (px.dx - d.startPx.dx) / widget.cssW)
              .clamp(0.0, 1.0),
          yF: (d.ruler.yF + (px.dy - d.startPx.dy) / widget.cssH)
              .clamp(0.0, 1.0),
          angle: d.ruler.angle,
          lenFrac: d.ruler.lenFrac,
        ));
      case _DragKind.rotate:
        // about the drag-start copy's center, in page px — true angle
        final cx = d.ruler.xF * widget.cssW;
        final cy = d.ruler.yF * widget.cssH;
        // drop barHPx — a rotate drag must not freeze ambient thickness
        widget.onRulerChange(RulerState(
          xF: d.ruler.xF,
          yF: d.ruler.yF,
          angle: snapAngle(math.atan2(px.dy - cy, px.dx - cx)),
          lenFrac: d.ruler.lenFrac,
        ));
      case _DragKind.len:
        // strip barHPx — a length drag must not freeze ambient thickness
        widget.onRulerChange(RulerState(
          xF: d.ruler.xF,
          yF: d.ruler.yF,
          angle: d.ruler.angle,
          lenFrac: resizeLenFrac(
            d.ruler,
            FracPoint(xF: px.dx / widget.cssW, yF: px.dy / widget.cssH),
            widget.cssW,
            widget.cssH,
          ),
        ));
      case _DragKind.thick:
        widget.onRulerChange(RulerState(
          xF: d.ruler.xF,
          yF: d.ruler.yF,
          angle: d.ruler.angle,
          lenFrac: d.ruler.lenFrac,
          barHPx: resizeBarHPx(
            d.ruler,
            FracPoint(xF: px.dx / widget.cssW, yF: px.dy / widget.cssH),
            widget.cssW,
            widget.cssH,
            widget.viewportW,
            widget.viewportH,
          ),
        ));
    }
  }

  void _onStart(DragStartDetails d, _DragKind kind) =>
      _begin(kind, d.globalPosition);

  void _onUpdate(DragUpdateDetails d) => _onGlobal(d.globalPosition);

  void _onEnd(DragEndDetails d) => _drag = null;

  @override
  Widget build(BuildContext context) {
    final lenPx = _ruler.lenFrac * widget.cssW;
    final barH = _barH;
    final k = barH / rulerBarHPx;
    final ticks = rulerTicks(lenPx, barH);
    // the overlay fills the page Stack so its render box IS the page box —
    // every drag position converts to page px through that single origin
    return Positioned.fill(
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          Positioned(
            // the bar hangs from its center point, rotated about it (CSS parity)
            left: _ruler.xF * widget.cssW - lenPx / 2,
            top: _ruler.yF * widget.cssH - barH / 2,
            width: lenPx,
            height: barH,
            child: Transform.rotate(
              angle: _ruler.angle,
              alignment: Alignment.center,
              child: Stack(
                clipBehavior: Clip.none,
                children: [
                  // body — white bar, drag = move
                  Positioned.fill(
                    child: GestureDetector(
                      behavior: HitTestBehavior.opaque,
                      onPanStart: (d) => _onStart(d, _DragKind.move),
                      onPanUpdate: _onUpdate,
                      onPanEnd: _onEnd,
                      child: Container(
                        decoration: BoxDecoration(
                          color: const ui.Color(
                              0xF0FFFFFF), // rgba(255,255,255,.94)
                          border: Border.all(color: const ui.Color(0xFFCBD5E1)),
                          borderRadius: BorderRadius.circular(8),
                          boxShadow: const [
                            BoxShadow(
                                blurRadius: 3,
                                offset: Offset(0, 1),
                                color: ui.Color(0x2E0F172A)),
                            BoxShadow(
                                blurRadius: 14,
                                offset: Offset(0, 4),
                                color: ui.Color(0x1F0F172A)),
                          ],
                        ),
                        child: CustomPaint(
                          painter: _RulerTicksPainter(ticks: ticks, k: k),
                        ),
                      ),
                    ),
                  ),
                  // thickness grip — top-center tab, drag perpendicular to the bar
                  Positioned(
                    left: lenPx / 2 - 17,
                    top: -9,
                    child: _Grip(
                      kind: _DragKind.thick,
                      onStart: _onStart,
                      onUpdate: _onUpdate,
                      onEnd: _onEnd,
                      width: 34,
                      height: 16,
                      child: Container(
                        decoration: BoxDecoration(
                          color: const ui.Color(0xFFF8FAFC),
                          border: Border.all(color: const ui.Color(0xFFCBD5E1)),
                          borderRadius: BorderRadius.circular(4),
                          boxShadow: const [
                            BoxShadow(
                                blurRadius: 2, color: ui.Color(0x330F172A)),
                          ],
                        ),
                        padding: const EdgeInsets.symmetric(vertical: 4),
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            for (var i = 0; i < 2; i++)
                              Container(
                                width: 22,
                                height: 1.5,
                                decoration: BoxDecoration(
                                  color: const ui.Color(0xFF94A3B8),
                                  borderRadius: BorderRadius.circular(2),
                                ),
                              ),
                          ],
                        ),
                      ),
                    ),
                  ),
                  // length handles — both ends, center stays fixed
                  for (final left in const [true, false])
                    Positioned(
                      left: left ? -11 : null,
                      right: left ? null : -11,
                      top: barH / 2 - 10,
                      child: _Grip(
                        kind: _DragKind.len,
                        onStart: _onStart,
                        onUpdate: _onUpdate,
                        onEnd: _onEnd,
                        width: 20,
                        height: 20,
                        child: Container(
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            color: const ui.Color(0xFF475569),
                            border: Border.all(
                                color: const ui.Color(0xFFFFFFFF), width: 2),
                            boxShadow: const [
                              BoxShadow(
                                  blurRadius: 3, color: ui.Color(0x4D000000)),
                            ],
                          ),
                        ),
                      ),
                    ),
                  // rotate knob — top-right corner
                  Positioned(
                    right: -10,
                    top: -10,
                    child: _Grip(
                      kind: _DragKind.rotate,
                      onStart: _onStart,
                      onUpdate: _onUpdate,
                      onEnd: _onEnd,
                      width: 24,
                      height: 24,
                      child: Container(
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: InkEditorThemeScope.of(context).accent,
                          border: Border.all(
                              color: const ui.Color(0xFFFFFFFF), width: 2),
                          boxShadow: const [
                            BoxShadow(
                                blurRadius: 3, color: ui.Color(0x4D000000)),
                          ],
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Shared interactive grab point (thickness tab / length ends / rotate knob).
class _Grip extends StatelessWidget {
  const _Grip({
    required this.kind,
    required this.onStart,
    required this.onUpdate,
    required this.onEnd,
    required this.width,
    required this.height,
    required this.child,
  });

  final _DragKind kind;
  final void Function(DragStartDetails, _DragKind) onStart;
  final void Function(DragUpdateDetails) onUpdate;
  final void Function(DragEndDetails) onEnd;
  final double width;
  final double height;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onPanStart: (d) => onStart(d, kind),
      onPanUpdate: onUpdate,
      onPanEnd: onEnd,
      child: SizedBox(width: width, height: height, child: child),
    );
  }
}

/// Steel drawing edge + tick marks + unit numbers hanging from the top.
class _RulerTicksPainter extends CustomPainter {
  _RulerTicksPainter({required this.ticks, required this.k});

  final List<RulerTick> ticks;
  final double k;

  @override
  void paint(ui.Canvas canvas, ui.Size size) {
    // steel edge along the ticked top (inset 1px like the web)
    canvas.drawLine(
      ui.Offset(1, 1),
      ui.Offset(size.width - 1, 1),
      ui.Paint()
        ..color = const ui.Color(0xB364748B) // slate-500/70
        ..strokeWidth = 2,
    );
    for (final t in ticks) {
      canvas.drawLine(
        ui.Offset(t.x, 1),
        ui.Offset(t.x, 1 + t.len),
        ui.Paint()
          ..color = const ui.Color(0xFF0F172A)
          ..strokeWidth = t.label != null ? 1.2 : 1,
      );
    }
    for (final t in ticks) {
      final label = t.label;
      if (label == null) continue;
      final tp = TextPainter(
        text: TextSpan(
          text: label,
          style: TextStyle(
            fontSize: 9.5 * k,
            color: const ui.Color(0xFF334155),
            fontFamily: 'sans-serif',
          ),
        ),
        textDirection: TextDirection.ltr,
      )..layout();
      tp.paint(canvas, ui.Offset(t.x + 3, 24 * k));
    }
  }

  @override
  bool shouldRepaint(_RulerTicksPainter oldDelegate) =>
      oldDelegate.ticks.length != ticks.length || oldDelegate.k != k;
}
