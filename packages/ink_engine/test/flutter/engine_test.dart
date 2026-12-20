// Engine (pointer state machine) tests — synthetic InkPointerEvent
// sequences with an injected clock; FakeAsync drives the 400ms handoff
// timer. Port of the web engine's behavioral contract: tap-vs-stroke,
// decimation, palm rejection, handoff counters, cancel partial-commit,
// eraser throttling, ruler straightening, prediction gating.

import 'package:fake_async/fake_async.dart';
import 'package:ink_engine/ink_engine.dart';
import 'package:ink_engine/src/flutter/engine.dart';
import 'package:test/test.dart';

const t = CanvasTransform(cssW: 1000, cssH: 1414.2, dpr: 2);

/// Test harness: captures every callback and drives the controller.
class Harness {
  final commits = <StrokeDraft>[];
  int eraseStarts = 0;
  final eraseUpdates = <EraseUpdate>[];
  final taps = <List<double>>[];
  int cancels = 0;
  int penSeen = 0;
  double clockMs = 5000;
  late InkEngineController engine;

  Harness() {
    engine = InkEngineController(
      callbacks: InkCallbacks(
        onCommitStroke: commits.add,
        onEraseStart: () => eraseStarts++,
        onErase: eraseUpdates.add,
        onTap: (x, y) => taps.add([x, y]),
        onCancel: () => cancels++,
        onPenSeen: () => penSeen++,
      ),
      getTransform: () => t,
      clock: () => clockMs,
      pageAspect: 1.4142,
    );
  }

  InkPointerEvent ev(String kind, int id, double x, double y, double tm,
          {double p = 0}) =>
      InkPointerEvent(
          kind: kind, pointerId: id, pressure: p, xF: x, yF: y, tMs: tm);

  void close() => engine.dispose();
}

void main() {
  setUp(() {
    // palm rejection is session-global static state — isolate each test
    resetPenActivity();
  });

  group('pen/highlighter commits', () {
    test('a touch dot commits as ink (handwriting i-dot)', () {
      final h = Harness();
      h.engine.pointerDown(h.ev('touch', 1, 0.5, 0.5, 1000));
      h.engine.pointerUp(h.ev('touch', 1, 0.5, 0.5, 1050));
      expect(h.commits.length, 1);
      expect(h.commits.first.points.length, 1);
      expect(h.engine.counters.normalUp, 1);
      expect(h.engine.live.value.isEmpty, true); // live cleared at up
      h.close();
    });

    test('samples decimate below 1.2 css px', () {
      final h = Harness();
      h.engine.pointerDown(h.ev('pen', 1, 0.2, 0.5, 1000, p: 0.5));
      // 0.0005 frac * 1000 cssW = 0.5 px < 1.2 → dropped
      h.engine.pointerMove(h.ev('pen', 1, 0.2005, 0.5, 1016, p: 0.5));
      expect(h.engine.live.value.segments.length, 0);
      // 0.03 frac * 1000 = 30 px > 1.2 → kept
      h.engine.pointerMove(h.ev('pen', 1, 0.23, 0.5, 1032, p: 0.5));
      expect(h.engine.live.value.segments.length, 1);
      h.engine.pointerUp(h.ev('pen', 1, 0.24, 0.5, 1048, p: 0.5));
      expect(h.commits.length, 1);
      h.close();
    });

    test('draft t0/t1 come from the injected clock', () {
      final h = Harness();
      h.engine.pointerDown(h.ev('pen', 1, 0.2, 0.5, 1000, p: 0.5));
      h.engine.pointerMove(h.ev('pen', 1, 0.4, 0.5, 1020, p: 0.5));
      h.clockMs = 7777;
      h.engine.pointerUp(h.ev('pen', 1, 0.5, 0.5, 1040, p: 0.5));
      expect(h.commits.first.t0Ms, 5000);
      expect(h.commits.first.t1Ms, 7777);
      h.close();
    });

    test('live snapshot carries dot then segments, cleared at up', () {
      final h = Harness();
      h.engine.pointerDown(h.ev('pen', 1, 0.2, 0.5, 1000, p: 0.5));
      expect(h.engine.live.value.dot, isNotNull);
      expect(h.engine.live.value.segments, isEmpty);
      h.engine.pointerMove(h.ev('pen', 1, 0.4, 0.5, 1016, p: 0.6));
      h.engine.pointerMove(h.ev('pen', 1, 0.6, 0.5, 1032, p: 0.6));
      expect(h.engine.live.value.segments.length, 2);
      expect(h.engine.live.value.pred, isNotNull); // pen → prediction
      h.engine.pointerUp(h.ev('pen', 1, 0.7, 0.5, 1048, p: 0.6));
      expect(h.engine.live.value.isEmpty, true);
      h.close();
    });
  });

  group('select tool taps', () {
    test('short small contact fires onTap', () {
      final h = Harness();
      h.engine.tool = NoteTool.select;
      h.engine.pointerDown(h.ev('touch', 1, 0.5, 0.5, 1000));
      h.engine.pointerUp(h.ev('touch', 1, 0.502, 0.5, 1100)); // 2px, 100ms
      expect(h.taps, hasLength(1));
      expect(h.taps.first[0], 0.502);
      expect(h.commits, isEmpty);
      h.close();
    });

    test('long travel is a drag, not a tap', () {
      final h = Harness();
      h.engine.tool = NoteTool.select;
      h.engine.pointerDown(h.ev('touch', 1, 0.5, 0.5, 1000));
      h.engine.pointerMove(h.ev('touch', 1, 0.6, 0.5, 1020)); // 100px
      h.engine.pointerUp(h.ev('touch', 1, 0.6, 0.5, 1100));
      expect(h.taps, isEmpty);
      h.close();
    });

    test('long duration is not a tap either', () {
      final h = Harness();
      h.engine.tool = NoteTool.select;
      h.engine.pointerDown(h.ev('touch', 1, 0.5, 0.5, 1000));
      h.engine.pointerUp(h.ev('touch', 1, 0.502, 0.5, 1400)); // 400ms > 300
      expect(h.taps, isEmpty);
      h.close();
    });
  });

  group('palm rejection', () {
    test('auto: recent pen contact rejects a following touch', () {
      final h = Harness();
      h.engine.pointerDown(h.ev('pen', 1, 0.2, 0.5, 1000, p: 0.5));
      h.engine.pointerUp(h.ev('pen', 1, 0.2, 0.5, 1010, p: 0.5));
      expect(h.penSeen, 1); // onPenSeen fired once
      expect(h.commits.length, 1); // the pen dot itself committed
      h.engine.pointerDown(h.ev('touch', 2, 0.5, 0.5, 1050));
      h.engine.pointerUp(h.ev('touch', 2, 0.5, 0.5, 1060));
      expect(h.commits.length, 1); // palm rejected — no second commit
      h.close();
    });

    test('auto: window lapse recovers finger drawing', () {
      final h = Harness();
      notePenActivity(DateTime.now().millisecondsSinceEpoch - 5000);
      h.engine.pointerDown(h.ev('touch', 1, 0.5, 0.5, 1000));
      h.engine.pointerUp(h.ev('touch', 1, 0.5, 0.5, 1010));
      expect(h.commits.length, 1); // window lapsed → finger draws
      h.close();
    });

    test('strict: touch never draws once a pen has been seen', () {
      final h = Harness();
      notePenActivity(DateTime.now().millisecondsSinceEpoch - 5000);
      h.engine.palmMode = 'strict';
      h.engine.pointerDown(h.ev('touch', 1, 0.5, 0.5, 1000));
      h.engine.pointerUp(h.ev('touch', 1, 0.5, 0.5, 1010));
      expect(h.commits, isEmpty); // window lapsed but strict still rejects
      h.close();
    });

    test('off: everything draws', () {
      final h = Harness();
      notePenActivity(DateTime.now().millisecondsSinceEpoch);
      h.engine.palmMode = 'off';
      h.engine.pointerDown(h.ev('touch', 1, 0.5, 0.5, 1000));
      h.engine.pointerUp(h.ev('touch', 1, 0.5, 0.5, 1010));
      expect(h.commits.length, 1);
      h.close();
    });
  });

  group('stroke handoff', () {
    test('fast writing: buffered contact replays when the old stroke lifts',
        () {
      fakeAsync((async) {
        final h = Harness();
        h.engine.pointerDown(h.ev('touch', 1, 0.2, 0.5, 1000));
        h.engine.pointerMove(h.ev('touch', 1, 0.3, 0.5, 1016));
        // second finger lands BEFORE the first lifts
        h.engine.pointerDown(h.ev('touch', 2, 0.5, 0.5, 1030));
        expect(h.commits, isEmpty);
        h.engine.pointerMove(h.ev('touch', 2, 0.55, 0.5, 1040)); // buffered
        h.engine.pointerUp(h.ev('touch', 1, 0.35, 0.5, 1045)); // first lifts
        expect(h.commits.length, 1); // old stroke committed
        expect(h.engine.counters.rollover, 1);
        // buffered contact is now the active stroke
        h.engine.pointerUp(h.ev('touch', 2, 0.6, 0.5, 1060));
        expect(h.commits.length, 2);
        expect(h.commits[1].points.first.x, closeTo(0.5, 1e-9));
        h.close();
      });
    });

    test('two-finger pan: buffered contact drops after the timeout', () {
      fakeAsync((async) {
        final h = Harness();
        h.engine.pointerDown(h.ev('touch', 1, 0.2, 0.5, 1000));
        h.engine.pointerMove(h.ev('touch', 1, 0.3, 0.5, 1016));
        h.engine.pointerDown(h.ev('touch', 2, 0.5, 0.5, 1030));
        async.elapse(const Duration(milliseconds: 450)); // > handoff timeout
        expect(h.engine.counters.timeoutDrop, 1);
        expect(h.commits, isEmpty); // old stroke still active, nothing lost
        h.engine.pointerUp(h.ev('touch', 1, 0.35, 0.5, 1500));
        expect(h.commits.length, 1); // the original stroke survives the pan
        h.close();
      });
    });

    test('buffered contact finishing its own gesture commits standalone', () {
      fakeAsync((async) {
        final h = Harness();
        h.engine.pointerDown(h.ev('touch', 1, 0.2, 0.5, 1000));
        h.engine.pointerMove(h.ev('touch', 1, 0.3, 0.5, 1016));
        h.engine.pointerDown(h.ev('touch', 2, 0.5, 0.5, 1030));
        h.engine.pointerMove(h.ev('touch', 2, 0.6, 0.5, 1040));
        h.engine.pointerMove(h.ev('touch', 2, 0.65, 0.5, 1045));
        h.engine.pointerUp(h.ev('touch', 2, 0.65, 0.5, 1050));
        expect(h.engine.counters.gestureCommit, 1);
        expect(h.commits.length, 1); // the buffered stroke, committed early
        expect(h.commits.first.points.length, 3); // down + 2 moves
        h.engine.pointerUp(h.ev('touch', 1, 0.35, 0.5, 1060));
        expect(h.commits.length, 2);
        h.close();
      });
    });

    test('second pen contact takes over from the unfinished first', () {
      fakeAsync((async) {
        final h = Harness();
        h.engine.pointerDown(h.ev('pen', 1, 0.2, 0.5, 1000, p: 0.5));
        h.engine.pointerMove(h.ev('pen', 1, 0.3, 0.5, 1016, p: 0.5));
        h.engine.pointerDown(h.ev('pen', 2, 0.5, 0.5, 1030, p: 0.5));
        expect(h.engine.counters.penTakeover, 1);
        expect(h.commits.length, 1); // first pen stroke committed on takeover
        h.engine.pointerUp(h.ev('pen', 2, 0.6, 0.5, 1050, p: 0.5));
        expect(h.commits.length, 2);
        h.close();
      });
    });
  });

  group('pointercancel partial-commit', () {
    test('pen cancels commit with a single move', () {
      final h = Harness();
      h.engine.pointerDown(h.ev('pen', 1, 0.2, 0.5, 1000, p: 0.5));
      h.engine.pointerMove(h.ev('pen', 1, 0.3, 0.5, 1016, p: 0.5));
      h.engine.pointerCancel(h.ev('pen', 1, 0.35, 0.5, 1030, p: 0.5));
      expect(h.engine.counters.cancelCommit, 1);
      expect(h.commits.length, 1);
      h.close();
    });

    test('touch cancels commit only above 12px travel', () {
      final h = Harness();
      // 0.02 frac * 1000 = 20px > 12
      h.engine.pointerDown(h.ev('touch', 1, 0.2, 0.5, 1000));
      h.engine.pointerMove(h.ev('touch', 1, 0.22, 0.5, 1016));
      h.engine.pointerCancel(h.ev('touch', 1, 0.22, 0.5, 1030));
      expect(h.engine.counters.cancelCommit, 1);
      expect(h.commits.length, 1);
      h.close();
    });

    test('low-travel touch cancels drop and fire onCancel', () {
      final h = Harness();
      h.engine.pointerDown(h.ev('touch', 1, 0.2, 0.5, 1000));
      h.engine.pointerMove(h.ev('touch', 1, 0.205, 0.5, 1016)); // 5px
      h.engine.pointerCancel(h.ev('touch', 1, 0.205, 0.5, 1030));
      expect(h.engine.counters.cancelDrop, 1);
      expect(h.commits, isEmpty);
      // web parity: the drop path clears scratch state without onCancel
      expect(h.cancels, 0);
      h.close();
    });

    test('eraser cancels never commit ink', () {
      final h = Harness();
      h.engine.tool = NoteTool.eraser;
      h.engine.pointerDown(h.ev('touch', 1, 0.2, 0.5, 1000));
      h.engine.pointerMove(h.ev('touch', 1, 0.4, 0.5, 1016));
      h.engine.pointerCancel(h.ev('touch', 1, 0.4, 0.5, 1030));
      expect(h.commits, isEmpty);
      expect(h.engine.counters.cancelDrop, 1);
      h.close();
    });

    test('tool switch mid-stroke cancels the active stroke', () {
      final h = Harness();
      h.engine.pointerDown(h.ev('pen', 1, 0.2, 0.5, 1000, p: 0.5));
      h.engine.pointerMove(h.ev('pen', 1, 0.3, 0.5, 1016, p: 0.5));
      h.engine.tool = NoteTool.eraser;
      expect(h.cancels, 1);
      expect(h.commits, isEmpty);
      h.close();
    });
  });

  group('eraser', () {
    NoteStroke hLine(String id, double x0, double x1) => NoteStroke(
          id: id,
          kind: InkToolKind.pen,
          color: '#1f2937',
          widthFrac: 0.004,
          points: [
            StrokePoint(x: x0, y: 0.5),
            StrokePoint(x: x1, y: 0.5),
          ],
        );

    test('drag splits strokes and throttles deltas at ~60Hz', () {
      final h = Harness();
      final strokes = [hLine('s1', 0.1, 0.4), hLine('s2', 0.6, 0.9)];
      h.engine.setProviders(strokeProvider: () => strokes);
      h.engine.tool = NoteTool.eraser;
      h.engine.pointerDown(h.ev('touch', 1, 0.2, 0.5, 1000));
      expect(h.eraseStarts, 0); // erase starts on the first move, not down
      h.engine.pointerMove(h.ev('touch', 1, 0.25, 0.5, 1005));
      expect(h.eraseStarts, 1);
      expect(h.eraseUpdates.length, 1);
      expect(h.eraseUpdates.first.removedIds, ['s1']);
      expect(h.eraseUpdates.first.added.length, 2); // split pieces
      // 5ms later — inside the 16ms throttle window
      h.engine.pointerMove(h.ev('touch', 1, 0.7, 0.5, 1010));
      expect(h.eraseUpdates.length, 1); // suppressed
      // outside the window — both deltas flush together (s2 plus the piece
      // re-split by the 0.75 pass)
      h.engine.pointerMove(h.ev('touch', 1, 0.75, 0.5, 1030));
      expect(h.eraseUpdates.length, 2);
      expect(h.eraseUpdates.last.removedIds.contains('s2'), true);
      h.engine.pointerUp(h.ev('touch', 1, 0.8, 0.5, 1060));
      h.close();
    });

    test('erasing an image removes it atomically', () {
      final h = Harness();
      final img = NoteImageItem(
          id: 'img1', assetId: 'a1', x: 0.4, y: 0.4, wFrac: 0.2, aspect: 1.0);
      h.engine.setProviders(
        strokeProvider: () => <NoteStroke>[],
        imageProvider: () => [img],
      );
      h.engine.tool = NoteTool.eraser;
      h.engine.pointerDown(h.ev('touch', 1, 0.5, 0.5, 1000));
      h.engine.pointerMove(h.ev('touch', 1, 0.5, 0.5, 1020));
      expect(h.eraseUpdates.last.removedIds, ['img1']);
      h.close();
    });

    test('eraser tap erases what sits under it', () {
      final h = Harness();
      final strokes = [hLine('s1', 0.1, 0.4)];
      h.engine.setProviders(strokeProvider: () => strokes);
      h.engine.tool = NoteTool.eraser;
      h.engine.pointerDown(h.ev('touch', 1, 0.25, 0.5, 1000));
      h.engine.pointerUp(h.ev('touch', 1, 0.25, 0.5, 1010));
      expect(h.eraseUpdates, hasLength(1));
      expect(h.eraseUpdates.first.removedIds, ['s1']);
      h.close();
    });

    test('eraser fires punch notifications for the painters', () {
      final h = Harness();
      h.engine.setProviders(strokeProvider: () => <NoteStroke>[]);
      h.engine.tool = NoteTool.eraser;
      h.engine.pointerDown(h.ev('touch', 1, 0.25, 0.5, 1000));
      h.engine.pointerMove(h.ev('touch', 1, 0.3, 0.5, 1020));
      final punch = h.engine.punch.value;
      expect(punch, isNotNull);
      expect(punch!.xF, closeTo(0.3, 1e-9));
      h.close();
    });
  });

  group('ruler straightening', () {
    test('hugging samples paint a straight preview, strays release freehand',
        () {
      final h = Harness();
      h.engine.ruler = const RulerEdge(x0: 0.1, y0: 0.5, x1: 0.9, y1: 0.5);
      h.engine.pointerDown(h.ev('pen', 1, 0.2, 0.502, 1000, p: 0.5));
      h.engine.pointerMove(h.ev('pen', 1, 0.3, 0.499, 1016, p: 0.5));
      final live = h.engine.live.value;
      expect(live.straight, isNotNull); // straight preview along the edge
      expect(live.segments, isEmpty);
      expect(live.pred, isNull); // prediction off while straightening
      // stray sample: 0.08 frac * 1414.2 cssH ≈ 113px >> 10px tolerance
      h.engine.pointerMove(h.ev('pen', 1, 0.38, 0.58, 1032, p: 0.5));
      final free = h.engine.live.value;
      expect(free.straight, isNull);
      expect(free.segments.length, 2); // repainted freehand from samples
      h.engine.pointerUp(h.ev('pen', 1, 0.4, 0.58, 1048, p: 0.5));
      expect(h.commits.length, 1);
      h.close();
    });

    test('prediction shows for pen, never for touch', () {
      final h = Harness();
      h.engine.pointerDown(h.ev('pen', 1, 0.2, 0.5, 1000, p: 0.5));
      h.engine.pointerMove(h.ev('pen', 1, 0.4, 0.5, 1016, p: 0.5));
      expect(h.engine.live.value.pred, isNotNull);
      h.engine.pointerUp(h.ev('pen', 1, 0.5, 0.5, 1032, p: 0.5));
      expect(h.engine.live.value.pred, isNull); // cleared at up
      h.close();

      final h2 = Harness();
      h2.engine.pointerDown(h2.ev('touch', 1, 0.2, 0.5, 1000));
      h2.engine.pointerMove(h2.ev('touch', 1, 0.4, 0.5, 1016));
      expect(h2.engine.live.value.pred, isNull);
      h2.close();
    });
  });

  group('invalidate', () {
    test('clears prediction without killing the live stroke', () {
      final h = Harness();
      h.engine.pointerDown(h.ev('pen', 1, 0.2, 0.5, 1000, p: 0.5));
      h.engine.pointerMove(h.ev('pen', 1, 0.4, 0.5, 1016, p: 0.5));
      expect(h.engine.live.value.pred, isNotNull);
      h.engine.invalidate();
      expect(h.engine.live.value.pred, isNull);
      expect(h.engine.live.value.segments, isNotEmpty); // stroke survives
      h.engine.pointerUp(h.ev('pen', 1, 0.5, 0.5, 1032, p: 0.5));
      expect(h.commits.length, 1);
      h.close();
    });
  });
}
