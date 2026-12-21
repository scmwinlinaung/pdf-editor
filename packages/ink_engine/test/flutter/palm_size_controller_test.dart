// Palm-size rejection wired through the pointer controller — the pen-less
// tablet path (Galaxy Tab A7 Lite + capacitive stylus): stylus/finger-sized
// contacts draw, palm-sized contacts are rejected, strict rejects any second
// touch while a stroke is live. The classifier itself is covered by the pure
// tests in ../ink_engine_test.dart; this file proves the controller actually
// consults it at pointerDown.
import 'package:flutter_test/flutter_test.dart';
import 'package:ink_engine/ink_engine.dart';
import 'package:ink_engine/ink_engine_flutter.dart'
    show InkCallbacks, InkEngineController, InkPointerEvent;

void main() {
  late InkEngineController controller;
  final committed = <StrokeDraft>[];

  setUp(() {
    resetContactSizeCalibration();
    resetPenActivity();
    committed.clear();
    controller = InkEngineController(
      callbacks: InkCallbacks(
        onCommitStroke: committed.add,
        onEraseStart: () {},
        onErase: (_) {},
        onTap: (xF, yF) {},
        onCancel: () {},
      ),
      getTransform: () => const CanvasTransform(cssW: 800, cssH: 600, dpr: 1),
    );
  });

  tearDown(() {
    resetContactSizeCalibration();
    resetPenActivity();
  });

  InkPointerEvent touch(int id, double xF, double yF, double tMs,
          {double contactPx = 0}) =>
      InkPointerEvent(
        kind: 'touch',
        pointerId: id,
        pressure: 0,
        xF: xF,
        yF: yF,
        tMs: tMs,
        contactPx: contactPx,
      );

  test('stylus-sized touch draws, palm-sized touch is rejected', () {
    // stylus tip (~20px contact): down + up commits a dot
    controller.pointerDown(touch(1, 0.2, 0.2, 1000, contactPx: 20));
    controller.pointerUp(touch(1, 0.2, 0.2, 1050, contactPx: 20));
    expect(committed, hasLength(1));

    // palm (~280px) lands — rejected before any ink, once calibrated
    controller.pointerDown(touch(2, 0.5, 0.5, 2000, contactPx: 280));
    expect(committed, hasLength(1));
    expect(controller.counters.palmSizeReject, 1);
    controller.pointerUp(touch(2, 0.5, 0.5, 2100, contactPx: 280));
    expect(committed, hasLength(1)); // the lifted palm adds nothing

    // finger (~70px) still draws after calibration
    controller.pointerDown(touch(3, 0.3, 0.3, 3000, contactPx: 70));
    controller.pointerUp(touch(3, 0.3, 0.3, 3050, contactPx: 70));
    expect(committed, hasLength(2));
  });

  test('strict mode: any second touch while a stroke is live is a palm', () {
    controller.palmMode = 'strict';
    // small contact starts a stroke and stays down
    controller.pointerDown(touch(1, 0.2, 0.2, 1000, contactPx: 20));
    // a SMALL second contact would normally hand off — strict rejects it
    controller.pointerDown(touch(2, 0.4, 0.4, 1100, contactPx: 20));
    expect(controller.counters.palmSizeReject, 1);
    expect(committed, isEmpty); // nothing drawn by the second contact
    controller.pointerUp(touch(1, 0.2, 0.2, 1200, contactPx: 20));
    expect(committed, hasLength(1)); // the first stroke still committed
  });

  test('off mode: palm-sized contacts draw', () {
    controller.palmMode = 'off';
    controller.pointerDown(touch(1, 0.5, 0.5, 1000, contactPx: 280));
    controller.pointerUp(touch(1, 0.5, 0.5, 1100, contactPx: 280));
    expect(committed, hasLength(1));
    expect(controller.counters.palmSizeReject, 0);
  });
}
