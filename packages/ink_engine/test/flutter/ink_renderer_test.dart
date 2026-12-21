// Renderer paint-level tests via flutter_test's `paints` matchers —
// deterministic across platforms (no golden files). Verifies highlighter
// alpha, per-point widths as strokeWidth, hex parsing, and layer routing.

import 'dart:ui' as ui;

import 'package:flutter_test/flutter_test.dart';
import 'package:ink_engine/ink_engine.dart';
import 'package:ink_engine/src/flutter/ink_renderer.dart';

const t = CanvasTransform(cssW: 100, cssH: 141.4, dpr: 2);

NoteStroke _stroke({
  InkToolKind kind = InkToolKind.pen,
  String color = '#2563EB',
  double widthFrac = 0.01,
  List<StrokePoint>? points,
  List<double>? widths,
}) =>
    NoteStroke(
      id: 's1',
      kind: kind,
      color: color,
      widthFrac: widthFrac,
      points: points ??
          const [
            StrokePoint(x: 0.1, y: 0.1),
            StrokePoint(x: 0.2, y: 0.2),
            StrokePoint(x: 0.3, y: 0.1),
          ],
      widths: widths,
    );

/// Recording canvas — renderStroke paints per-segment quadratic paths now,
/// which `paints` matchers can't assert (no drawPath predicate), so the
/// stroke tests inspect op + strokeWidth + color directly.
class _SpyCanvas implements ui.Canvas {
  final cmds = <Map<String, Object>>[];

  @override
  dynamic noSuchMethod(Invocation invocation) {
    final paint = invocation.positionalArguments.isNotEmpty &&
            invocation.positionalArguments.last is ui.Paint
        ? invocation.positionalArguments.last as ui.Paint
        : null;
    final color = paint?.color;
    cmds.add({
      'width': paint == null ? 0 : paint.strokeWidth,
      'color': color == null ? 0 : color.toARGB32(),
      'drawPath': invocation.memberName == #drawPath,
      'drawLine': invocation.memberName == #drawLine,
      'drawRect': invocation.memberName == #drawRect,
    });
    return null;
  }

  List<Map<String, Object>> where(String op) =>
      cmds.where((c) => c[op] == true).toList();
}

void main() {
  group('colorFromHex', () {
    test('parses 6-digit, 8-digit and bare hex; garbage falls back', () {
      expect(colorFromHex('#1f2937'), const ui.Color(0xFF1F2937));
      expect(colorFromHex('2563EB'), const ui.Color(0xFF2563EB));
      expect(colorFromHex('#80FF0000'), const ui.Color(0x80FF0000));
      expect(colorFromHex('#zzz'), const ui.Color(0xFF1F2937));
    });
  });

  group('fx/fy/widthPx', () {
    test('fractions map through css size and dpr', () {
      expect(fx(0.5, t), 100);
      expect(fy(0.5, t), 141.4);
      expect(widthPx(0.01, t), 2); // 0.01 * 100 * 2
      expect(widthPx(0.0001, t), 1); // min 1 device px
    });
  });

  group('renderStroke', () {
    test('single point draws a filled dot at half width', () {
      final stroke = _stroke(
        points: const [StrokePoint(x: 0.1, y: 0.1)],
        widthFrac: 0.1,
      );
      expectLater(
        (ui.Canvas c) => renderStroke(c, stroke, t),
        paints..circle(x: 20, y: 28.28, radius: 10), // 0.1*100*2 / 2 = 10
      );
    });

    test('per-point widths become per-segment strokeWidth', () {
      final stroke = _stroke(widths: const [0.004, 0.01, 0.02]);
      final c = _SpyCanvas();
      renderStroke(c, stroke, t);
      // 3 points → 2 quadratic segments + 1 tail line; widths[i] lands on
      // the segment ending at point i (widths[0] is the dot width, unused)
      expect(c.where('drawPath').map((m) => m['width']).toList(), [2, 4]);
      expect(c.where('drawLine').map((m) => m['width']).toList(), [4]);
    });

    test('missing widths fall back to the stroke base width', () {
      final stroke = _stroke(widths: null);
      final c = _SpyCanvas();
      renderStroke(c, stroke, t);
      expect(c.where('drawPath').map((m) => m['width']).toList(), [2, 2]);
      expect(c.where('drawLine').map((m) => m['width']).toList(), [2]);
    });

    test('highlighter strokes paint at 0.4 alpha', () {
      final stroke = _stroke(
          kind: InkToolKind.highlighter, color: '#000000', widths: const []);
      final c = _SpyCanvas();
      renderStroke(c, stroke, t);
      expect(
        c.cmds.map((m) => m['color']),
        everyElement(0x66000000),
      );
    });
  });

  group('layer routing', () {
    test('renderCommittedInk draws pen strokes + shapes, not highlighter',
        () {
      final pen = _stroke(color: '#111111');
      final hl = _stroke(kind: InkToolKind.highlighter, color: '#222222');
      final rect = const NoteShapeItem(
        id: 'r1',
        kind: ShapeKind.rect,
        x0: 0.1,
        y0: 0.1,
        x1: 0.2,
        y1: 0.2,
        color: '#333333',
        widthFrac: 0.01,
      );
      final c = _SpyCanvas();
      renderCommittedInk(c, [pen, hl], [rect], t);
      // pen stroke → quads + tail; highlighter stays off this layer
      final inkColors = c
          .where('drawPath')
          .map((m) => m['color'])
          .followedBy(c.where('drawLine').map((m) => m['color']))
          .toList();
      expect(inkColors, everyElement(0xFF111111));
      expect(inkColors.length, 3);
      final rects = c.where('drawRect');
      expect(rects.length, 1);
    });

    test('renderCommittedHighlight draws highlighter strokes only', () {
      final pen = _stroke(color: '#111111');
      final hl = _stroke(
          kind: InkToolKind.highlighter, color: '#000000', widths: const []);
      final c = _SpyCanvas();
      renderCommittedHighlight(c, [pen, hl], t);
      final colors = c
          .where('drawPath')
          .map((m) => m['color'])
          .followedBy(c.where('drawLine').map((m) => m['color']))
          .toList();
      // 3 points → 2 quads + tail, all at highlighter alpha
      expect(
        colors,
        everyElement(0x66000000),
      );
      expect(colors.length, 3);
    });
  });

  group('drawRuledLines', () {
    test('hairline slate lines at ~9mm spacing', () {
      expectLater(
        (ui.Canvas c) => drawRuledLines(c, 100, 141.4, 1),
        paints..line(color: const ui.Color(0xFFDDE3EC), strokeWidth: 1),
      );
    });
  });

  group('renderShape', () {
    test('line draws a stroke between endpoints', () {
      final shape = const NoteShapeItem(
        id: 'l1',
        kind: ShapeKind.line,
        x0: 0.1,
        y0: 0.1,
        x1: 0.3,
        y1: 0.2,
        color: '#000000',
        widthFrac: 0.01,
      );
      expectLater(
        (ui.Canvas c) => renderShape(c, shape, t),
        paints..line(),
      );
    });
  });

  group('recordPageThumb', () {
    test('records a picture sized to the page', () async {
      final page = NotePage(
        id: 'p1',
        notebookId: 'n1',
        order: 0,
        aspect: 1.4142,
        strokes: [_stroke()],
        texts: const [],
        shapes: const [],
        rev: 1,
        updatedAt: 0,
      );
      final picture = recordPageThumb(page, widthPx: 160);
      final image =
          await picture.toImage(160, (160 * 1.4142).ceil());
      expect(image.width, 160);
      image.dispose();
      picture.dispose();
    });
  });
}
