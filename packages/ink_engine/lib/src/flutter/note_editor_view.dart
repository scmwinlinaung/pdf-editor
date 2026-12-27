// NoteEditorView — the full-screen editor: top bar (back / name / undo /
// redo / zoom / page), optional page rail, the canvas stage, and the tool
// dock. Owns tool + style + zoom + selections + ruler session state; all
// document mutations route through the injected NoteDocController.
//
// v1 scope mirrors the web editor minus text/shapes/PDF/audio: pen,
// highlighter, eraser, select, images, undo/redo, ruler, palm rejection,
// runtime accent theming. The seams left open match the web component's —
// text/shape tools append to the dock row; a clock/audio decorateStroke hook
// slots into commitStroke.

import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';

import '../erase.dart';
import '../image.dart';
import '../model.dart';
import '../ruler.dart';
import '../types.dart';
import 'canvas_stage.dart';
import 'image_cache.dart';
import 'underlay_cache.dart';
import '../underlay_doc.dart';
import 'image_picker_adapter.dart';
import 'image_pipeline.dart';
import 'note_doc_controller.dart';
import 'page_rail.dart';
import 'theme_data.dart';
import 'tool_dock.dart';

const double _zoomMin = 0.5;
const double _zoomMax = 3.0;

double _snapZoom(double z) => (z * 4).roundToDouble() / 4;

/// Full-screen note editor over [doc].
class NoteEditorView extends StatefulWidget {
  const NoteEditorView({
    required this.doc,
    required this.onClose,
    this.theme = const InkEditorTheme(),
    this.pickImage,
    this.imageCache,
    this.underlayDoc,
    this.onPenSeen,
    this.confirmDelete,
    super.key,
  });

  /// loaded controller — the view rebuilds on its notifications
  final NoteDocController doc;

  /// back button / 'done' — called after the controller flushes
  final VoidCallback onClose;

  /// accent + palette (runtime change: rebuild with a new instance)
  final InkEditorTheme theme;

  /// image chooser; defaults to the file_selector adapter (all platforms).
  /// Inject a fake for tests or a camera/gallery picker for hosts.
  final PickImageFn? pickImage;

  /// shared decoded-bitmap LRU; created over [doc.store] when null
  final ImageCacheFlutter? imageCache;

  /// host-injected PDF renderer — pages with an underlay paint the
  /// rendered PDF page behind the ink (see UnderlayDoc)
  final UnderlayDoc? underlayDoc;

  /// first pencil activity — hosts persist it to pre-arm strict palm mode
  final VoidCallback? onPenSeen;

  /// page-delete gate shown by the rail; defaults to a Material dialog
  final Future<bool> Function(NotePage page, int index)? confirmDelete;

  @override
  State<NoteEditorView> createState() => _NoteEditorViewState();
}

class _NoteEditorViewState extends State<NoteEditorView>
    with WidgetsBindingObserver {
  NoteTool _tool = NoteTool.pen;
  InkStyle _style =
      const InkStyle(kind: InkToolKind.pen, color: '#1f2937', widthFrac: 0.004);

  /// 'auto' | 'strict' | 'off'
  String _palm = 'auto';
  double _zoom = 1;

  /// drawing straightedge (session-level; position survives toggle off/on)
  RulerState? _ruler;
  bool _rulerOn = false;
  bool _dockHidden = false;
  String? _selectedStrokeId;
  String? _selectedImageId;

  /// guards concurrent image picks
  bool _insertingImage = false;

  late final ImageCacheFlutter _ownCache = ImageCacheFlutter(
    getAsset: widget.doc.store.getAsset,
  );
  ImageCacheFlutter get _imageCache => widget.imageCache ?? _ownCache;

  late final UnderlayCacheFlutter _underlayCache =
      UnderlayCacheFlutter(doc: widget.underlayDoc ?? const _NullUnderlayDoc());

  final TextEditingController _nameCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    widget.doc.addListener(_onDocChanged);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final name = widget.doc.notebook?.name ?? '';
    if (_nameCtrl.text != name) _nameCtrl.text = name;
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // web pagehide analog — persist before the app may die
    switch (state) {
      case AppLifecycleState.paused:
      case AppLifecycleState.inactive:
      case AppLifecycleState.detached:
        unawaited(widget.doc.flush());
      default:
        break;
    }
  }

  void _onDocChanged() {
    final name = widget.doc.notebook?.name ?? '';
    if (_nameCtrl.text != name) _nameCtrl.text = name;
    if (!mounted) return;
    // selections can die with page switches / erases — prune defensively
    final page = widget.doc.activePage;
    if (page != null) {
      final strokeAlive = page.strokes.any((s) => s.id == _selectedStrokeId);
      final imageAlive = page.images.any((i) => i.id == _selectedImageId);
      if (_selectedStrokeId != null && !strokeAlive ||
          _selectedImageId != null && !imageAlive) {
        setState(() {
          _selectedStrokeId = strokeAlive ? _selectedStrokeId : null;
          _selectedImageId = imageAlive ? _selectedImageId : null;
        });
        return;
      }
    }
    setState(() {});
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    widget.doc.removeListener(_onDocChanged);
    _nameCtrl.dispose();
    if (widget.imageCache == null) _ownCache.dispose();
    _underlayCache.dispose();
    super.dispose();
  }

  // -------------------------------------------------------------------------
  // mutations (web-parity flows)
  // -------------------------------------------------------------------------

  void _onToolChange(NoteTool t) {
    setState(() {
      _tool = t;
      _selectedStrokeId = null;
      _selectedImageId = null;
      if (t == NoteTool.pen || t == NoteTool.highlighter) {
        _style = InkStyle(
          kind: t == NoteTool.pen ? InkToolKind.pen : InkToolKind.highlighter,
          color: _style.color,
          widthFrac: _style.widthFrac,
        );
      }
    });
  }

  void _commitStroke(NoteStroke stroke) {
    final page = widget.doc.activePage;
    if (page == null) return;
    widget.doc.mutatePage(
      page.id,
      (p) => p.withStrokes([...p.strokes, stroke]),
    );
  }

  void _eraseStart() {
    final page = widget.doc.activePage;
    if (page == null) return;
    widget.doc.mutatePage(page.id, (p) => p); // snapshot for undo
  }

  void _onErase(EraseUpdate update) {
    final page = widget.doc.activePage;
    if (page == null) return;
    final dead = update.removedIds.toSet();
    widget.doc.mutatePage(
      page.id,
      (p) => _rebuild(
        p,
        strokes: [
          ...p.strokes.where((s) => !dead.contains(s.id)),
          ...update.added
        ],
        shapes: p.shapes.where((sh) => !dead.contains(sh.id)).toList(),
        images: p.images.where((i) => !dead.contains(i.id)).toList(),
      ),
      snapshotUndo: false,
    );
  }

  void _deleteSelection() {
    final page = widget.doc.activePage;
    if (page == null) return;
    final sid = _selectedStrokeId;
    final iid = _selectedImageId;
    if (sid != null) {
      widget.doc.mutatePage(
        page.id,
        (p) =>
            _rebuild(p, strokes: p.strokes.where((s) => s.id != sid).toList()),
      );
      setState(() => _selectedStrokeId = null);
    } else if (iid != null) {
      widget.doc.mutatePage(
        page.id,
        (p) => _rebuild(p, images: p.images.where((i) => i.id != iid).toList()),
      );
      setState(() => _selectedImageId = null);
    }
  }

  void _imageEditStart() {
    final page = widget.doc.activePage;
    if (page == null) return;
    widget.doc.mutatePage(page.id, (p) => p); // snapshot for undo
  }

  void _updateImage(NoteImageItem item) {
    final page = widget.doc.activePage;
    if (page == null) return;
    widget.doc.mutatePage(
      page.id,
      (p) => _rebuild(
        p,
        images: [for (final i in p.images) i.id == item.id ? item : i],
      ),
      snapshotUndo: false,
    );
  }

  void _deleteImage(String id) {
    final page = widget.doc.activePage;
    if (page == null) return;
    widget.doc.mutatePage(
      page.id,
      (p) => _rebuild(p, images: p.images.where((i) => i.id != id).toList()),
    );
    if (_selectedImageId == id) setState(() => _selectedImageId = null);
  }

  /// Picked from the toolbar icon's chooser → decode/downsample → store the
  /// blob → place centered → select it on the Select tool, so the move/resize
  /// handles are visible the moment the photo lands. The asset is written
  /// BEFORE the page mutation so the first render always finds its bitmap.
  Future<void> _insertImage() async {
    final nb = widget.doc.notebook;
    final page = widget.doc.activePage;
    if (nb == null || page == null || _insertingImage) return;
    _insertingImage = true;
    try {
      final picked = await (widget.pickImage ?? pickImageViaFileSelector)();
      if (picked == null || !mounted) return;
      final PreparedImage prepared;
      try {
        prepared = await prepareImageBytes(picked.bytes, mime: picked.mime);
      } on ImagePrepException catch (e) {
        if (!mounted) return;
        await showDialog<void>(
          context: context,
          builder: (dialogContext) => AlertDialog(
            content: Text(e.message),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(dialogContext).pop(),
                child: const Text('OK'),
              ),
            ],
          ),
        );
        return;
      }
      final assetId = newId();
      await widget.doc.store.putAsset(AssetRecord(
        id: assetId,
        notebookId: nb.id,
        kind: AssetKind.image,
        mime: prepared.mime,
        blob: prepared.bytes,
        createdAt: DateTime.now().millisecondsSinceEpoch,
      ));
      final aspect = prepared.aspect.isFinite && prepared.aspect > 0
          ? prepared.aspect
          : 1.0;
      final placed = insertImageFrac(assetId, aspect, page.aspect);
      final item = NoteImageItem(
        id: newId(),
        assetId: placed.assetId,
        x: placed.x,
        y: placed.y,
        wFrac: placed.wFrac,
        aspect: placed.aspect,
      );
      widget.doc.mutatePage(
        page.id,
        (p) => _rebuild(p, images: [...p.images, item]),
      );
      if (!mounted) return;
      setState(() {
        _selectedStrokeId = null;
        _selectedImageId = item.id;
        _tool = NoteTool.select;
      });
    } finally {
      _insertingImage = false;
    }
  }

  /// Immutable-page rebuild helper — the web's `{...draft, strokes: …}`
  /// spreads. rev/updatedAt are bumped by the controller, not here.
  static NotePage _rebuild(
    NotePage p, {
    List<NoteStroke>? strokes,
    List<NoteTextItem>? texts,
    List<NoteShapeItem>? shapes,
    List<NoteImageItem>? images,
  }) {
    return NotePage(
      id: p.id,
      notebookId: p.notebookId,
      order: p.order,
      aspect: p.aspect,
      strokes: strokes ?? p.strokes,
      texts: texts ?? p.texts,
      shapes: shapes ?? p.shapes,
      images: images ?? p.images,
      underlay: p.underlay,
      ocr: p.ocr,
      rev: p.rev,
      updatedAt: p.updatedAt,
    );
  }

  // -------------------------------------------------------------------------
  // ruler session state
  // -------------------------------------------------------------------------

  /// thickness is ambient (viewport-scaled) until the user grips it; length
  /// keeps the screen-aware default until the first drag
  RulerState? get _activeRuler {
    if (!_rulerOn) return null;
    final vw = MediaQuery.sizeOf(context).width;
    final vh = MediaQuery.sizeOf(context).height;
    final r = _ruler;
    if (r == null) {
      return RulerState(
        xF: 0.3,
        yF: 0.35,
        angle: 0,
        lenFrac: defaultLenFrac(vw),
        barHPx: rulerBarH(vw, vh),
      );
    }
    return RulerState(
      xF: r.xF,
      yF: r.yF,
      angle: r.angle,
      lenFrac: r.lenFrac,
      barHPx: rulerBarHClamp(r.barHPx ?? rulerBarH(vw, vh), vw, vh),
    );
  }

  // -------------------------------------------------------------------------
  // build
  // -------------------------------------------------------------------------

  @override
  Widget build(BuildContext context) {
    final doc = widget.doc;
    if (!doc.ready || doc.notebook == null || doc.activePage == null) {
      return const ColoredBox(
        color: Color(0xFFFFFFFF),
        child: Center(
          child: Text(
            'Loading note…',
            style: TextStyle(fontSize: 14, color: Color(0xFF94A3B8)),
          ),
        ),
      );
    }
    final page = doc.activePage!;
    final showSelection =
        (_selectedStrokeId != null || _selectedImageId != null) &&
            _tool == NoteTool.select;
    return InkEditorThemeScope(
      theme: widget.theme,
      child: CallbackShortcuts(
        bindings: {
          const SingleActivator(LogicalKeyboardKey.keyZ, meta: true): doc.undo,
          const SingleActivator(LogicalKeyboardKey.keyZ, control: true):
              doc.undo,
          const SingleActivator(LogicalKeyboardKey.keyZ,
              meta: true, shift: true): doc.redo,
          const SingleActivator(LogicalKeyboardKey.keyZ,
              control: true, shift: true): doc.redo,
          if (showSelection) ...{
            const SingleActivator(LogicalKeyboardKey.delete): _deleteSelection,
            const SingleActivator(LogicalKeyboardKey.backspace):
                _deleteSelection,
          },
        },
        child: Focus(
          autofocus: true,
          child: ColoredBox(
            color: const Color(0xFFFFFFFF),
            child: SafeArea(
              // hosts may embed without MaterialApp — supply the Material
              // ancestor InkWell/TextField/Tooltip require
              child: Material(
                type: MaterialType.transparency,
                child: Column(
                  children: [
                    _topBar(doc),
                    Expanded(
                      child: LayoutBuilder(
                        builder: (context, constraints) {
                          final showRail =
                              constraints.maxWidth >= pageRailMinWidth;
                          final hint =
                              doc.pages.length == 1 && page.strokes.isEmpty;
                          return Row(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              if (showRail)
                                PageRail(
                                  pages: doc.pages,
                                  pageIndex: doc.pageIndex,
                                  onSelect: doc.setPageIndex,
                                  onAdd: () => unawaited(doc.addPage()),
                                  onDuplicate: (id) =>
                                      unawaited(doc.duplicatePage(id)),
                                  onDelete: (id) =>
                                      unawaited(doc.removePage(id)),
                                  confirmDelete: widget.confirmDelete,
                                ),
                              Expanded(
                                child: Stack(
                                  clipBehavior: Clip.none,
                                  children: [
                                    CanvasStage(
                                      page: page,
                                      tool: _tool,
                                      style: _style,
                                      palmRejection: _palm,
                                      zoom: _zoom,
                                      ruled: doc.notebook!.ruled,
                                      ruler: _activeRuler,
                                      selectedImageId: _selectedImageId,
                                      imageCache: _imageCache,
                                      underlayDoc: widget.underlayDoc,
                                      underlayCache: _underlayCache,
                                      callbacks: CanvasStageCallbacks(
                                        onCommitStroke: _commitStroke,
                                        onEraseStart: _eraseStart,
                                        onErase: _onErase,
                                        onSelect: (id) => setState(
                                            () => _selectedStrokeId = id),
                                        onSelectImage: (id) => setState(
                                            () => _selectedImageId = id),
                                        onImageEditStart: _imageEditStart,
                                        onUpdateImage: _updateImage,
                                        onDeleteImage: _deleteImage,
                                        onRulerChange: (r) =>
                                            setState(() => _ruler = r),
                                        onPenSeen: widget.onPenSeen,
                                      ),
                                    ),
                                    // hint for first-time users
                                    if (hint)
                                      const IgnorePointer(
                                        child: Center(
                                          child: Column(
                                            mainAxisSize: MainAxisSize.min,
                                            children: [
                                              Icon(Icons.edit,
                                                  size: 32,
                                                  color: Color(0xFF64748B)),
                                              SizedBox(height: 8),
                                              Text(
                                                'Write here — it autosaves as you go',
                                                style: TextStyle(
                                                  fontSize: 14,
                                                  fontWeight: FontWeight.w500,
                                                  color: Color(0xFF475569),
                                                ),
                                              ),
                                            ],
                                          ),
                                        ),
                                      ),
                                    if (!_dockHidden)
                                      Positioned(
                                        left: 0,
                                        right: 0,
                                        bottom: 0,
                                        child: ToolDock(
                                          tool: _tool,
                                          style: _style,
                                          palmRejection: _palm,
                                          rulerOn: _rulerOn,
                                          hasSelection: showSelection,
                                          callbacks: ToolDockCallbacks(
                                            onToolChange: _onToolChange,
                                            onStyleChange: (s) =>
                                                setState(() => _style = s),
                                            onPalmChange: (m) =>
                                                setState(() => _palm = m),
                                            onRulerToggle: (on) =>
                                                setState(() => _rulerOn = on),
                                            onHide: () => setState(
                                                () => _dockHidden = true),
                                            onDeleteSelection: _deleteSelection,
                                            onInsertImage: () =>
                                                unawaited(_insertImage()),
                                          ),
                                        ),
                                      ),
                                    if (_dockHidden)
                                      Positioned(
                                        right: 12,
                                        bottom: 12,
                                        child: Tooltip(
                                          message: 'Show toolbar',
                                          child: GestureDetector(
                                            onTap: () => setState(
                                                () => _dockHidden = false),
                                            child: Container(
                                              padding: const EdgeInsets.all(10),
                                              decoration: BoxDecoration(
                                                color: const Color(0xB30F172A),
                                                shape: BoxShape.circle,
                                                boxShadow: const [
                                                  BoxShadow(
                                                      blurRadius: 10,
                                                      color: Color(0x4D000000)),
                                                ],
                                              ),
                                              child: const Icon(
                                                Icons.keyboard_arrow_up,
                                                size: 20,
                                                color: Color(0xFFFFFFFF),
                                              ),
                                            ),
                                          ),
                                        ),
                                      ),
                                  ],
                                ),
                              ),
                            ],
                          );
                        },
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _topBar(NoteDocController doc) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final compact = constraints.maxWidth < 640;
        return Container(
          height: 56,
          decoration: const BoxDecoration(
            border: Border(bottom: BorderSide(color: Color(0xFFE2E8F0))),
          ),
          child: Row(
            children: [
              const SizedBox(width: 12),
              _barButton(
                icon: Icons.arrow_back,
                tooltip: 'Back to notes',
                onPressed: () =>
                    unawaited(doc.flush().then((_) => widget.onClose())),
              ),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 8),
                  // hosts may embed the editor without MaterialApp — supply
                  // the Material ancestor TextField requires
                  child: Material(
                    type: MaterialType.transparency,
                    child: TextField(
                      controller: _nameCtrl,
                      onChanged: doc.rename,
                      decoration: const InputDecoration(
                        border: InputBorder.none,
                        hintText: 'Untitled note',
                        isDense: true,
                      ),
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w500,
                        color: Color(0xFF0F172A),
                      ),
                    ),
                  ),
                ),
              ),
              _barButton(
                icon: Icons.undo,
                tooltip: 'Undo',
                onPressed: doc.canUndo ? doc.undo : null,
              ),
              _barButton(
                icon: Icons.redo,
                tooltip: 'Redo',
                onPressed: doc.canRedo ? doc.redo : null,
              ),
              Container(
                margin: EdgeInsets.symmetric(horizontal: compact ? 2 : 4),
                width: 1,
                height: 24,
                color: const Color(0xFFE2E8F0),
              ),
              _barButton(
                icon: Icons.zoom_out,
                tooltip: 'Zoom out',
                onPressed: _zoom > _zoomMin
                    ? () => setState(() => _zoom =
                        _snapZoom(_zoom - 0.25).clamp(_zoomMin, _zoomMax))
                    : null,
              ),
              // tap = fit width (zoom 1)
              GestureDetector(
                onTap: () => setState(() => _zoom = 1),
                child: Container(
                  padding: EdgeInsets.symmetric(
                      horizontal: compact ? 4 : 8, vertical: 4),
                  child: Text(
                    '${(_zoom * 100).round()}%',
                    style: const TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w500,
                      color: Color(0xFF475569),
                    ),
                  ),
                ),
              ),
              _barButton(
                icon: Icons.zoom_in,
                tooltip: 'Zoom in',
                onPressed: _zoom < _zoomMax
                    ? () => setState(() => _zoom =
                        _snapZoom(_zoom + 0.25).clamp(_zoomMin, _zoomMax))
                    : null,
              ),
              if (!compact)
                Padding(
                  padding: const EdgeInsets.only(left: 4, right: 12),
                  child: Text(
                    'Page ${doc.pageIndex + 1}/${doc.pages.length}',
                    style:
                        const TextStyle(fontSize: 12, color: Color(0xFF94A3B8)),
                  ),
                ),
              const SizedBox(width: 4),
            ],
          ),
        );
      },
    );
  }

  Widget _barButton({
    required IconData icon,
    required String tooltip,
    required VoidCallback? onPressed,
  }) {
    return Tooltip(
      message: tooltip,
      child: GestureDetector(
        onTap: onPressed,
        child: Container(
          padding: const EdgeInsets.all(8),
          margin: const EdgeInsets.all(2),
          decoration: BoxDecoration(
            color: onPressed != null
                ? const Color(0x00000000)
                : const Color(0x00000000),
            borderRadius: BorderRadius.circular(8),
          ),
          child: Icon(
            icon,
            size: 20,
            color: onPressed != null
                ? const Color(0xFF475569)
                : const Color(0x33475569),
          ),
        ),
      ),
    );
  }
}

/// Inert renderer for hosts without a PDF plugin — never dereferenced
/// (underlay painters check for a null doc first).
class _NullUnderlayDoc implements UnderlayDoc {
  const _NullUnderlayDoc();

  @override
  int get numPages => 0;

  @override
  Future<UnderlayPageBytes> getPage(int index, {double widthPx = 2}) async {
    throw UnsupportedError('No PDF renderer injected into NoteEditorView');
  }

  @override
  Future<void> destroy() async {}
}
