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

    test('chaikinSmooth interpolates live widths (wf) like pressure', () {
      final pts = [
        for (var i = 0; i < 3; i++)
          StrokePoint(x: i / 2, y: 0, p: 0.5, wf: 0.01 + i * 0.01),
      ];
      final out = chaikinSmooth(pts, 1);
      expect(out[0].wf, 0.01);
      expect(out[1].wf, closeTo(0.01 * 0.75 + 0.02 * 0.25, 1e-9));
      expect(out[2].wf, closeTo(0.01 * 0.25 + 0.02 * 0.75, 1e-9));
      // strokes without live widths keep wf null
      final bare = chaikinSmooth([const StrokePoint(x: 0, y: 0)], 1);
      expect(bare.first.wf, isNull);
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

    test('rulerBarHClamp clamps user thickness to the screen-derived range',
        () {
      expect(
          rulerBarHClamp(10, 390, 844), rulerUserBarMinPx); // too thin → floor
      expect(rulerBarHClamp(500, 390, 844), 59); // round(0.15 × 390) phone cap
      expect(rulerBarHClamp(500, 1920, 1080),
          rulerUserBarMaxPx); // desktop reaches the 96 cap
      expect(rulerBarHClamp(50, 1920, 1080), 50); // in-range passes through
      expect(rulerBarHClamp(50, 0, 0),
          rulerUserBarMinPx); // unmeasured screen → screenMax 0 → floor
    });

    test('rulerMinLenFrac keeps >= 140 CSS px, full range when unmeasured', () {
      expect(rulerMinLenFrac(700), closeTo(0.2, 1e-9));
      expect(rulerMinLenFrac(100), 1); // tiny page: capped at full range
      expect(rulerMinLenFrac(0), 1);
    });

    test('resizeLenFrac: center-fixed, axis-projected, clamped', () {
      final ruler = RulerState(xF: 0.5, yF: 0.5, angle: 0, lenFrac: 0.5);
      // pointer at the center → floor
      expect(resizeLenFrac(ruler, const FracPoint(xF: 0.5, yF: 0.5), 800, 600),
          rulerMinLenFrac(800));
      // pointer at the page's left edge → full width
      expect(
          resizeLenFrac(ruler, const FracPoint(xF: 0, yF: 0.5), 800, 600), 1);
      // pointer 25% of the page from the center → 0.5
      expect(resizeLenFrac(ruler, const FracPoint(xF: 0.25, yF: 0.5), 800, 600),
          closeTo(0.5, 1e-9));
      // rotated 90°: distance measured along the (now vertical) axis
      final rot =
          RulerState(xF: 0.5, yF: 0.5, angle: math.pi / 2, lenFrac: 0.5);
      expect(resizeLenFrac(rot, const FracPoint(xF: 0.5, yF: 0.25), 800, 800),
          closeTo(0.5, 1e-9));
    });

    test('resizeBarHPx: perpendicular distance, clamped to the screen range',
        () {
      final ruler = RulerState(xF: 0.5, yF: 0.5, angle: 0, lenFrac: 0.5);
      // pointer 30 CSS px above the center line on a 600px page → 60px bar
      expect(
          resizeBarHPx(ruler, const FracPoint(xF: 0.5, yF: 0.5 - 30 / 600), 800,
              600, 1920, 1080),
          60);
      // pointer at the center line → floor
      expect(
          resizeBarHPx(
              ruler, const FracPoint(xF: 0.5, yF: 0.5), 800, 600, 1920, 1080),
          rulerUserBarMinPx);
      // dragged way past the top on a phone → 0.15 × min(vw, vh) cap
      expect(
          resizeBarHPx(
              ruler, const FracPoint(xF: 0.5, yF: 0), 800, 600, 390, 844),
          59);
      // rotated 90°: perpendicular is now horizontal
      final rot =
          RulerState(xF: 0.5, yF: 0.5, angle: math.pi / 2, lenFrac: 0.5);
      expect(
          resizeBarHPx(rot, const FracPoint(xF: 0.5 - 30 / 800, yF: 0.5), 800,
              600, 1920, 1080),
          60);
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

    test('live wf widths are kept, not re-derived', () {
      final samples = [
        for (var i = 0; i <= 20; i++)
          InkSample(
              x: i / 20,
              y: 0.5,
              p: 0.8,
              t: i * 10.0,
              wf: 0.005 + (i % 3) * 0.0005),
      ];
      final draft = StrokeDraft(
        points: samples,
        style: const InkStyle(
            kind: InkToolKind.pen, color: '#111111', widthFrac: 0.004),
        t0Ms: 0,
        t1Ms: 200,
      );
      final ctx = const CommitCtx(cssW: 800, dpr: 2, aspect: 1.4142);
      final live = buildStrokeFromDraft(draft, ctx);
      final bare = buildStrokeFromDraft(
        StrokeDraft(
          points: [
            for (final s in samples) InkSample(x: s.x, y: s.y, p: s.p, t: s.t),
          ],
          style: draft.style,
          t0Ms: 0,
          t1Ms: 200,
        ),
        ctx,
      );
      expect(live.points.length, bare.points.length);
      // wf values are fractions already — none of them got re-scaled
      for (var i = 0; i < live.widths!.length; i++) {
        expect(live.widths![i], inInclusiveRange(0.005, 0.006));
      }
      expect(live.widths![1], isNot(closeTo(bare.widths![1], 1e-7)));
    });

    test('dot keeps the wet width (wf, not pressure-derived)', () {
      final draft = StrokeDraft(
        points: const [
          InkSample(x: 0.5, y: 0.5, p: 0.1, t: 0, wf: 0.004),
        ],
        style: const InkStyle(
            kind: InkToolKind.pen, color: '#111111', widthFrac: 0.004),
        t0Ms: 0,
        t1Ms: 10,
      );
      final s = buildStrokeFromDraft(
          draft, const CommitCtx(cssW: 800, dpr: 2, aspect: 1.4142));
      expect(s.widths!.length, 1);
      expect(s.widths![0], closeTo(0.004, 1e-9));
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

  group('json_codec', () {
    NotePage fixture() => NotePage(
          id: 'p1',
          notebookId: 'n1',
          order: 2,
          aspect: 1.2941,
          strokes: [
            NoteStroke(
              id: 's1',
              kind: InkToolKind.highlighter,
              color: '#112233',
              widthFrac: 0.01,
              points: [
                const StrokePoint(x: 0.1, y: 0.2, p: 0.5),
                const StrokePoint(x: 0.3, y: 0.4),
              ],
              widths: const [0.01, 0.008],
              audioId: 'a9',
              t0: 10,
              t1: 20,
            ),
          ],
          texts: const [
            NoteTextItem(
              id: 't1',
              x: 0.1,
              y: 0.5,
              wFrac: 0.8,
              fontSizeFrac: 0.02,
              color: '#000000',
              text: 'hello',
              backgroundColor: '#ffffff',
            ),
          ],
          shapes: const [
            NoteShapeItem(
              id: 'sh1',
              kind: ShapeKind.ellipse,
              x0: 0.1,
              y0: 0.1,
              x1: 0.5,
              y1: 0.4,
              color: '#ff0000',
              widthFrac: 0.004,
              fill: '#00ff00',
            ),
          ],
          images: const [
            NoteImageItem(
              id: 'im1',
              assetId: 'a2',
              x: 0.25,
              y: 0.3,
              wFrac: 0.4,
              aspect: 0.75,
            ),
          ],
          underlay: const NoteUnderlay(assetId: 'a1', pageIndex: 3),
          ocr: const NoteOcr(text: 'hi', rev: 2, doneAt: 42),
          rev: 7,
          updatedAt: 1234,
        );

    test('encodePage → migratePage round-trips every field', () {
      final out = migratePage(encodePage(fixture()));
      expect(out, isNotNull);
      final p = out!;
      expect(p.id, 'p1');
      expect(p.notebookId, 'n1');
      expect(p.order, 2);
      expect(p.aspect, closeTo(1.2941, 1e-9));
      expect(p.rev, 7);
      expect(p.updatedAt, 1234);
      final s = p.strokes.single;
      expect(s.id, 's1');
      expect(s.kind, InkToolKind.highlighter);
      expect(s.color, '#112233');
      expect(s.widthFrac, 0.01);
      expect(s.points.map((e) => (e.x, e.y, e.p)).toList(), [
        (0.1, 0.2, 0.5),
        (0.3, 0.4, null),
      ]);
      expect(s.widths, [0.01, 0.008]);
      expect(s.audioId, 'a9');
      expect(s.t0, 10);
      expect(s.t1, 20);
      final t = p.texts.single;
      expect((t.id, t.wFrac, t.text, t.backgroundColor),
          ('t1', 0.8, 'hello', '#ffffff'));
      final sh = p.shapes.single;
      expect((sh.kind, sh.x1, sh.fill), (ShapeKind.ellipse, 0.5, '#00ff00'));
      final im = p.images.single;
      expect(
        (im.id, im.assetId, im.x, im.y, im.wFrac, im.aspect),
        ('im1', 'a2', 0.25, 0.3, 0.4, 0.75),
      );
      expect((p.underlay!.assetId, p.underlay!.pageIndex), ('a1', 3));
      expect((p.ocr!.text, p.ocr!.rev, p.ocr!.doneAt), ('hi', 2, 42));
    });

    test('migratePage preserves web-created images and drops garbage rows', () {
      final raw = <String, dynamic>{
        'id': 'p1',
        'notebookId': 'n1',
        'aspect': 1.4142,
        'strokes': <Object>[],
        'texts': <Object>[],
        'shapes': <Object>[],
        'images': [
          {
            'id': 'im1',
            'assetId': 'a2',
            'x': 0.25,
            'y': 0.3,
            'wFrac': 0.4,
            'aspect': 0.75,
          },
          {
            'id': 'bad',
            'assetId': 'a3',
            'x': 'nope',
            'y': 0.1,
            'wFrac': 0.4,
            'aspect': 1.0
          },
          {
            'id': 'bad2',
            'assetId': 'a3',
            'x': 0.1,
            'y': 0.1,
            'wFrac': 0.0001,
            'aspect': 1.0
          },
          {
            'id': 'bad3',
            'assetId': 'a3',
            'x': 0.1,
            'y': 0.1,
            'wFrac': 0.4,
            'aspect': 999
          },
          'garbage',
        ],
      };
      final p = migratePage(raw);
      expect(p, isNotNull);
      expect(p!.images.length, 1);
      expect(p.images.single.id, 'im1');
      // old records without an images field migrate to an empty list
      final old = migratePage(<String, dynamic>{
        'id': 'p2',
        'notebookId': 'n1',
        'aspect': 1.4142,
      });
      expect(old!.images, isEmpty);
    });

    test('encodeNotebook → migrateNotebook round-trips', () {
      final built = NoteNotebook(
        id: 'nb1',
        v: noteSchemaVersion,
        name: 'AWS',
        createdAt: 100,
        updatedAt: 200,
        paper: PaperKind.letter,
        ruled: true,
        pageCount: 4,
        audioIds: const ['aud1'],
      );
      final out = migrateNotebook(encodeNotebook(built));
      expect(out, isNotNull);
      expect(out!.name, 'AWS');
      expect(out.paper, PaperKind.letter);
      expect(out.pageCount, 4);
      expect(out.audioIds, ['aud1']);
      expect(out.ruled, isTrue);
      expect(out.folderId, isNull);
    });

    test('folderId survives encode/decode + migration (web-bundle parity)', () {
      final built = NoteNotebook(
        id: 'nb2',
        v: noteSchemaVersion,
        name: 'Filed note',
        createdAt: 100,
        updatedAt: 200,
        paper: PaperKind.a4,
        ruled: true,
        pageCount: 1,
        audioIds: const [],
        folderId: 'folder-1',
      );
      final json = encodeNotebook(built);
      expect(json['folderId'], 'folder-1');
      final out = migrateNotebook(json);
      expect(out!.folderId, 'folder-1');
      // the web app writes the same field — a raw JSON map round-trips too
      final fromWeb = migrateNotebook({
        'id': 'nb3',
        'name': 'Web note',
        'createdAt': 1,
        'updatedAt': 2,
        'paper': 'a4',
        'ruled': true,
        'pageCount': 0,
        'audioIds': <String>[],
        'folderId': 'folder-2',
      });
      expect(fromWeb!.folderId, 'folder-2');
      // root (no folderId) stays root
      final root = migrateNotebook({
        'id': 'nb4',
        'name': 'Root note',
        'createdAt': 1,
        'updatedAt': 2,
        'paper': 'a4',
        'ruled': true,
        'pageCount': 0,
        'audioIds': <String>[],
      });
      expect(root!.folderId, isNull);
      expect(root.withFolderId('f9').folderId, 'f9');
    });

    test('encodeAsset → assetFromJson round-trips bytes', () {
      final rec = AssetRecord(
        id: 'a1',
        notebookId: 'n1',
        kind: AssetKind.pdf,
        mime: 'application/pdf',
        blob: Uint8List.fromList([1, 2, 255, 0]),
        createdAt: 9,
      );
      final out = assetFromJson(encodeAsset(rec));
      expect(out.id, 'a1');
      expect(out.kind, AssetKind.pdf);
      expect(out.mime, 'application/pdf');
      expect(out.blob, rec.blob);
      expect(out.createdAt, 9);
    });

    test('decodePageJson survives garbage', () {
      expect(decodePageJson('not json'), isNull);
      expect(decodePageJson('[1,2,3]'), isNull);
      expect(decodePageJson(encodePageJson(fixture()))!.id, 'p1');
    });
  });

  group('memory store', () {
    test('put/list keeps notebooks newest-first', () async {
      final store = MemoryNoteStore();
      final a = createNotebook('a');
      final b = createNotebook('b');
      final older = NoteNotebook(
        id: 'old',
        v: 1,
        name: 'old',
        createdAt: 0,
        updatedAt: 0,
        paper: PaperKind.a4,
        ruled: true,
        pageCount: 0,
        audioIds: [],
      );
      // pin distinct timestamps so the expected order doesn't depend on the
      // wall clock (createNotebook stamps now; same-ms creation used to make
      // this test depend on sort stability)
      await store.putNotebook(NoteNotebook(
        id: a.id,
        v: a.v,
        name: a.name,
        createdAt: a.createdAt,
        updatedAt: 300,
        paper: a.paper,
        ruled: a.ruled,
        pageCount: a.pageCount,
        audioIds: a.audioIds,
      ));
      await store.putNotebook(NoteNotebook(
        id: b.id,
        v: b.v,
        name: b.name,
        createdAt: b.createdAt,
        updatedAt: 200,
        paper: b.paper,
        ruled: b.ruled,
        pageCount: b.pageCount,
        audioIds: b.audioIds,
      ));
      await store.putNotebook(older);
      final list = await store.listNotebooks();
      expect(list.map((e) => e.id).toList(), [a.id, b.id, 'old']);

      // same-millisecond updatedAt → insertion order (stable tie-break)
      final tied1 = NoteNotebook(
        id: 't1',
        v: 1,
        name: 't1',
        createdAt: 0,
        updatedAt: 500,
        paper: PaperKind.a4,
        ruled: false,
        pageCount: 0,
        audioIds: [],
      );
      final tied2 = NoteNotebook(
        id: 't2',
        v: 1,
        name: 't2',
        createdAt: 0,
        updatedAt: 500,
        paper: PaperKind.a4,
        ruled: false,
        pageCount: 0,
        audioIds: [],
      );
      await store.putNotebook(tied1);
      await store.putNotebook(tied2);
      final tiedList = await store.listNotebooks();
      expect(
          tiedList.map((e) => e.id).toList(), ['t1', 't2', a.id, b.id, 'old']);
    });

    test('listPages sorts by order; cascade deletes pages + assets', () async {
      final store = MemoryNoteStore();
      final nb = createNotebook('n');
      await store.putNotebook(nb);
      await store.putPages([
        createPage(nb.id, 2, 1),
        createPage(nb.id, 0, 1),
        createPage(nb.id, 1, 1),
      ]);
      await store.putAsset(AssetRecord(
        id: 'a1',
        notebookId: nb.id,
        kind: AssetKind.thumb,
        mime: 'image/jpeg',
        blob: Uint8List(1),
        createdAt: 0,
      ));
      final pages = await store.listPages(nb.id);
      expect(pages.map((e) => e.order), [0, 1, 2]);

      await store.deleteNotebookCascade(nb.id);
      expect(await store.listPages(nb.id), isEmpty);
      expect(await store.getAsset('a1'), isNull);
      expect(await store.getNotebook(nb.id), isNull);
    });
  });

  group('palm rejection', () {
    setUp(resetPenActivity);
    tearDown(resetPenActivity);

    test('finger-only session (no pen seen) draws normally', () {
      expect(palmRejectsTouch(1000), isFalse);
    });

    test('pen seen → touch rejected within the window, recovers after', () {
      notePenActivity(1000);
      expect(palmRejectsTouch(1000 + palmRejectWindowMs - 1), isTrue);
      expect(palmRejectsTouch(1000 + palmRejectWindowMs), isFalse);
    });

    test('hover refreshes the window (mid-writing pause)', () {
      notePenActivity(1000);
      notePenActivity(5000); // pen still in hand, hovering
      expect(palmRejectsTouch(5000 + 2000), isTrue);
      expect(palmRejectsTouch(5000 + palmRejectWindowMs), isFalse);
    });

    test('reset returns to finger drawing immediately', () {
      notePenActivity(1000);
      resetPenActivity();
      expect(palmRejectsTouch(1000), isFalse);
    });

    test('penSeenThisSession backs the pencil-only rule', () {
      expect(penSeenThisSession(), isFalse);
      notePenActivity(1000);
      expect(
          penSeenThisSession(), isTrue); // reject touch long after the window
      expect(palmRejectsTouch(1000 + palmRejectWindowMs * 100), isFalse);
    });
  });

  group('palm rejection by contact size (pen-less tablets)', () {
    setUp(resetContactSizeCalibration);
    tearDown(resetContactSizeCalibration);

    test('stylus/finger contacts sit below the palm line', () {
      expect(palmMinContactPx, 110.0);
    });

    test('uncalibrated → even an obvious palm draws (calibrates instead)', () {
      // nothing fed yet: rejecting before a small contact has been seen
      // would brick constant-size digitizers
      expect(palmSizedContact(280), isFalse);
      noteContactSize(280);
      expect(palmSizedContact(280), isFalse); // large alone still not enough
    });

    test('size not reported (≤1px) never calibrates', () {
      noteContactSize(1);
      noteContactSize(280);
      expect(palmSizedContact(280), isFalse);
    });

    test('real session: stylus + finger calibrate, palm rejected', () {
      noteContactSize(20); // stylus tip
      expect(palmSizedContact(280), isFalse);
      noteContactSize(100); // gap contact (89–109px) — neither bucket
      expect(palmSizedContact(280), isFalse);
      noteContactSize(280); // palm lands — rejected AND calibrates here
      expect(palmSizedContact(280), isTrue);
      expect(palmSizedContact(70), isFalse); // finger still draws
      expect(palmSizedContact(20), isFalse); // stylus still draws
      expect(palmSizedContact(200), isTrue); // second palm, immediately
    });

    test('reset returns to uncalibrated', () {
      noteContactSize(20);
      noteContactSize(280);
      expect(palmSizedContact(280), isTrue);
      resetContactSizeCalibration();
      expect(palmSizedContact(280), isFalse);
    });
  });

  group('InkTheme', () {
    test('defaults mirror the web editor', () {
      const theme = InkTheme();
      expect(theme.accent, 0xFF2563EB); // tailwind brand-600 blue
      expect(theme.penColors.length, 11);
      expect(theme.penColors.first, 0xFF1F2937); // near-black
    });

    test('withAccent copies, keeping the palette', () {
      final theme = const InkTheme().withAccent(0xFFDC2626);
      expect(theme.accent, 0xFFDC2626);
      expect(theme.penColors, InkTheme.defaultPenColors);
    });
  });
}
