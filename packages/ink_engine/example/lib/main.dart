// ink_engine demo — the full editor over a real platform store, playing a
// scripted pass through the tools: pen → highlighter → eraser → ruler →
// custom color picker → select/delete → image (insert/move/resize/delete)
// → accent flip → page ops. The script drives synthetic pointer events
// through the same pipeline
// as real input (engine → commit → undo), so the demo doubles as a smoke
// test and a repeatable subject for recording the README GIF. Humans can
// interact anytime; Replay restarts the script on a fresh notebook.

import 'dart:async';
import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/gestures.dart';
import 'package:material_ui/material_ui.dart';
import 'package:ink_engine/ink_engine.dart';
import 'package:ink_engine/ink_engine_flutter.dart';

const _blue = 0xFF2563EB;
const _red = 0xFFDC2626;

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final store = await createPlatformNoteStore();
  // MaterialApp wraps InkDemoApp here (not inside it) so the demo state's
  // own context sits BELOW a Navigator/Localizations — showModalBottomSheet
  // in the image picker needs that.
  runApp(MaterialApp(
    title: 'ink_engine demo',
    debugShowCheckedModeBanner: false,
    home: InkDemoApp(store: store),
  ));
}

class InkDemoApp extends StatefulWidget {
  const InkDemoApp({
    required this.store,
    this.autoPlay = true,
    this.doc,
    super.key,
  });

  final NoteStore store;

  /// false → no scripted demo (used by the smoke test)
  final bool autoPlay;

  /// inject a ready controller instead of the restart-created one (tests)
  final NoteDocController? doc;

  @override
  State<InkDemoApp> createState() => _InkDemoAppState();
}

class _InkDemoAppState extends State<InkDemoApp> {
  NoteDocController? _doc;
  int _accent = _blue;
  int _gen = 0; // bumps on restart — an in-flight script aborts on mismatch
  bool _playing = false;
  final _blueKey = GlobalKey();
  final _redKey = GlobalKey();
  final _thumbKeys = List<GlobalKey>.generate(3, (_) => GlobalKey());

  @override
  void initState() {
    super.initState();
    _restart();
  }

  @override
  void dispose() {
    _gen++;
    _doc?.dispose();
    super.dispose();
  }

  /// fresh notebook (unique id per launch) + editor + script
  Future<void> _restart() async {
    final gen = ++_gen;
    final override = widget.doc;
    if (override != null) {
      if (!mounted || gen != _gen) return;
      setState(() => _doc = override);
      return;
    }
    final nb = createNotebook('Ink engine demo');
    await widget.store.putNotebook(nb);
    final doc = NoteDocController(store: widget.store);
    await doc.load(nb.id);
    if (!mounted || gen != _gen) {
      doc.dispose();
      return;
    }
    setState(() => _doc = doc);
    if (widget.autoPlay) {
      unawaited(_playScript(doc, gen));
    }
  }

  // -- scripted demo ----------------------------------------------------

  int _t = 0; // script clock — synthetic events need monotonic timestamps

  Future<void> _pause(int ms, int gen) async {
    await Future<void>.delayed(Duration(milliseconds: ms));
    if (gen != _gen) throw const _Aborted();
  }

  Rect? _rectOf(Type type) {
    final root = WidgetsBinding.instance.rootElement;
    if (root == null) return null;
    Element? found;
    void visit(Element el) {
      if (found != null) return;
      if (el.widget.runtimeType == type) {
        found = el;
        return;
      }
      el.visitChildren(visit);
    }

    visit(root);
    final ro = found?.findRenderObject();
    if (ro is! RenderBox || !ro.attached || !ro.hasSize) return null;
    return ro.localToGlobal(Offset.zero) & ro.size;
  }

  /// the dock's current tool, read off the widget itself
  NoteTool? _dockTool() {
    final root = WidgetsBinding.instance.rootElement;
    if (root == null) return null;
    Element? found;
    void visit(Element el) {
      if (found != null) return;
      if (el.widget is ToolDock) {
        found = el;
        return;
      }
      el.visitChildren(visit);
    }

    visit(root);
    final w = found?.widget;
    return w is ToolDock ? w.tool : null;
  }

  /// tap a dock button and WAIT until the tool actually switched — the tap
  /// and the tool-change frame race the next synthetic stroke otherwise
  Future<void> _ensureTool(NoteTool tool, int dockIndex, int gen) async {
    for (var attempt = 0; attempt < 3; attempt++) {
      await _tapDock(dockIndex, gen);
      for (var i = 0; i < 10; i++) {
        await _pause(50, gen);
        if (_dockTool() == tool) return;
      }
    }
    throw const _Aborted();
  }

  /// a width-preset chip's rect, by its ValueKey
  Rect? _widthPresetRect(double w) {
    final root = WidgetsBinding.instance.rootElement;
    if (root == null) return null;
    Element? found;
    void visit(Element el) {
      if (found != null) return;
      final key = el.widget.key;
      if (key is ValueKey<String> && key.value == 'width:$w') {
        found = el;
        return;
      }
      el.visitChildren(visit);
    }

    visit(root);
    final ro = found?.findRenderObject();
    if (ro is! RenderBox || !ro.attached || !ro.hasSize) return null;
    return ro.localToGlobal(Offset.zero) & ro.size;
  }

  /// a widget's rect by its `ValueKey<String>` (palette dots, picker panel)
  Rect? _stringKeyRect(String value) {
    final root = WidgetsBinding.instance.rootElement;
    if (root == null) return null;
    Element? found;
    void visit(Element el) {
      if (found != null) return;
      final key = el.widget.key;
      if (key is ValueKey<String> && key.value == value) {
        found = el;
        return;
      }
      el.visitChildren(visit);
    }

    visit(root);
    final ro = found?.findRenderObject();
    if (ro is! RenderBox || !ro.attached || !ro.hasSize) return null;
    return ro.localToGlobal(Offset.zero) & ro.size;
  }

  Rect _rectOfKey(GlobalKey key) {
    final ctx = key.currentContext!;
    final ro = ctx.findRenderObject() as RenderBox;
    return ro.localToGlobal(Offset.zero) & ro.size;
  }

  /// the visible page box: centered, max 1200 wide, 12/16 padding (zoom is 1)
  Rect? _pageBox() {
    final stage = _rectOf(CanvasStage);
    final doc = _doc;
    if (stage == null || doc == null || doc.notebook == null) return null;
    final aspect = paperAspects[doc.notebook!.paper]!;
    final pageW = math.min(stage.width - 24, 1200.0);
    final pageH = pageW * aspect;
    return Rect.fromLTWH(
      stage.left + (stage.width - pageW) / 2,
      stage.top + 16,
      pageW,
      pageH,
    );
  }

  void _send(PointerEvent event) {
    GestureBinding.instance.handlePointerEvent(event);
  }

  Offset _pt(Rect page, double xF, double yF) =>
      Offset(page.left + xF * page.width, page.top + yF * page.height);

  /// down → paced moves → up (always > 300ms so the engine sees a stroke)
  Future<void> _stroke(
    Rect page,
    List<(double, double)> fracs, {
    int stepMs = 16,
    required int gen,
  }) async {
    final pts = [for (final (xF, yF) in fracs) _pt(page, xF, yF)];
    _send(PointerDownEvent(
      pointer: 3,
      kind: PointerDeviceKind.touch,
      position: pts.first,
      pressure: 0.4,
      timeStamp: Duration(milliseconds: _t),
    ));
    for (var i = 1; i < pts.length; i++) {
      await _pause(stepMs, gen);
      _t += stepMs;
      _send(PointerMoveEvent(
        pointer: 3,
        kind: PointerDeviceKind.touch,
        position: pts[i],
        pressure: 0.35 + 0.4 * math.sin(math.pi * i / (pts.length - 1)),
        timeStamp: Duration(milliseconds: _t),
      ));
    }
    await _pause(60, gen);
    _t += 60;
    _send(PointerUpEvent(
      pointer: 3,
      kind: PointerDeviceKind.touch,
      position: pts.last,
      timeStamp: Duration(milliseconds: _t),
    ));
    // yield so the arena-resolution microtask drains before the next down —
    // a same-turn down replaces the arena under the pending resolver
    await Future<void>.delayed(const Duration(milliseconds: 8));
  }

  /// pointer drag between two global points (picker thumbs) — paced moves,
  /// always an over-threshold gesture so the recognizers see a real drag
  Future<void> _drag(Offset from, Offset to, int gen) async {
    _send(PointerDownEvent(
      pointer: 3,
      kind: PointerDeviceKind.touch,
      position: from,
      pressure: 0.5,
      timeStamp: Duration(milliseconds: _t),
    ));
    for (var i = 1; i <= 10; i++) {
      await _pause(20, gen);
      _t += 20;
      _send(PointerMoveEvent(
        pointer: 3,
        kind: PointerDeviceKind.touch,
        position: Offset.lerp(from, to, i / 10)!,
        pressure: 0.5,
        timeStamp: Duration(milliseconds: _t),
      ));
    }
    await _pause(60, gen);
    _t += 60;
    _send(PointerUpEvent(
      pointer: 3,
      kind: PointerDeviceKind.touch,
      position: to,
      timeStamp: Duration(milliseconds: _t),
    ));
    await Future<void>.delayed(const Duration(milliseconds: 8));
  }

  Future<void> _tap(Offset global, int gen, {int holdMs = 90}) async {
    _send(PointerDownEvent(
      pointer: 3,
      kind: PointerDeviceKind.touch,
      position: global,
      pressure: 0.5,
      timeStamp: Duration(milliseconds: _t),
    ));
    await _pause(holdMs, gen);
    _t += holdMs;
    _send(PointerUpEvent(
      pointer: 3,
      kind: PointerDeviceKind.touch,
      position: global,
      timeStamp: Duration(milliseconds: _t),
    ));
    await Future<void>.delayed(const Duration(milliseconds: 8));
  }

  /// dock buttons are 40px squares, laid out left to right from the dock's
  /// left edge: pen(0) highlighter(1) eraser(2) select(3) image(4) ruler(5)
  Future<void> _tapDock(int buttonIndex, int gen) async {
    final dock = _rectOf(ToolDock);
    if (dock == null) throw const _Aborted();
    await _tap(Offset(dock.left + 20 + buttonIndex * 40, dock.center.dy), gen);
  }

  /// the live ruler's edge, read off the overlay itself: (ruler, cssW, cssH)
  (RulerState, double, double)? _rulerSpec() {
    final root = WidgetsBinding.instance.rootElement;
    if (root == null) return null;
    Element? found;
    void visit(Element el) {
      if (found != null) return;
      if (el.widget is RulerOverlay) {
        found = el;
        return;
      }
      el.visitChildren(visit);
    }

    visit(root);
    final w = found?.widget;
    return w is RulerOverlay ? (w.ruler, w.cssW, w.cssH) : null;
  }

  Future<void> _playScript(NoteDocController doc, int gen) async {
    _t = 0;
    setState(() => _playing = true);
    try {
      // let the editor lay out
      for (var i = 0; _pageBox() == null && i < 40; i++) {
        await _pause(100, gen);
      }
      final page = _pageBox();
      if (page == null) throw const _Aborted();

      // 1. two pen strokes (wave + arc)
      await _stroke(
        page,
        [
          for (var i = 0; i <= 25; i++)
            (0.18 + 0.24 * i / 25, 0.18 + 0.025 * math.sin(i / 3.2)),
        ],
        gen: gen,
      );
      await _pause(350, gen);
      await _stroke(
        page,
        [
          for (var i = 0; i <= 21; i++)
            (0.50 + 0.28 * i / 21, 0.16 + 0.14 * (i / 21) * (i / 21)),
        ],
        gen: gen,
      );
      await _pause(350, gen);

      // 2. highlighter swipe under the wave (thick preset so it reads on GIF)
      await _ensureTool(NoteTool.highlighter, 1, gen);
      final wide = _widthPresetRect(0.008);
      if (wide != null) await _tap(wide.center, gen);
      await _stroke(
        page,
        [for (var i = 0; i <= 15; i++) (0.15 + 0.45 * i / 15, 0.235)],
        stepMs: 28,
        gen: gen,
      );
      await _ensureTool(NoteTool.pen, 0, gen);
      final normal = _widthPresetRect(0.004);
      if (normal != null) await _tap(normal.center, gen);

      // 3. eraser pass through the wave
      await _ensureTool(NoteTool.eraser, 2, gen);
      await _stroke(
        page,
        [for (var i = 0; i <= 9; i++) (0.26 + 0.10 * i / 9, 0.181)],
        stepMs: 45,
        gen: gen,
      );
      await _ensureTool(NoteTool.pen, 0, gen);
      await _pause(300, gen);

      // 4. ruler: straight stroke along the edge, nudge, another
      await _tapDock(5, gen);
      await _pause(450, gen);
      final spec1 = _rulerSpec();
      if (spec1 != null) {
        final (ruler, cssW, cssH) = spec1;
        final line = rulerEdgeLine(ruler, cssW, cssH);
        await _stroke(
          page,
          [
            for (var i = 0; i <= 14; i++)
              (0.12 + 0.34 * i / 14, line.y0 - 0.004),
          ],
          gen: gen,
        );

        // drag the bar body down-right
        final bar = _pt(page, ruler.xF, ruler.yF);
        _send(PointerDownEvent(
          pointer: 3,
          kind: PointerDeviceKind.touch,
          position: bar,
          pressure: 0.5,
          timeStamp: Duration(milliseconds: _t),
        ));
        for (var i = 0; i < 10; i++) {
          await _pause(24, gen);
          _t += 24;
          _send(PointerMoveEvent(
            pointer: 3,
            kind: PointerDeviceKind.touch,
            position: bar + Offset(3.0 * (i + 1), 1.6 * (i + 1)),
            pressure: 0.5,
            timeStamp: Duration(milliseconds: _t),
          ));
        }
        await _pause(60, gen);
        _t += 60;
        _send(PointerUpEvent(
          pointer: 3,
          kind: PointerDeviceKind.touch,
          position: bar + const Offset(30, 16),
          timeStamp: Duration(milliseconds: _t),
        ));
        await _pause(350, gen);

        final spec2 = _rulerSpec();
        if (spec2 != null) {
          final (ruler2, cssW2, cssH2) = spec2;
          final line2 = rulerEdgeLine(ruler2, cssW2, cssH2);
          await _stroke(
            page,
            [
              for (var i = 0; i <= 12; i++)
                (0.20 + 0.28 * i / 12, line2.y0 - 0.004),
            ],
            gen: gen,
          );
        }
      }
      await _tapDock(5, gen); // ruler off
      await _pause(300, gen);

      // 4b. custom color: rainbow dot opens the picker → hue to violet, SV
      // to the full corner → Apply → a stroke in the picked ink
      final customDot = _stringKeyRect('dot:custom');
      if (customDot != null) {
        await _tap(customDot.center, gen);
        await _pause(500, gen);
        final hue = _stringKeyRect('picker:hue');
        if (hue != null) {
          await _drag(
              hue.center, hue.center + Offset(hue.width * 0.72, 0), gen);
        }
        final sv = _stringKeyRect('picker:sv');
        if (sv != null) {
          await _drag(sv.center, sv.topRight, gen);
        }
        final apply = _stringKeyRect('picker:apply');
        if (apply != null) await _tap(apply.center, gen);
        await _pause(300, gen);
        await _stroke(
          page,
          [
            for (var i = 0; i <= 18; i++)
              (0.16 + 0.30 * i / 18, 0.32 + 0.03 * math.sin(i / 2.5)),
          ],
          gen: gen,
        );
        await _pause(350, gen);
      }

      // 5. select the arc (mid-limb point), delete via the pill, undo, redo
      await _ensureTool(NoteTool.select, 3, gen);
      await _tap(_pt(page, 0.64, 0.196), gen);
      await _pause(450, gen);
      final dock = _rectOf(ToolDock);
      if (dock != null) {
        // the delete-selection pill floats 56px above the dock, centered
        await _tap(Offset(dock.center.dx, dock.top - 40), gen);
      }
      await _pause(350, gen);
      doc.undo();
      await _pause(450, gen);
      doc.redo();
      await _pause(350, gen);

      // 5b. image: insert from the demo picker → move → resize → delete
      await _tapDock(4, gen); // Image — opens the demo chooser sheet
      await _pause(650, gen);
      if (_thumbKeys[0].currentContext != null) {
        await _tap(_rectOfKey(_thumbKeys[0]).center, gen);
        await _pause(700, gen); // prepare → store → place → select
        final pb = _pageBox();
        if (pb != null) {
          // insertImageFrac places it centered at wFrac 0.5; the card is
          // 800×600 → aspect (h/w) 0.75
          final boxW = 0.5 * pb.width;
          final boxH = boxW * (600 / 800);
          List<(double, double)> drag(Offset a, Offset b, int n) => [
                for (var i = 0; i <= n; i++)
                  (
                    (a.dx + (b.dx - a.dx) * i / n - pb.left) / pb.width,
                    (a.dy + (b.dy - a.dy) * i / n - pb.top) / pb.height,
                  ),
              ];
          final center = Offset(
            pb.left + pb.width / 2,
            pb.top + pb.height / 2,
          );
          // move: drag the box center
          await _stroke(pb, drag(center, center + const Offset(90, 50), 8),
              gen: gen);
          await _pause(300, gen);
          // resize: drag the SE corner (box moved +90,+50)
          final se = Offset(
            pb.left + (pb.width - boxW) / 2 + boxW + 90,
            pb.top + (pb.height - boxH) / 2 + boxH + 50,
          );
          await _stroke(pb, drag(se, se + const Offset(60, 45), 8), gen: gen);
          await _pause(300, gen);
          // delete via the pill above the dock
          final dock2 = _rectOf(ToolDock);
          if (dock2 != null) {
            await _tap(Offset(dock2.center.dx, dock2.top - 40), gen);
          }
          await _pause(350, gen);
        }
      }
      await _ensureTool(NoteTool.pen, 0, gen); // back to pen

      // 6. accent flip — every chrome element recolors at runtime
      await _tap(_rectOfKey(_redKey).center, gen);
      await _pause(650, gen);

      // 7. second page, scribble, back
      await doc.addPage();
      await _pause(650, gen);
      final page2 = _pageBox();
      if (page2 != null) {
        await _stroke(
          page2,
          [
            for (var i = 0; i <= 18; i++)
              (0.30 + 0.26 * i / 18, 0.30 + 0.02 * math.sin(i / 2.4)),
          ],
          gen: gen,
        );
      }
      doc.setPageIndex(0);
      await _pause(500, gen);
      await _tap(_rectOfKey(_blueKey).center, gen);
      await _pause(1200, gen);
    } on _Aborted {
      // script superseded by a restart / teardown
    } finally {
      if (mounted && gen == _gen) {
        setState(() => _playing = false);
      }
    }
  }

  // -- demo image picker ---------------------------------------------------
  //
  // The package default (pickImageViaFileSelector) opens the OS chooser;
  // under `flutter run` on macOS the un-activated app may never surface
  // that panel. The demo ships its own in-app chooser over runtime-generated
  // cards — always works, and films cleanly for the README GIF — plus a
  // 'From file…' tile that hands off to the real OS chooser.

  Future<PickedImage?> _pickDemoImage() async {
    final choice = await showModalBottomSheet<int>(
      context: context,
      builder: (sheetContext) => SafeArea(
        child: SizedBox(
          height: 132,
          child: SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  for (var i = 0; i < 3; i++) ...[
                    DemoThumb(
                      key: _thumbKeys[i],
                      index: i,
                      onTap: () => Navigator.pop(sheetContext, i),
                    ),
                    const SizedBox(width: 12),
                  ],
                  _FromFileTile(
                    onTap: () => Navigator.pop(sheetContext, -1),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
    if (choice == null || !mounted) return null;
    if (choice == -1) return pickImageViaFileSelector();
    return PickedImage(
      bytes: await _demoCardPng(choice),
      mime: 'image/png',
      name: 'demo-card-$choice.png',
    );
  }

  /// 800×600 PNG drawn at runtime — no asset files in the example
  Future<Uint8List> _demoCardPng(int index) async {
    final recorder = ui.PictureRecorder();
    final canvas = ui.Canvas(recorder);
    paintDemoCard(canvas, const ui.Size(800, 600), index);
    final img = await recorder.endRecording().toImage(800, 600);
    final data = await img.toByteData(format: ui.ImageByteFormat.png);
    img.dispose();
    return data!.buffer.asUint8List();
  }

  // -- header + build ----------------------------------------------------

  @override
  Widget build(BuildContext context) {
    final doc = _doc;
    final theme = InkEditorTheme(core: InkTheme(accent: _accent));
    return Scaffold(
      backgroundColor: const Color(0xFFFFFFFF),
      body: SafeArea(
        child: Column(
          children: [
            Container(
              height: 44,
              padding: const EdgeInsets.symmetric(horizontal: 12),
              decoration: const BoxDecoration(
                border: Border(
                  bottom: BorderSide(color: Color(0xFFE2E8F0)),
                ),
              ),
              child: Row(
                children: [
                  const Text(
                    'ink_engine — Flutter editor',
                    style: TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                      color: Color(0xFF334155),
                    ),
                  ),
                  const Spacer(),
                  _accentChip(_blueKey, _blue, 'Blue'),
                  const SizedBox(width: 6),
                  _accentChip(_redKey, _red, 'Red'),
                  const SizedBox(width: 10),
                  TextButton.icon(
                    onPressed: _restart,
                    icon: const Icon(Icons.replay, size: 16),
                    label: Text(_playing ? 'Playing…' : 'Replay'),
                    style: TextButton.styleFrom(
                      visualDensity: VisualDensity.compact,
                    ),
                  ),
                ],
              ),
            ),
            Expanded(
              child: doc == null
                  ? const Center(child: CircularProgressIndicator())
                  : NoteEditorView(
                      doc: doc,
                      onClose: _restart,
                      theme: theme,
                      pickImage: _pickDemoImage,
                    ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _accentChip(GlobalKey key, int color, String label) {
    final selected = _accent == color;
    return GestureDetector(
      key: key,
      onTap: () => setState(() => _accent = color),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
        decoration: BoxDecoration(
          color: Color(color).withAlpha(selected ? 255 : 40),
          borderRadius: BorderRadius.circular(999),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w600,
            color: selected ? const Color(0xFFFFFFFF) : Color(color),
          ),
        ),
      ),
    );
  }
}

class _Aborted implements Exception {
  const _Aborted();
}

/// Shared artwork for the demo image cards (thumbnails + the inserted PNG).
class DemoThumb extends StatelessWidget {
  const DemoThumb({
    required this.index,
    required this.onTap,
    super.key,
  });

  final int index;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        width: 176,
        height: 112,
        decoration: BoxDecoration(
          border: Border.all(color: const Color(0xFFE2E8F0)),
          borderRadius: BorderRadius.circular(10),
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(10),
          child: CustomPaint(painter: _DemoCardPainter(index: index)),
        ),
      ),
    );
  }
}

/// 'From file…' tile — routes through the package default
/// [pickImageViaFileSelector] (native open dialog, image-filtered).
class _FromFileTile extends StatelessWidget {
  const _FromFileTile({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        width: 176,
        height: 112,
        decoration: BoxDecoration(
          color: const Color(0xFFF8FAFC),
          border: Border.all(color: const Color(0xFFCBD5E1)),
          borderRadius: BorderRadius.circular(10),
        ),
        child: const Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.folder_open_outlined,
                size: 34, color: Color(0xFF475569)),
            SizedBox(height: 8),
            Text(
              'From file…',
              style: TextStyle(fontSize: 13, color: Color(0xFF334155)),
            ),
          ],
        ),
      ),
    );
  }
}

void paintDemoCard(ui.Canvas canvas, ui.Size s, int index) {
  final bg = [
    const ui.Color(0xFF1E3A8A),
    const ui.Color(0xFF7C2D12),
    const ui.Color(0xFF134E4A)
  ][index % 3];
  final main = [
    const ui.Color(0xFF60A5FA),
    const ui.Color(0xFFEA580C),
    const ui.Color(0xFF2DD4BF)
  ][index % 3];
  final accent = [
    const ui.Color(0xFFFBBF24),
    const ui.Color(0xFFFED7AA),
    const ui.Color(0xFFF0FDFA)
  ][index % 3];
  canvas.drawRect(ui.Offset.zero & s, ui.Paint()..color = bg);
  switch (index % 3) {
    case 0: // sun over mountains
      canvas.drawCircle(
        ui.Offset(s.width * 0.72, s.height * 0.28),
        s.width * 0.09,
        ui.Paint()..color = accent,
      );
      final near = ui.Path()
        ..moveTo(0, s.height)
        ..lineTo(s.width * 0.38, s.height * 0.36)
        ..lineTo(s.width * 0.66, s.height)
        ..close();
      canvas.drawPath(near, ui.Paint()..color = main);
      final far = ui.Path()
        ..moveTo(s.width * 0.42, s.height)
        ..lineTo(s.width * 0.72, s.height * 0.52)
        ..lineTo(s.width, s.height)
        ..close();
      canvas.drawPath(far, ui.Paint()..color = main.withAlpha(170));
    case 1: // circle over a bar
      canvas.drawCircle(
        ui.Offset(s.width * 0.42, s.height * 0.42),
        s.width * 0.2,
        ui.Paint()..color = accent,
      );
      canvas.drawRRect(
        ui.RRect.fromRectAndRadius(
          ui.Rect.fromLTWH(
              s.width * 0.16, s.height * 0.74, s.width * 0.68, s.height * 0.12),
          const ui.Radius.circular(12),
        ),
        ui.Paint()..color = main,
      );
    default: // dot grid
      final dot = s.width * 0.045;
      for (var r = 0; r < 4; r++) {
        for (var c = 0; c < 6; c++) {
          canvas.drawCircle(
            ui.Offset(
              s.width * (0.14 + 0.15 * c),
              s.height * (0.2 + 0.2 * r),
            ),
            dot / 2,
            ui.Paint()..color = (r + c).isEven ? main : accent,
          );
        }
      }
  }
}

/// The picker thumbnail — same artwork as the inserted card.
class _DemoCardPainter extends CustomPainter {
  const _DemoCardPainter({required this.index});

  final int index;

  @override
  void paint(ui.Canvas canvas, ui.Size size) =>
      paintDemoCard(canvas, size, index);

  @override
  bool shouldRepaint(_DemoCardPainter oldDelegate) =>
      oldDelegate.index != index;
}
