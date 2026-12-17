import 'dart:math' as math;
import 'dart:typed_data';

import 'package:test/test.dart';
import 'package:ink_engine/ink_engine.dart';

NoteStroke _stroke(
  List<List<double>> pts, {
  String id = 's',
  List<double>? widths,
  double widthFrac = 0.004,
  InkKind kind = InkToolKind.pen,
}) =>
    NoteStroke(
      id: id,
      kind: kind,
      color: '#000000',
      widthFrac: widthFrac,
      points: [
        for (final p in pts)
          StrokePoint(x: p[0], y: p[1], p: p.length > 2 ? p[2] : null),
      ],
      widths: widths,
    );

void main() {
  group('smoothing', () {
    test('decimate keeps first sample and drops near-duplicates', () {
      final samples = [
        const InkSample(x: 0, y: 0, p: 0.5, t: 0),
        const InkSample(x: 0.0005, y: 0, p: 0.5, t: 1), // 0.5 virtual px
        const InkSample(x: 0.01, y: 0, p: 0.5, t: 2), // 10 virtual px
      ];
      final out = decimate(samples, 2, 1);
      expect(out.length, 2);
      expect(out.first.x, 0);
      expect(out.last.x, 0.01);
    });

    test('rdpSimplify never drops endpoints', () {
      final pts = [
        const StrokePoint(x: 0, y: 0),
        const StrokePoint(x: 0.5, y: 0),
        const StrokePoint(x: 1, y: 0),
      ];
      final out = rdpSimplify(pts, 1, 1);
      expect(out.first.x, 0);
      expect(out.last.x, 1);
    });

    test('rdpSimplify collapses a straight run to endpoints', () {
      final pts = [
        for (var i = 0; i <= 10; i++) StrokePoint(x: i / 10, y: 0),
      ];
      expect(rdpSimplify(pts, 1, 1).length, 2);
    });

    test('chaikinSmooth keeps endpoints and grows the point count', () {
      final pts = [
        const StrokePoint(x: 0, y: 0, p: 0.5),
        const StrokePoint(x: 0.5, y: 0.5, p: 0.5),
        const StrokePoint(x: 1, y: 1, p: 0.5),
      ];
      final out = chaikinSmooth(pts, 1);
      expect(out.first.x, 0);
      expect(out.first.y, 0);
      expect(out.last.x, 1);
      expect(out.last.y, 1);
      expect(out.length, 2 * (pts.length - 1) + 2);
    });

    test('strokeLengthPx is aspect-corrected', () {
      final horiz = [
        const StrokePoint(x: 0, y: 0),
        const StrokePoint(x: 0.1, y: 0),
      ];
      expect(strokeLengthPx(horiz, 1), 100);
      expect(strokeLengthPx(horiz, 2), 100); // horizontal is unaffected
      final vert = [
        const StrokePoint(x: 0, y: 0),
        const StrokePoint(x: 0, y: 0.1),
      ];
      expect(strokeLengthPx(vert, 2), 200);
    });
  });

  group('width', () {
    test('non-pen pointers get constant 0.5 pressure', () {
      expect(effectivePressure(0.9, 'mouse'), 0.5);
      expect(effectivePressure(0.9, 'touch'), 0.5);
    });

    test('pen pressure is clamped and floored', () {
      expect(effectivePressure(0, 'pen'), 0.35);
      expect(effectivePressure(5, 'pen'), 1.0);
      expect(effectivePressure(0.5, 'pen'), 0.5);
    });

    test('highlighter is a constant 4.5x width', () {
      expect(
        segmentWidthPx(const SegmentWidthOpts(
          baseWidthPx: 10,
          pressure: 1,
          speedPxPerMs: 0,
          prevPx: 0,
          kind: InkToolKind.highlighter,
        )),
        45,
      );
    });

    test('pen width follows the pressure response curve', () {
      expect(
        segmentWidthPx(const SegmentWidthOpts(
          baseWidthPx: 10,
          pressure: 1,
          speedPxPerMs: 0,
          prevPx: 0,
          kind: InkToolKind.pen,
        )),
        closeTo(14.95, 1e-9),
      ); // 10 * 1.3 * 1.15 (zero-speed taper)
    });

    test('strokeWidthsPx returns one width per sample', () {
      final ws = strokeWidthsPx(
        [const WidthPoint(1), const WidthPoint(1)],
        10,
        InkToolKind.pen,
      );
      expect(ws.length, 2);
      expect(ws[0], closeTo(ws[1], 1e-9)); // steady state
    });
  });

  group('predict', () {
    test('needs at least two samples', () {
      expect(
          predictPoint(const [InkSample(x: 0, y: 0, p: 1, t: 0)], 10), isNull);
    });

    test('refuses stale input', () {
      final s = [
        const InkSample(x: 0, y: 0, p: 1, t: 0),
        const InkSample(x: 0.1, y: 0, p: 1, t: 10),
      ];
      expect(predictPoint(s, 200), isNull);
    });

    test('extrapolates along the velocity', () {
      final s = [
        const InkSample(x: 0, y: 0, p: 1, t: 0),
        const InkSample(x: 0.1, y: 0, p: 1, t: 10),
      ];
      final p = predictPoint(s, 10)!;
      expect(p.x, greaterThan(0.1));
      expect(p.y, 0);
    });
  });

  group('hitTest', () {
    test('distToSegmentPx returns exact distances', () {
      expect(distToSegmentPx(5, 3, 0, 0, 10, 0), 3);
      expect(distToSegmentPx(15, 0, 0, 0, 10, 0), 5); // clamps to endpoint
    });

    test('findStrokeAt prefers the topmost stroke', () {
      final a = _stroke([
        [0, 0.1],
        [1, 0.1],
      ], id: 'a');
      final b = _stroke([
        [0, 0.1],
        [1, 0.1],
      ], id: 'b');
      expect(findStrokeAt([a, b], 0.5, 0.1, 0.01, 1)!.id, 'b');
    });
  });

  group('erase', () {
    test('straight stroke splits exactly at the circle boundary', () {
      final s = _stroke(
          [
            [0, 0],
            [1, 0],
          ],
          id: 's',
          widths: [0.004, 0.004]);
      final up = eraseAtPoint([s], 0.5, 0, 100, 1);
      expect(up.removedIds, ['s']);
      expect(up.added.length, 2); // left + right pieces
      for (final piece in up.added) {
        expect(piece.id, isNot('s'));
        expect(piece.points.length, greaterThanOrEqualTo(2));
        expect(piece.widths!.length, piece.points.length);
      }
    });

    test('untouched strokes stay put', () {
      final s = _stroke([
        [0, 0.9],
        [1, 0.9],
      ], id: 's');
      final up = eraseAtPoint([s], 0.5, 0, 100, 1);
      expect(up.removedIds, isEmpty);
      expect(up.added, isEmpty);
    });

    test('single-point strokes are removed on touch', () {
      final s = _stroke([
        [0.5, 0],
      ], id: 'dot');
      expect(eraseAtPoint([s], 0.5, 0, 50, 1).removedIds, ['dot']);
    });

    test('findShapeAt hits line shapes within reach', () {
      const shape = NoteShapeItem(
        id: 'line1',
        kind: ShapeKind.line,
        x0: 0,
        y0: 0.2,
        x1: 1,
        y1: 0.2,
        color: '#000000',
        widthFrac: 0.004,
      );
      expect(findShapeAt([shape], 0.5, 0.2, 20, 1), 'line1');
      expect(findShapeAt([shape], 0.5, 0.5, 20, 1), isNull);
    });
  });

  group('ruler', () {
    test('snapAngle snaps within 3 degrees of a 45-degree multiple', () {
      final d45 = math.pi / 4;
      expect(snapAngle(d45 + 0.02), closeTo(d45, 1e-9));
      expect(snapAngle(d45 + 0.1), closeTo(d45 + 0.1, 1e-9));
    });

    test('a horizontal ruler edge stays horizontal', () {
      final ruler = RulerState(xF: 0.5, yF: 0.5, angle: 0, lenFrac: 0.5);
      final edge = rulerEdgeLine(ruler, 800, 600);
      expect(edge.y0, edge.y1);
    });

    test('straightenStroke requires every sample near the edge', () {
      final ruler = RulerState(xF: 0.5, yF: 0.5, angle: 0, lenFrac: 0.5);
      final edge = rulerEdgeLine(ruler, 800, 600);
      final onEdge = [
        InkSample(x: 0.3, y: edge.y0, p: 0.5, t: 0),
        InkSample(x: 0.7, y: edge.y0, p: 0.7, t: 10),
      ];
      final res = straightenStroke(edge, onEdge, 10, 800, 600);
      expect(res, isNotNull);
      expect(res!.x0, closeTo(0.3, 1e-9));
      expect(res.p1, 0.7);
      final offEdge = [
        onEdge.first,
        InkSample(x: 0.7, y: edge.y0 + 0.2, p: 0.5, t: 10),
      ];
      expect(straightenStroke(edge, offEdge, 10, 800, 600), isNull);
    });

    test('rulerBarH scales with the viewport, clamped to thresholds', () {
      expect(rulerBarH(375, 667), rulerBarHMinPx); // phone floors at 40
      expect(rulerBarH(1920, 1080), rulerBarHMaxPx); // desktop caps at 64
      expect(rulerBarH(430, 932), 40);
      expect(rulerBarH(820, 1180), 62);
      expect(rulerBarH(500, 800) < rulerBarH(700, 800), isTrue);
      expect(rulerBarH(700, 800) < rulerBarH(900, 900), isTrue);
      expect(rulerBarH(0, 0), rulerBarHPx); // unmeasured falls back to legacy
      expect(rulerBarH(-1, 500), rulerBarHPx);
    });

    test('rulerTicks scale lengths with barH, spacing fixed', () {
      final t34 = rulerTicks(200);
      expect(t34.any((t) => t.len == 13), isTrue); // legacy default unchanged
      final t64 = rulerTicks(200, 64);
      expect(t64.any((t) => t.len == 24), isTrue);
      expect(t64.any((t) => t.len == 15), isTrue);
      expect(t64.where((t) => t.label != null).map((t) => t.label).join(','),
          '0,1,2,3,4,5');
      expect(t64.every((t) => t.x <= 200), isTrue);
    });

    test('rulerEdgeLine honors barHPx carried in state', () {
      final e34 = rulerEdgeLine(
          RulerState(xF: 0.5, yF: 0.5, angle: 0, lenFrac: 0.5), 1000, 1294);
      final e64 = rulerEdgeLine(
          RulerState(xF: 0.5, yF: 0.5, angle: 0, lenFrac: 0.5, barHPx: 64),
          1000,
          1294);
      expect(e34.y0, closeTo(0.5 - 17 / 1294, 1e-9));
      expect(e64.y0, closeTo(0.5 - 32 / 1294, 1e-9));
    });

    test('defaultLenFrac floors on phones, caps on desktop', () {
      expect(defaultLenFrac(1440), 0.5);
      expect(defaultLenFrac(375), 0.6);
      expect(defaultLenFrac(600), greaterThan(defaultLenFrac(900)));
      expect(defaultLenFrac(600), greaterThan(0.5));
      expect(defaultLenFrac(600), lessThan(0.6));
    });
  });

  group('commit', () {
    test('widths align 1:1 with points', () {
      final samples = [
        for (var i = 0; i <= 20; i++)
          InkSample(x: i / 20, y: 0.5, p: 0.8, t: i * 10.0),
      ];
      final draft = StrokeDraft(
        points: samples,
        style: const InkStyle(
            kind: InkToolKind.pen, color: '#111111', widthFrac: 0.004),
        t0Ms: 0,
        t1Ms: 200,
      );
      final s = buildStrokeFromDraft(
          draft, const CommitCtx(cssW: 800, dpr: 2, aspect: 1.4142));
      expect(s.widths!.length, s.points.length);
      expect(s.kind, InkToolKind.pen);
      expect(s.color, '#111111');
    });
  });

  group('model', () {
    test('createNotebook fills defaults', () {
      final nb = createNotebook('  ');
      expect(nb.name, 'Untitled note');
      expect(nb.v, noteSchemaVersion);
      expect(nb.paper, PaperKind.a4);
      expect(nb.ruled, isTrue);
    });

    test('migrateNotebook drops garbage and keeps the id', () {
      final nb = migrateNotebook({
        'id': 'n1',
        'paper': 'weird',
        'pageCount': -5,
        'audioIds': ['a', 42],
        'ruled': false,
      });
      expect(nb!.id, 'n1');
      expect(nb.paper, PaperKind.a4);
      expect(nb.pageCount, 0);
      expect(nb.audioIds, ['a']);
      expect(nb.ruled, isFalse);
      expect(migrateNotebook({'name': 'no id'}), isNull);
      expect(migrateNotebook(null), isNull);
    });

    test('migratePage drops invalid strokes', () {
      final page = migratePage({
        'id': 'p1',
        'notebookId': 'n1',
        'strokes': [
          {
            'id': 'ok',
            'points': [
              {'x': 0.1, 'y': 0.2},
              {'x': 0.3, 'y': 0.4, 'p': 0.9},
            ],
          },
          {
            'id': 'bad',
            'points': [
              {'x': 2.0, 'y': 0.2}, // out of range -> stroke dropped
            ],
          },
          {'id': 'worse', 'points': []},
        ],
      });
      expect(page!.strokes.length, 1);
      expect(page.strokes.first.id, 'ok');
      expect(page.strokes.first.points.last.p, 0.9);
      expect(page.aspect, closeTo(paperAspects[PaperKind.a4]!, 1e-4));
    });

    test('clonePage copies stroke containers', () {
      final page = createPage('n1', 0, 1.4142);
      final cloned = clonePage(page);
      expect(cloned.id, page.id);
      expect(identical(cloned.strokes, page.strokes), isFalse);
    });
  });

  group('store', () {
    test('PageSaver.flush writes the pending page', () async {
      final written = <NotePage>[];
      final saver = PageSaver(
        write: (p) async => written.add(p),
        delay: const Duration(milliseconds: 5),
      );
      final page = createPage('n1', 0, 1);
      saver.schedule(page);
      await saver.flush();
      expect(written, [page]);
    });

    test('AssetRecord holds raw bytes', () {
      final rec = AssetRecord(
        id: 'a1',
        notebookId: 'n1',
        kind: AssetKind.audio,
        mime: 'audio/mp4',
        blob: Uint8List(4),
        createdAt: 0,
      );
      expect(rec.blob.length, 4);
    });
  });
}
