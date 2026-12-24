// CanvasStage — the page surface: 6-layer paint stack, the engine input
// state machine, ruler straightening at commit, select-tool taps, two-finger
// pan and mouse-wheel scrolling. Responsive by construction: the page fills
// the available width (capped at 1200 css px) and zoom scales from there, so
// phones get a fitting page and desktops a centered sheet.
//
// Layers, top to bottom: ImageOverlay / RulerOverlay chrome · Listener+live
// ink · committed ink · committed highlighter · images · paper. The Listener
// is opaque so ink drags never leak into the scrollables below; overlays sit
// above it and claim their own touches.

import 'dart:math' as math;

import 'package:flutter/gestures.dart';
import 'package:flutter/widgets.dart';

import '../commit.dart';
import '../erase.dart';
import '../hit_test.dart';
import '../model.dart';
import '../ruler.dart';
import '../types.dart';
import 'engine.dart';
import 'image_cache.dart';
import 'underlay_cache.dart';
import '../underlay_doc.dart';
import 'image_overlay.dart';
import 'painters.dart';
import 'picture_cache.dart';
import 'ruler_overlay.dart';

/// Host callbacks — the view owns the document; the stage reports.
class CanvasStageCallbacks {
  /// finished stroke (straightened when the ruler caught it)
  final ValueChanged<NoteStroke> onCommitStroke;

  /// once per eraser drag — snapshot the page for undo
  final VoidCallback onEraseStart;

  /// authoritative pixel-erase delta
  final ValueChanged<EraseUpdate> onErase;

  /// select-tool tap on a stroke — null clears
  final ValueChanged<String?> onSelect;

  /// select-tool tap on an image — null clears
  final ValueChanged<String?> onSelectImage;

  /// snapshot the page before the first image drag delta
  final VoidCallback onImageEditStart;

  /// live image move/resize (host applies with snapshotUndo:false)
  final ValueChanged<NoteImageItem> onUpdateImage;
  final ValueChanged<String> onDeleteImage;

  /// first pencil activity — hosts persist it to arm 'strict' palm mode
  final VoidCallback? onPenSeen;

  /// every ruler drag delta
  final ValueChanged<RulerState> onRulerChange;

  const CanvasStageCallbacks({
    required this.onCommitStroke,
    required this.onEraseStart,
    required this.onErase,
    required this.onSelect,
    required this.onSelectImage,
    required this.onImageEditStart,
    required this.onUpdateImage,
    required this.onDeleteImage,
    required this.onRulerChange,
    this.onPenSeen,
  });
}

/// One page of the notebook, rendered and editable.
class CanvasStage extends StatefulWidget {
  const CanvasStage({
    required this.page,
    required this.tool,
    required this.style,
    required this.palmRejection,
    required this.zoom,
    required this.ruled,
    required this.ruler,
    required this.selectedImageId,
    required this.imageCache,
    this.underlayDoc,
    this.underlayCache,
    required this.callbacks,
    super.key,
  });

  final NotePage page;
  final NoteTool tool;
  final InkStyle style;

  /// 'auto' | 'strict' | 'off'
  final String palmRejection;
  final double zoom;

  /// ruled writing lines on plain paper
  final bool ruled;

  /// straightedge state — null hides the ruler
  final RulerState? ruler;

  /// select tool's current image (drives the overlay)
  final String? selectedImageId;

  /// shared decoded-bitmap LRU (host-scoped so thumbs and pages share)
  final ImageCacheFlutter imageCache;

  /// host-injected PDF renderer — when set, pages with an underlay paint
  /// the rendered PDF page instead of white paper (ruled lines suppressed)
  final UnderlayDoc? underlayDoc;

  /// raster cache for [underlayDoc] renders (owned by NoteEditorView)
  final UnderlayCacheFlutter? underlayCache;
  final CanvasStageCallbacks callbacks;

  @override
  State<CanvasStage> createState() => _CanvasStageState();
}

class _CanvasStageState extends State<CanvasStage> {
  final ScrollController _vScroll = ScrollController();
  final ScrollController _hScroll = ScrollController();

  /// touch pointers currently down (two-finger pan tracking), page-local px
  final Map<int, Offset> _touches = {};

  late InkEngineController _engine;
  List<NoteStroke> _strokes = const [];
  List<NoteImageItem> _images = const [];

  /// committed-layer picture cache + eraser punch buffer (both layers share)
  final PictureCache _pictures = PictureCache();
  final PunchBuffer _punches = PunchBuffer();

  /// page size at draw time — the engine's only view of the world
  CanvasTransform _transform = const CanvasTransform(cssW: 0, cssH: 0, dpr: 1);

  @override
  void initState() {
    super.initState();
    final page = widget.page;
    _strokes = page.strokes;
    _images = page.images;
    _engine = InkEngineController(
      pageAspect: page.aspect,
      getTransform: () => _transform,
      callbacks: InkCallbacks(
        onCommitStroke: _commitDraft,
        onEraseStart: widget.callbacks.onEraseStart,
        onErase: _onErase,
        onTap: _onTap,
        onCancel: () {},
        onPenSeen: widget.callbacks.onPenSeen,
      ),
    );
    _engine
      ..setProviders(
        strokeProvider: () => _strokes,
        imageProvider: () => _images,
      )
      ..tool = widget.tool
      ..style = widget.style
      ..palmMode = widget.palmRejection;
    _engine.punch.addListener(_recordPunch);
  }

  /// forward eraser punches to the committed painters (speculative clear
  /// until the authoritative re-record confirms them)
  void _recordPunch() {
    final p = _engine.punch.value;
    if (p != null) _punches.add(p);
  }

  @override
  void didUpdateWidget(CanvasStage oldWidget) {
    super.didUpdateWidget(oldWidget);
    _engine
      ..tool = widget.tool
      ..style = widget.style
      ..palmMode = widget.palmRejection;
    if (widget.page != oldWidget.page) {
      _strokes = widget.page.strokes;
      _images = widget.page.images;
      _engine
        ..aspect = widget.page.aspect
        ..invalidate();
    }
  }

  @override
  void dispose() {
    _engine.punch.removeListener(_recordPunch);
    _engine.dispose();
    _vScroll.dispose();
    _hScroll.dispose();
    super.dispose();
  }

  // -------------------------------------------------------------------------
  // engine callbacks
  // -------------------------------------------------------------------------

  /// ruler straightening: a draft that hugged the edge commits as a 2-point
  /// stroke (renders/exports/erases as a straight line)
  void _commitDraft(StrokeDraft draft) {
    final t = _transform;
    var points = draft.points;
    final ruler = widget.ruler;
    if (ruler != null && points.length >= 2) {
      final seg = straightenStroke(
        rulerEdgeLine(ruler, t.cssW, t.cssH),
        points,
        rulerTolPx,
        t.cssW,
        t.cssH,
      );
      if (seg != null) {
        final p0 = points.first;
        final p1 = points.last;
        points = [
          InkSample(x: seg.x0, y: seg.y0, p: p0.p, t: p0.t),
          InkSample(x: seg.x1, y: seg.y1, p: p1.p, t: p1.t),
        ];
      }
    }
    final stroke = buildStrokeFromDraft(
      StrokeDraft(
        points: points,
        style: draft.style,
        t0Ms: draft.t0Ms,
        t1Ms: draft.t1Ms,
      ),
      CommitCtx(
        cssW: t.cssW,
        dpr: t.dpr,
        aspect: widget.page.aspect,
      ),
    );
    _strokes = [..._strokes, stroke];
    widget.callbacks.onCommitStroke(stroke);
  }

  void _onErase(EraseUpdate update) {
    final dead = update.removedIds.toSet();
    _strokes = [
      ..._strokes.where((s) => !dead.contains(s.id)),
      ...update.added,
    ];
    widget.callbacks.onErase(update);
  }

  void _onTap(double xF, double yF) {
    if (widget.tool != NoteTool.select) return;
    final aspect = widget.page.aspect;
    final hit = findStrokeAt(_strokes, xF, yF, 0.01, aspect);
    if (hit != null) {
      widget.callbacks.onSelect(hit.id);
      widget.callbacks.onSelectImage(null);
      return;
    }
    // images sit below ink — only checked when no stroke was hit
    final img = findImageAt(_images, xF, yF, aspect);
    widget.callbacks.onSelectImage(img?.id);
    widget.callbacks.onSelect(null);
  }

  // -------------------------------------------------------------------------
  // pointer routing
  // -------------------------------------------------------------------------

  static String _kindOf(PointerDeviceKind kind) => switch (kind) {
        PointerDeviceKind.stylus => 'pen',
        PointerDeviceKind.touch => 'touch',
        _ => 'mouse',
      };

  InkPointerEvent _toInkEvent(PointerEvent e, double cssW, double cssH) {
    return InkPointerEvent(
      kind: _kindOf(e.kind),
      pointerId: e.pointer,
      pressure: e.pressure.clamp(0.0, 1.0),
      xF: (e.localPosition.dx / cssW).clamp(0.0, 1.0),
      yF: (e.localPosition.dy / cssH).clamp(0.0, 1.0),
      tMs: e.timeStamp.inMilliseconds.toDouble(),
      // touch contact major axis (logical px): radiusMax is touchMajor/2 on
      // Android; size covers platforms that report size but no radii. 0 on
      // platforms that report neither — the palm-size classifier stays inert.
      contactPx: math.max(e.size, e.radiusMax * 2),
    );
  }

  /// two-finger pan (Notability-style): track touch midpoints, deltas drive
  /// the scrollables. The engine still sees every event — its handoff logic
  /// decides whether the second touch is a pan or a stroke takeover.
  void _trackTouches(PointerEvent e, String phase, double cssW, double cssH) {
    if (_kindOf(e.kind) != 'touch') return;
    final local = Offset(
      (e.localPosition.dx / cssW).clamp(0.0, cssW),
      (e.localPosition.dy / cssH).clamp(0.0, cssH),
    );
    switch (phase) {
      case 'down':
        _touches[e.pointer] = local;
      case 'move':
        if (!_touches.containsKey(e.pointer)) return;
        if (_touches.length != 2) {
          _touches[e.pointer] = local;
          return;
        }
        final ids = _touches.keys.toList();
        final before = Offset(
          (_touches[ids[0]]!.dx + _touches[ids[1]]!.dx) / 2,
          (_touches[ids[0]]!.dy + _touches[ids[1]]!.dy) / 2,
        );
        _touches[e.pointer] = local;
        final after = Offset(
          (_touches[ids[0]]!.dx + _touches[ids[1]]!.dx) / 2,
          (_touches[ids[0]]!.dy + _touches[ids[1]]!.dy) / 2,
        );
        final dx = after.dx - before.dx;
        final dy = after.dy - before.dy;
        if (_vScroll.hasClients) {
          _vScroll.jumpTo((_vScroll.offset - dy).clamp(
            0.0,
            _vScroll.position.maxScrollExtent,
          ));
        }
        if (_hScroll.hasClients) {
          _hScroll.jumpTo((_hScroll.offset - dx).clamp(
            0.0,
            _hScroll.position.maxScrollExtent,
          ));
        }
      default:
        _touches.remove(e.pointer);
    }
  }

  void _onPointerSignal(PointerSignalEvent e) {
    if (e is PointerScrollEvent) {
      final delta = e.scrollDelta.dy;
      if (delta != 0 && _vScroll.hasClients) {
        _vScroll.jumpTo((_vScroll.offset + delta).clamp(
          0.0,
          _vScroll.position.maxScrollExtent,
        ));
      }
    }
  }

  // -------------------------------------------------------------------------
  // build
  // -------------------------------------------------------------------------

  @override
  Widget build(BuildContext context) {
    final page = widget.page;
    final aspect = page.aspect > 0 ? page.aspect : 1.0;
    return LayoutBuilder(
      builder: (context, constraints) {
        // responsive: page fits the lane (min 200px), 1200 css px max,
        // zoom scales from there — phones get a fitting page
        final availW =
            math.max(200.0, math.min(constraints.maxWidth - 24, 1200.0));
        final cssW = math.min(availW, 1200) * widget.zoom;
        final cssH = cssW * aspect;
        final dpr = math.min(MediaQuery.devicePixelRatioOf(context), 2.0);
        _transform = CanvasTransform(cssW: cssW, cssH: cssH, dpr: dpr);
        _engine
          ..aspect = aspect
          ..ruler = widget.ruler == null
              ? null
              : rulerEdgeLine(widget.ruler!, cssW, cssH);

        final ruler = widget.ruler;
        NoteImageItem? selectedImage;
        if (widget.selectedImageId != null) {
          for (final i in _images) {
            if (i.id == widget.selectedImageId) {
              selectedImage = i;
              break;
            }
          }
        }
        return SingleChildScrollView(
          controller: _vScroll,
          physics: const NeverScrollableScrollPhysics(),
          child: ConstrainedBox(
            constraints: BoxConstraints(
              minHeight:
                  constraints.maxHeight.isFinite ? constraints.maxHeight : 0,
            ),
            child: SingleChildScrollView(
              controller: _hScroll,
              scrollDirection: Axis.horizontal,
              physics: const NeverScrollableScrollPhysics(),
              child: ConstrainedBox(
                constraints: BoxConstraints(minWidth: constraints.maxWidth),
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(12, 16, 12, 4),
                  child: Column(
                    children: [
                      SizedBox(
                        width: cssW,
                        height: cssH,
                        child: Stack(
                          clipBehavior: Clip.none,
                          children: [
                            Positioned.fill(
                              child: DecoratedBox(
                                decoration: const BoxDecoration(
                                  color: Color(0xFFFFFFFF),
                                  boxShadow: [
                                    BoxShadow(
                                        blurRadius: 6,
                                        color: Color(0x14000000)),
                                  ],
                                ),
                                child: CustomPaint(
                                  painter: UnderlayLayerPainter(
                                    page: page,
                                    doc: widget.underlayDoc,
                                    cache: widget.underlayCache,
                                    ruled: widget.ruled,
                                  ),
                                  foregroundPainter: ImageLayerPainter(
                                    page: page,
                                    cache: widget.imageCache,
                                  ),
                                ),
                              ),
                            ),
                            Positioned.fill(
                              child: CustomPaint(
                                painter: CommittedLayerPainter(
                                  page: page,
                                  cache: _pictures,
                                  punches: _punches,
                                  engine: _engine,
                                  highlightLayer: true,
                                ),
                              ),
                            ),
                            Positioned.fill(
                              child: CustomPaint(
                                painter: CommittedLayerPainter(
                                  page: page,
                                  cache: _pictures,
                                  punches: _punches,
                                  engine: _engine,
                                  highlightLayer: false,
                                ),
                              ),
                            ),
                            // ink input + live stroke — the Listener is
                            // opaque: drags never leak into the scrollables
                            Positioned.fill(
                              child: Listener(
                                behavior: HitTestBehavior.opaque,
                                onPointerDown: (e) {
                                  _trackTouches(e, 'down', cssW, cssH);
                                  _engine
                                      .pointerDown(_toInkEvent(e, cssW, cssH));
                                },
                                onPointerMove: (e) {
                                  _trackTouches(e, 'move', cssW, cssH);
                                  _engine
                                      .pointerMove(_toInkEvent(e, cssW, cssH));
                                },
                                onPointerUp: (e) {
                                  _trackTouches(e, 'up', cssW, cssH);
                                  _engine.pointerUp(_toInkEvent(e, cssW, cssH));
                                },
                                onPointerCancel: (e) {
                                  _trackTouches(e, 'cancel', cssW, cssH);
                                  _engine.pointerCancel(
                                      _toInkEvent(e, cssW, cssH));
                                },
                                onPointerHover: (e) =>
                                    // pen-hover palm-window refresh (web parity)
                                    _engine.pointerMove(
                                        _toInkEvent(e, cssW, cssH)),
                                onPointerSignal: _onPointerSignal,
                                child: CustomPaint(
                                  painter:
                                      LiveInkPainter(engine: _engine, dpr: dpr),
                                ),
                              ),
                            ),
                            if (widget.tool == NoteTool.select &&
                                selectedImage != null)
                              ImageOverlay(
                                item: selectedImage,
                                cssW: cssW,
                                cssH: cssH,
                                onEditStart: widget.callbacks.onImageEditStart,
                                onUpdateImage: widget.callbacks.onUpdateImage,
                                onDeleteImage: () {
                                  // closure loses the null promotion — pin it
                                  final img = selectedImage;
                                  if (img != null) {
                                    widget.callbacks.onDeleteImage(img.id);
                                  }
                                },
                              ),
                            if (ruler != null)
                              RulerOverlay(
                                ruler: ruler,
                                cssW: cssW,
                                cssH: cssH,
                                viewportW: constraints.maxWidth,
                                viewportH: constraints.maxHeight,
                                onRulerChange: widget.callbacks.onRulerChange,
                              ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        'Page ${page.order + 1}',
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          fontSize: 12,
                          color: Color(0xFF94A3B8),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}
