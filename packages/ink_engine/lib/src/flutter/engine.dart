// InkEngineController — the pointer state machine (port of the web engine).
// Deliberately dart:ui-free: the host widget maps PointerEvents into neutral
// [InkPointerEvent]s, and painters consume the immutable [LiveInkSnapshot]
// this controller publishes, so the whole machine unit-tests without a
// Flutter binding.
//
// Performance rules baked in (web parity):
//   - zero per-sample allocation beyond the snapshot copy painters need
//   - page rect bookkeeping does not exist — fractions arrive pre-mapped
//   - the live snapshot fires once per processed batch; painters repaint
// Smoothness: live strokes are true quadratic curves through sample
// midpoints; handwriting dots (pen taps) commit as ink — only select
// treats taps as taps; iOS-style pointercancel mid-word commits the partial
// stroke instead of discarding user ink.

import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/foundation.dart' show ValueNotifier;

import '../erase.dart';
import '../hit_test.dart';
import '../model.dart';
import '../palm_rejection.dart';
import '../predict.dart';
import '../ruler.dart';
import '../types.dart';
import '../width.dart';
import 'ink_renderer.dart' show InkPt;

export 'ink_renderer.dart' show InkPt;

/// Max stroke duration (ms) for a contact to count as a tap.
const double tapMaxDurationMs = 300;

/// Max travel (CSS px) for a contact to count as a tap.
const double tapMaxTravelPx = 9;

/// Samples closer than this (CSS px) to the previous one are dropped.
const double decimateMinDistPx = 1.2;

/// Pixel-eraser radius in virtual page px (fraction coords x 1000).
const double eraserRadiusPx = 18;

/// Below this much travel a cancelled stroke is discarded, not committed.
const double cancelCommitTravelPx = 12;

/// How long a buffered overlapping contact waits for the active stroke to end.
const Duration handoffTimeoutMs = Duration(milliseconds: 400);

/// A neutral pointer event — the widget maps platform events into this;
/// tests build them synthetically. [kind] matches the width pipeline's
/// string contract: 'pen' | 'touch' | 'mouse'.
class InkPointerEvent {
  /// 'pen' | 'touch' | 'mouse'
  final String kind;

  /// stable pointer id (Flutter event.pointer)
  final int pointerId;

  /// raw pressure 0..1 (mouse/touch report 0 or 1; width pipeline normalizes)
  final double pressure;

  /// page fractions, already clamped 0..1 by the widget
  final double xF;
  final double yF;

  /// event timestamp in ms, consistent within a session (velocity + taps)
  final double tMs;

  /// touch contact major axis in logical px (0 = platform doesn't report
  /// it) — feeds the palm-size classifier; the widget fills it from
  /// PointerEvent.size / radiusMax, which Android digitizers report.
  final double contactPx;

  /// Constant events make test fixtures cheap.
  const InkPointerEvent({
    required this.kind,
    required this.pointerId,
    required this.pressure,
    required this.xF,
    required this.yF,
    required this.tMs,
    this.contactPx = 0,
  });
}

/// Host callbacks — the same seams the web engine exposes.
class InkCallbacks {
  /// finished stroke (pointer-up). Host converts fractions + widthsPx.
  final void Function(StrokeDraft draft) onCommitStroke;

  /// once per eraser drag — host snapshots the page for undo
  final void Function() onEraseStart;

  /// pixel-erase delta, throttled during the drag and once at the end
  final void Function(EraseUpdate update) onErase;

  /// tap (short, small movement) — select / tap-to-place
  final void Function(double xF, double yF) onTap;

  /// cancelled with too little ink to save — host may clean up
  final void Function() onCancel;

  /// first pencil activity of this engine's life — hosts persist it so
  /// "Pencil only" palm rejection can arm instantly on the next visit
  final void Function()? onPenSeen;

  /// Constant callbacks make test fixtures cheap.
  const InkCallbacks({
    required this.onCommitStroke,
    required this.onEraseStart,
    required this.onErase,
    required this.onTap,
    required this.onCancel,
    this.onPenSeen,
  });
}

/// One painted quadratic segment of the live stroke (page fractions).
class LiveSegment {
  final InkPt p0;
  final InkPt control;
  final InkPt p1;

  /// backing px width of this segment
  final double widthBackingPx;

  const LiveSegment(this.p0, this.control, this.p1, this.widthBackingPx);
}

/// First-touch dot of the live stroke.
class LiveDot {
  final InkPt p;
  final double widthBackingPx;

  const LiveDot(this.p, this.widthBackingPx);
}

/// Ruler straightened preview (replaces the freehand segments while active).
class StraightPreview {
  final InkPt a;
  final InkPt b;
  final double widthBackingPx;

  const StraightPreview(this.a, this.b, this.widthBackingPx);
}

/// Predicted tip segment (pen only, not while ruler-straightening).
class PredSegment {
  final InkPt a;
  final InkPt b;
  final double widthBackingPx;

  const PredSegment(this.a, this.b, this.widthBackingPx);
}

/// Eraser ring position (page fractions; radius derives from the transform).
class EraseTip {
  final InkPt p;

  const EraseTip(this.p);
}

/// Per-sample render state for the live painter. Immutable snapshot; fires
/// on [InkEngineController.live] once per processed batch.
class LiveInkSnapshot {
  final NoteTool tool;
  final InkStyle style;
  final List<LiveSegment> segments;
  final LiveDot? dot;
  final StraightPreview? straight;
  final PredSegment? pred;
  final EraseTip? eraseTip;

  const LiveInkSnapshot({
    required this.tool,
    required this.style,
    this.segments = const [],
    this.dot,
    this.straight,
    this.pred,
    this.eraseTip,
  });

  const LiveInkSnapshot.empty()
      : this(
            tool: NoteTool.pen,
            style: const InkStyle(
                kind: InkToolKind.pen, color: '#1f2937', widthFrac: 0.004));

  bool get isEmpty =>
      segments.isEmpty && dot == null && straight == null && pred == null;
}

/// One destination-out punch the committed painters apply immediately (the
/// throttled [InkCallbacks.onErase] confirms the authoritative state later).
class ErasePunch {
  final double xF;
  final double yF;

  /// bumps on every punch so repeated hits re-notify
  final int generation;

  const ErasePunch(this.xF, this.yF, this.generation);
}

/// Diagnostics: how strokes reached ink, and how overlapped contacts were
/// resolved. Per-controller (tests assert on a fresh instance).
class InkCounters {
  /// committed at a normal pointerup
  int normalUp = 0;

  /// committed by rollover (old stroke ended, buffered contact replayed)
  int rollover = 0;

  /// committed standalone because it finished its own gesture while buffered
  int gestureCommit = 0;

  /// buffered contact lifted with too little travel — dropped (kept at 0 for
  /// web parity: zero-travel buffered contacts commit as dots, not drops)
  int grazeDrop = 0;

  /// buffered contact given up after the handoff timeout (active stroke held)
  int timeoutDrop = 0;

  /// cancelled with enough ink — partial committed
  int cancelCommit = 0;

  /// cancelled with too little ink — dropped
  int cancelDrop = 0;

  /// second pen contact took over from an unfinished stroke
  int penTakeover = 0;

  /// touch contact rejected by SIZE (palm-sized) or strict second-contact rule
  int palmSizeReject = 0;
}

/// Buffered overlapping contact (fast handwriting vs two-finger pan).
class _Pending {
  final int pointerId;
  final String pointerType;
  final InkPt pt;
  final double pressure;
  final double t;
  final double t0Clock;
  final List<_PendingMove> moves;
  Timer? timeout;
  _Pending({
    required this.pointerId,
    required this.pointerType,
    required this.pt,
    required this.pressure,
    required this.t,
    required this.t0Clock,
  }) : moves = [];

  void cancelTimer() => timeout?.cancel();
}

class _PendingMove {
  final InkPt pt;
  final double pressure;
  final double t;
  const _PendingMove(this.pt, this.pressure, this.t);
}

/// The pointer state machine. One instance per editor surface.
class InkEngineController {
  InkEngineController({
    required this.callbacks,
    required this.getTransform,
    double Function()? clock,
    double pageAspect = 1.4142,
  })  : _clockFn = clock ?? _defaultClock,
        _aspect = pageAspect,
        live = ValueNotifier<LiveInkSnapshot>(const LiveInkSnapshot.empty()),
        punch = ValueNotifier<ErasePunch?>(null);

  final InkCallbacks callbacks;
  final CanvasTransform Function() getTransform;
  final ValueNotifier<LiveInkSnapshot> live;

  /// destination-out punches for the committed painters (eraser only)
  final ValueNotifier<ErasePunch?> punch;
  final InkCounters counters = InkCounters();

  double Function() _clockFn;
  double _aspect;
  NoteTool _tool = NoteTool.pen;
  InkStyle _style =
      const InkStyle(kind: InkToolKind.pen, color: '#1f2937', widthFrac: 0.004);
  String _palmRejection = 'auto'; // 'auto' | 'strict' | 'off'
  bool _penSeenReported = false;
  List<NoteStroke> Function()? _strokeProvider;
  List<NoteShapeItem> Function()? _shapeProvider;
  List<NoteImageItem> Function()? _imageProvider;

  static final Stopwatch _stopwatch = Stopwatch()..start();
  static double _defaultClock() => _stopwatch.elapsedMilliseconds.toDouble();

  // active stroke state
  int? _activeId;
  String? _activePointerType;
  List<InkSample> _samples = [];
  double _lastWidthPx = 0;
  double _lastPressure = 0.5;
  double _downAt = 0;
  double _travelPx = 0;

  /// last curve anchor (fractions) — quadratic segments start here
  InkPt? _lastMid;
  double _eraseNotifiedAt = 0;
  bool _eraseStarted = false;

  /// unflushed pixel-erase delta (pieces may be re-split within a drag)
  Set<String> _pendingRemoved = {};
  Map<String, NoteStroke> _pendingAdded = {};

  /// authoritative stroke list for the active eraser drag — every sample
  /// sees fresh geometry (the host applies flushed deltas asynchronously)
  List<NoteStroke>? _workingStrokes;
  List<NoteShapeItem>? _workingShapes;
  List<NoteImageItem>? _workingImages;

  /// eraser tip position — ink samples aren't pushed while erasing, so the
  /// ring needs its own tracker or it freezes at the touch-down point
  InkPt? _lastErasePt;
  double _strokeT0Ms = 0;

  /// ruler straightedge (drawing edge in fractions) — strokes hugging it straighten
  RulerEdge? _rulerEdge;

  /// the active stroke is being straightened along the ruler
  bool _rulerStroke = false;

  // live snapshot scratch (rebuilt into LiveInkSnapshot per batch)
  final List<LiveSegment> _liveSegments = [];
  LiveDot? _liveDot;
  StraightPreview? _straightPreview;
  PredSegment? _predTip;
  int _punchGen = 0;

  /// Lazy stroke handoff. Writing fast (e.g. the W in "AWS"), iPadOS delivers
  /// the next contact's down BEFORE the previous up — the old code dropped
  /// that stroke entirely. Instead: hold the new contact briefly; if the old
  /// stroke lifts right away it was fast handwriting → replay the buffered
  /// contact as a real stroke; if it keeps going it was a two-finger pan →
  /// discard the buffered contact (pan keeps working).
  _Pending? _pending;

  // -------------------------------------------------------------------------
  // settings
  // -------------------------------------------------------------------------

  /// Page aspect changes per page (underlay pages) — update anytime.
  set aspect(double a) => _aspect = a;

  set tool(NoteTool t) {
    if (t != _tool) {
      // switching mid-stroke shouldn't corrupt the active stroke
      cancelActive();
      _tool = t;
    }
  }

  set style(InkStyle s) => _style = s;

  set palmMode(String mode) => _palmRejection = mode;

  /// Ruler straightedge (fraction endpoints of the drawing edge); null = off.
  set ruler(RulerEdge? edge) => _rulerEdge = edge;

  set clock(double Function() fn) => _clockFn = fn;

  void setProviders({
    required List<NoteStroke> Function() strokeProvider,
    List<NoteShapeItem> Function()? shapeProvider,
    List<NoteImageItem> Function()? imageProvider,
  }) {
    _strokeProvider = strokeProvider;
    _shapeProvider = shapeProvider;
    _imageProvider = imageProvider;
  }

  double _clock() => _clockFn();

  double _pxPerWidth() {
    final t = getTransform();
    return t.cssW * t.dpr;
  }

  /// monotonic wall-ish ms for palm-rejection bookkeeping
  static int _wallNow() => DateTime.now().millisecondsSinceEpoch;

  /// fire onPenSeen once — hosts persist the flag to pre-arm strict mode on
  /// future visits (see [InkCallbacks.onPenSeen])
  void _reportPenSeen() {
    if (_penSeenReported) return;
    _penSeenReported = true;
    callbacks.onPenSeen?.call();
  }

  // -------------------------------------------------------------------------
  // live snapshot plumbing
  // -------------------------------------------------------------------------

  void _pushLive() {
    live.value = LiveInkSnapshot(
      tool: _tool,
      style: _style,
      segments: List.of(_liveSegments),
      dot: _liveDot,
      straight: _straightPreview,
      pred: _predTip,
      eraseTip: _lastErasePt == null ? null : EraseTip(_lastErasePt!),
    );
  }

  void _clearLive() {
    _liveSegments.clear();
    _liveDot = null;
    _straightPreview = null;
    _predTip = null;
    _lastErasePt = null;
    _pushLive();
  }

  void _clearPrediction() {
    if (_predTip == null) return;
    _predTip = null;
    _pushLive();
  }

  void commitDraft() {
    final draft = StrokeDraft(
      points: _samples,
      style: InkStyle(
          kind: _style.kind, color: _style.color, widthFrac: _style.widthFrac),
      t0Ms: _strokeT0Ms,
      t1Ms: _clock(),
    );
    _samples = [];
    _lastMid = null;
    _lastWidthPx = 0;
    callbacks.onCommitStroke(draft);
  }

  // -------------------------------------------------------------------------
  // pointer handlers
  // -------------------------------------------------------------------------

  void pointerDown(InkPointerEvent e) {
    if (e.kind == 'pen') {
      // session-global: survives controller recreation when the host opens
      // another note — a resting palm must stay rejected on the new page too
      notePenActivity(_wallNow());
      _reportPenSeen();
    }
    if (_activeId != null && e.pointerId == _activeId) {
      return; // one stroke per pointer
    }
    if (_tool != NoteTool.pen &&
        _tool != NoteTool.highlighter &&
        _tool != NoteTool.eraser &&
        _tool != NoteTool.select) {
      // text/shape/image are handled by the host, not the engine
      return;
    }
    // Palm rejection. 'auto': while a pencil has been seen recently, touch is
    // treated as a palm — the window is refreshed by pen CONTACT and by pen
    // HOVER (moves above the glass), so it stays alive while the pen is in
    // hand on devices that report hover. 'strict': once a pencil has been
    // seen at all, touch NEVER draws — for pencils that don't emit hover
    // events (pre-M2 iPads), where a window heuristic can't tell a resting
    // palm from a deliberate finger. 'off': everything draws.
    final touchIsPalm = e.kind == 'touch' &&
        ((_palmRejection == 'auto' && palmRejectsTouch(_wallNow())) ||
            (_palmRejection == 'strict' && penSeenThisSession()));
    if (touchIsPalm) return;

    // Pen-less tablets (Galaxy Tab A7 Lite + capacitive stylus, finger
    // writers) never emit stylus events, so the window above is inert there.
    // The digitizer still tells palm from pen by CONTACT SIZE — see
    // palm_rejection.dart. Strict adds a crude guarantee for devices whose
    // size reports are unusable: while a stroke is in flight, ANY second
    // touch is a palm (fast-writing handoff is sacrificed there).
    if (e.kind == 'touch' && _palmRejection != 'off') {
      noteContactSize(e.contactPx);
      final strictSecond = _palmRejection == 'strict' && _activeId != null;
      if (strictSecond || palmSizedContact(e.contactPx)) {
        counters.palmSizeReject++;
        return;
      }
    }

    // Another stroke is still in flight — hand off instead of dropping.
    if (_activeId != null) {
      final drawsInk = _tool == NoteTool.pen || _tool == NoteTool.highlighter;
      if (!drawsInk) return; // eraser/select: a second contact is a gesture
      if (e.kind == 'pen') {
        // a second pen contact means the first pen's up was lost — commit
        // what it drew and take over immediately (pens can't multi-touch)
        counters.penTakeover++;
        finishActiveStroke();
      } else {
        // touch-on-touch: could be fast handwriting (lift lag) OR the start
        // of a two-finger pan — decide lazily when the old stroke ends
        _beginPendingHandoff(e);
        return;
      }
    }

    _startStroke(e.pointerId, e.kind, InkPt(e.xF, e.yF),
        effectivePressure(e.pressure, e.kind), e.tMs);
  }

  /// Common stroke-start state (pointerdown + buffered-handoff activation).
  void _startStroke(
      int pointerId, String pointerType, InkPt pt, double pressure, double t) {
    _activeId = pointerId;
    _activePointerType = pointerType;
    // ruler straightening applies to ink strokes only, decided at stroke start
    _rulerStroke = _rulerEdge != null &&
        (_tool == NoteTool.pen || _tool == NoteTool.highlighter);
    _samples = [];
    _pendingRemoved = {};
    _pendingAdded = {};
    _eraseStarted = false;
    _travelPx = 0;
    _downAt = t;
    _strokeT0Ms = _clock();
    _lastMid = null;
    _lastPressure = pressure;
    // wf = the wet dot's width — commit reuses it so the committed dot is
    // the same size as the one just drawn
    _samples.add(
        InkSample(x: pt.x, y: pt.y, p: pressure, t: t, wf: _style.widthFrac));

    // fresh live snapshot: dot or eraser ring
    _liveSegments.clear();
    _straightPreview = null;
    _predTip = null;
    if (_tool == NoteTool.eraser || _tool == NoteTool.select) {
      _lastErasePt = pt;
      _liveDot = null;
      _pushLive();
      return; // ring drawn on move
    }
    _lastErasePt = null;
    final base = _style.widthFrac * _pxPerWidth();
    final w = _style.kind == InkToolKind.highlighter ? base * 4.5 : base;
    _liveDot = LiveDot(pt, w);
    _pushLive();
  }

  // --- stroke handoff (fast writing vs two-finger pan) -----------------------

  void _beginPendingHandoff(InkPointerEvent e) {
    // never hold two buffered contacts — flush the earlier one (commits its
    // partial travel; ultra-fast writing can land S before W lifts)
    _commitPendingGesture();
    final pending = _Pending(
      pointerId: e.pointerId,
      pointerType: e.kind,
      pt: InkPt(e.xF, e.yF),
      pressure: effectivePressure(e.pressure, e.kind),
      t: e.tMs,
      t0Clock: _clock(),
    );
    pending.timeout = Timer(handoffTimeoutMs, () => _resolvePending(false));
    _pending = pending;
  }

  /// The buffered contact completed its own gesture (down → travel → up)
  /// while the previous stroke was still active — commit it. Every contact is
  /// ink, same rule as the normal up path: dots and short taps commit too
  /// (the dot of an "i" travels under 12px — a travel threshold here ate
  /// exactly those).
  void _commitPendingGesture() {
    final p = _pending;
    if (p == null) return;
    p.cancelTimer();
    _pending = null;
    final pts = <InkSample>[
      InkSample(x: p.pt.x, y: p.pt.y, p: p.pressure, t: p.t),
    ];
    var lastP = p.pressure;
    for (final m in p.moves) {
      final pressure =
          smoothPressure(lastP, effectivePressure(m.pressure, p.pointerType));
      pts.add(InkSample(x: m.pt.x, y: m.pt.y, p: pressure, t: m.t));
      lastP = pressure;
    }
    counters.gestureCommit++;
    callbacks.onCommitStroke(StrokeDraft(
      points: pts,
      style: InkStyle(
          kind: _style.kind, color: _style.color, widthFrac: _style.widthFrac),
      t0Ms: p.t0Clock,
      t1Ms: _clock(),
    ));
  }

  void _discardPending() {
    final p = _pending;
    if (p == null) return;
    p.cancelTimer();
    _pending = null;
  }

  /// The in-flight stroke ended: [commitOld] true → it was fast handwriting,
  /// replay the buffered contact as a real stroke; false → pan, drop it.
  void _resolvePending(bool commitOld) {
    final p = _pending;
    if (p == null) return;
    p.cancelTimer();
    _pending = null;
    if (!commitOld) {
      counters.timeoutDrop++;
      return;
    }
    if (_activeId != null) finishActiveStroke();
    _startStroke(p.pointerId, p.pointerType, p.pt, p.pressure, p.t);
    for (final m in p.moves) {
      _applyMove(m.pt, m.pressure, p.pointerType, m.t);
    }
    counters.rollover++;
  }

  /// Commit/flush the in-flight stroke without a pointerup — a new contact
  /// took over (pen rollover / confirmed handwriting handoff).
  void finishActiveStroke() {
    _activeId = null;
    _activePointerType = null;
    _clearPrediction();
    _clearLive();
    if (_tool == NoteTool.eraser) {
      _flushErase(true, _wallNow().toDouble());
    } else if (_tool == NoteTool.select) {
      _samples = [];
      _lastMid = null;
    } else {
      if (_samples.isNotEmpty) commitDraft();
    }
    _pendingRemoved = {};
    _pendingAdded = {};
    _workingStrokes = null;
    _workingShapes = null;
    _workingImages = null;
    _eraseStarted = false;
  }

  void pointerMove(InkPointerEvent e) {
    // pen hover (no contact) keeps the palm-reject window alive — this runs
    // BEFORE the active-pointer early-return so in-hand pens refresh even
    // while not drawing
    if (e.kind == 'pen') {
      notePenActivity(_wallNow());
      _reportPenSeen();
    }
    final pending = _pending;
    if (pending != null && e.pointerId == pending.pointerId) {
      // buffered handoff contact — record, don't ink (yet)
      pending.moves.add(_PendingMove(InkPt(e.xF, e.yF), e.pressure, e.tMs));
      return;
    }
    if (_activeId != e.pointerId) return;
    _applyMove(InkPt(e.xF, e.yF), e.pressure, e.kind, e.tMs);

    if (_tool == NoteTool.eraser) {
      _pushLive(); // ring follows the tip
      return;
    }

    // prediction ahead of the tip (pen only — touch prediction feels wrong);
    // off while the ruler straightens — the tip tracks the edge instead
    if (_activePointerType == 'pen' && !_rulerStroke) {
      _drawPrediction(e.tMs);
    }
  }

  /// One move sample → travel tracking, decimation, width, live paint.
  /// Shared by pointerMove and buffered-handoff replay.
  void _applyMove(
      InkPt pt, double rawPressure, String pointerType, double timeStamp) {
    if (_tool == NoteTool.eraser) {
      _lastErasePt = pt;
      _handleEraseAt(pt.x, pt.y, timeStamp);
      return;
    }
    final last = _samples.isNotEmpty ? _samples[_samples.length - 1] : null;
    if (last == null) return;
    final t = getTransform();
    final dxPx = (pt.x - last.x).abs() * t.cssW;
    final dyPx = (pt.y - last.y).abs() * t.cssH;
    final dist = math.sqrt(dxPx * dxPx + dyPx * dyPx);
    _travelPx += dist;
    if (_tool == NoteTool.select) return; // tap-only: track travel, no ink
    if (dist < decimateMinDistPx) return;
    final dtMs = (timeStamp - last.t) < 1 ? 1.0 : timeStamp - last.t;
    final speed = dist / dtMs;
    final pressure = smoothPressure(
        _lastPressure, effectivePressure(rawPressure, pointerType));
    _lastPressure = pressure;
    // width of THIS segment
    final base = _style.widthFrac * _pxPerWidth();
    final w = _style.kind == InkToolKind.highlighter
        ? base * 4.5
        : segmentWidthPx(SegmentWidthOpts(
            baseWidthPx: base,
            pressure: pressure,
            speedPxPerMs: speed,
            prevPx: _lastWidthPx,
            kind: InkToolKind.pen,
          ));
    // wf: capture THIS segment's live width (the exact value the segment
    // below paints) — commit replays it so pen-up doesn't re-derive thinner
    // widths
    _samples.add(InkSample(
        x: pt.x, y: pt.y, p: pressure, t: timeStamp, wf: w / _pxPerWidth()));
    final newMid = InkPt((last.x + pt.x) / 2, (last.y + pt.y) / 2);
    // ruler straightening: while every sample hugs the edge, paint a straight
    // preview along it instead of the freehand curve; the first stray sample
    // releases the stroke to freehand (repainted from its samples)
    if (_rulerStroke && _rulerEdge != null) {
      if (projectOnEdge(_FracSample(pt), _rulerEdge!, t.cssW, t.cssH).distPx <=
          rulerTolPx) {
        _paintStraightPreview(w);
      } else {
        _rulerStroke = false;
        _repaintFreehand();
      }
      _lastMid = newMid;
      _lastWidthPx = w;
      _pushLive();
      return;
    }
    // synchronous paint: smooth quadratic through sample midpoints
    // (curve from lastMid, control = previous raw sample, end = new midpoint)
    final anchor = _lastMid ?? InkPt(last.x, last.y);
    _liveSegments.add(LiveSegment(anchor, InkPt(last.x, last.y), newMid, w));
    _straightPreview = null;
    _lastMid = newMid;
    _lastWidthPx = w;
    _pushLive();
  }

  /// Clear the live stroke and draw the straightened stroke so far: first
  /// sample projected onto the ruler edge → current tip projection.
  void _paintStraightPreview(double w) {
    final edge = _rulerEdge;
    if (edge == null || _samples.isEmpty) return;
    final t = getTransform();
    final a = projectOnEdge(_samples.first, edge, t.cssW, t.cssH);
    final b = projectOnEdge(_samples.last, edge, t.cssW, t.cssH);
    _liveSegments.clear();
    _liveDot = null;
    _straightPreview = StraightPreview(InkPt(a.x, a.y), InkPt(b.x, b.y), w);
  }

  /// Replay the stroke's samples as a freehand curve (ruler release path).
  void _repaintFreehand() {
    _liveSegments.clear();
    _liveDot = null;
    _straightPreview = null;
    _lastMid = null;
    final base = _style.widthFrac * _pxPerWidth();
    final w = _style.kind == InkToolKind.highlighter ? base * 4.5 : base;
    InkSample? prev;
    for (final s in _samples) {
      if (prev == null) {
        _liveDot = LiveDot(InkPt(s.x, s.y), w);
        prev = s;
        continue;
      }
      final newMid = InkPt((prev.x + s.x) / 2, (prev.y + s.y) / 2);
      final anchor = _lastMid ?? InkPt(prev.x, prev.y);
      _liveSegments.add(LiveSegment(anchor, InkPt(prev.x, prev.y), newMid, w));
      _lastMid = newMid;
      prev = s;
    }
    _lastWidthPx = w;
  }

  void _drawPrediction(double nowMs) {
    final pred = predictPoint(_samples, nowMs);
    final lastSample = _samples.isNotEmpty ? _samples.last : null;
    if (pred == null || lastSample == null || _lastWidthPx <= 0) {
      if (_predTip != null) {
        _predTip = null;
        _pushLive();
      }
      return;
    }
    _predTip = PredSegment(
      InkPt(lastSample.x, lastSample.y),
      InkPt(pred.x, pred.y),
      _lastWidthPx,
    );
    _pushLive();
  }

  /// destination-out punch for the committed painters — the eraser's visual
  /// delta is exactly "everything inside the circle", so a clear circle per
  /// sample is instant and the throttled host re-render merely confirms it a
  /// frame later.
  void _punchEraseHole(double xF, double yF) {
    _punchGen++;
    punch.value = ErasePunch(xF, yF, _punchGen);
  }

  void _handleEraseAt(double xF, double yF, double now) {
    final strokeProvider = _strokeProvider;
    if (strokeProvider == null) return;
    _punchEraseHole(xF, yF);
    if (!_eraseStarted) {
      _eraseStarted = true;
      _workingStrokes = List.of(strokeProvider());
      _workingShapes =
          _shapeProvider != null ? List.of(_shapeProvider!()) : null;
      _workingImages =
          _imageProvider != null ? List.of(_imageProvider!()) : null;
      callbacks.onEraseStart();
    }
    final update = eraseAtPoint(
        _workingStrokes ?? const [], xF, yF, eraserRadiusPx, _aspect);
    if (update.removedIds.isEmpty && update.added.isEmpty) {
      // strokes untouched — shapes are erased atomically (no splitting)
      if (_workingShapes != null && _workingShapes!.isNotEmpty) {
        final shapeId =
            findShapeAt(_workingShapes!, xF, yF, eraserRadiusPx, _aspect);
        if (shapeId != null) {
          _workingShapes =
              _workingShapes!.where((s) => s.id != shapeId).toList();
          _pendingRemoved.add(shapeId);
          _flushErase(false, now);
          return;
        }
      }
      // images erase whole too — one touch deletes the element
      if (_workingImages != null && _workingImages!.isNotEmpty) {
        final img = findImageAt(_workingImages!, xF, yF, _aspect);
        if (img != null) {
          _workingImages =
              _workingImages!.where((i) => i.id != img.id).toList();
          _pendingRemoved.add(img.id);
          _flushErase(false, now);
        }
      }
      return;
    }
    // apply to the working copy first so every sample sees fresh geometry
    final dead = update.removedIds.toSet();
    _workingStrokes = [
      ..._workingStrokes!.where((s) => !dead.contains(s.id)),
      ...update.added,
    ];
    for (final id in update.removedIds) {
      _pendingRemoved.add(id);
      _pendingAdded.remove(id);
    }
    for (final piece in update.added) {
      _pendingAdded[piece.id] = piece;
    }
    _flushErase(false, now);
  }

  void _flushErase(bool isFinal, double now) {
    if (_pendingRemoved.isEmpty && _pendingAdded.isEmpty) return;
    // throttle progressive notifications to ~60Hz; always flush at pointer-up
    if (!isFinal && now - _eraseNotifiedAt < 16) return;
    _eraseNotifiedAt = now;
    callbacks.onErase(EraseUpdate(
      removedIds: List.of(_pendingRemoved),
      added: List.of(_pendingAdded.values),
    ));
    _pendingRemoved = {};
    _pendingAdded = {};
  }

  void pointerUp(InkPointerEvent e) {
    if (_pending != null && e.pointerId == _pending!.pointerId) {
      // buffered contact finished its own gesture before the old stroke
      // ended — real fast writing commits; every contact is ink, dots too
      _commitPendingGesture();
      return;
    }
    if (_activeId == e.pointerId) {
      _onActivePointerUp(e);
      // the lift that ended the previous stroke releases a buffered contact
      if (_pending != null) _resolvePending(true);
    }
  }

  void _onActivePointerUp(InkPointerEvent e) {
    if (_activeId != e.pointerId) return;
    _activeId = null;
    _activePointerType = null;
    _clearPrediction();
    if (_tool == NoteTool.eraser) {
      // a tap with the eraser erases the stroke under it
      if (_pendingRemoved.isEmpty &&
          _pendingAdded.isEmpty &&
          _strokeProvider != null) {
        _handleEraseAt(e.xF, e.yF, e.tMs);
      }
      _flushErase(true, e.tMs);
      _pendingRemoved = {};
      _pendingAdded = {};
      _eraseStarted = false;
      _workingStrokes = null;
      _workingShapes = null;
      _workingImages = null;
      _clearLive();
      return;
    }
    _clearLive();
    if (_samples.isEmpty) return;
    final duration = e.tMs - _downAt;
    final isTap = duration < tapMaxDurationMs && _travelPx < tapMaxTravelPx;

    if (_tool == NoteTool.select) {
      // taps select / seek; drags do nothing (v1)
      if (isTap) callbacks.onTap(e.xF, e.yF);
      _samples = [];
      _lastMid = null;
      return;
    }

    // pen/highlighter: EVERY contact is ink — dots commit too (handwriting!)
    counters.normalUp++;
    commitDraft();
  }

  void pointerCancel(InkPointerEvent e) {
    if (_pending != null && e.pointerId == _pending!.pointerId) {
      // same judgment as an up: the travelled gesture commits
      _commitPendingGesture();
      return;
    }
    if (_activeId == e.pointerId) {
      _onActivePointerCancel(e);
      // iOS may cancel the previous touch right as the next lands
      if (_pending != null) _resolvePending(true);
    }
  }

  void _onActivePointerCancel(InkPointerEvent e) {
    if (_activeId != e.pointerId) return;
    final wasPen = _activePointerType == 'pen';
    _activeId = null;
    _activePointerType = null;
    _clearPrediction();
    // iOS fires pointercancel when a palm lands mid-word (the gesture
    // recognizer hijacks the multi-contact). With ink already drawn, COMMIT
    // the partial stroke — discarding loses user text. Pen needs only one
    // move: a cancelled pen stroke at the next word's start has barely any
    // travel yet, and dropping it loses the whole word.
    final enoughInk = _tool != NoteTool.eraser &&
        _samples.length >= 2 &&
        (wasPen || _travelPx > cancelCommitTravelPx);
    if (enoughInk) {
      counters.cancelCommit++;
      _clearLive();
      commitDraft();
      return;
    }
    counters.cancelDrop++;
    cancelActive();
  }

  void cancelActive() {
    // NOTE: a buffered handoff contact is NOT discarded here — it belongs to
    // a different, still-down pointer and is resolved by its own up/cancel/
    // timeout. iOS cancels the active touch when a second finger lands fast;
    // discarding the buffered letter here was losing it in the same event.
    if (_activeId == null) {
      // still clean scratch state when called outside an active stroke
      _samples = [];
      _lastMid = null;
      _predTip = null;
      _lastErasePt = null;
      _eraseStarted = false;
      return;
    }
    final wasEraser = _tool == NoteTool.eraser;
    _activeId = null;
    _activePointerType = null;
    _samples = [];
    _lastMid = null;
    _predTip = null;
    _lastErasePt = null;
    _eraseStarted = false;
    _clearLive();
    if (wasEraser) _flushErase(true, _wallNow().toDouble());
    _pendingRemoved = {};
    _pendingAdded = {};
    _workingStrokes = null;
    _workingShapes = null;
    _workingImages = null;
    callbacks.onCancel();
  }

  /// Host re-renders committed layers; engine clears its own scratch state.
  void invalidate() {
    _clearPrediction();
  }

  void dispose() {
    _discardPending();
    live.dispose();
    punch.dispose();
  }
}

class _FracSample implements StrokePointLike {
  final InkPt pt;
  _FracSample(this.pt);

  @override
  double get x => pt.x;
  @override
  double get y => pt.y;
  @override
  double? get p => null;
  @override
  double? get wf => null;
}
