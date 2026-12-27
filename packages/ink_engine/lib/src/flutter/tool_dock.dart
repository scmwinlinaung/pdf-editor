// ToolDock — bottom toolbar (iPad-thumb friendly): tools, color palette,
// width presets, palm-rejection panel. Deliberately flat — no nested
// dropdowns. Image is an ACTION, not a sticky mode: the icon fires
// [ToolDockCallbacks.onInsertImage] (opens the chooser) and the current
// tool stays. Text/shapes append to the row later — the row is list-driven.

import 'package:material_ui/material_ui.dart';

import '../types.dart';
import 'theme_data.dart';

/// width presets (fractions of page width)
const List<double> widthPresets = [0.002, 0.004, 0.008];

const List<(NoteTool, String, IconData)> _tools = [
  (NoteTool.pen, 'Pen', Icons.edit),
  (NoteTool.highlighter, 'Highlighter', Icons.highlight),
  (NoteTool.eraser, 'Eraser', Icons.cleaning_services),
  (NoteTool.select, 'Select', Icons.mouse),
  (NoteTool.image, 'Image', Icons.add_photo_alternate_outlined),
];

/// Callbacks split from styling so the dock stays rebuild-cheap.
class ToolDockCallbacks {
  final ValueChanged<NoteTool> onToolChange;
  final ValueChanged<InkStyle> onStyleChange;
  final ValueChanged<String> onPalmChange; // 'auto' | 'strict' | 'off'
  final ValueChanged<bool> onRulerToggle;
  final VoidCallback onHide;
  final VoidCallback onDeleteSelection;
  final VoidCallback onInsertImage;

  const ToolDockCallbacks({
    required this.onToolChange,
    required this.onStyleChange,
    required this.onPalmChange,
    required this.onRulerToggle,
    required this.onHide,
    required this.onDeleteSelection,
    required this.onInsertImage,
  });
}

/// Bottom toolbar. Palette comes from [InkEditorThemeScope].
class ToolDock extends StatefulWidget {
  const ToolDock({
    required this.tool,
    required this.style,
    required this.palmRejection,
    required this.rulerOn,
    required this.hasSelection,
    required this.callbacks,
    super.key,
  });

  final NoteTool tool;
  final InkStyle style;

  /// 'auto' | 'strict' | 'off'
  final String palmRejection;
  final bool rulerOn;
  final bool hasSelection;
  final ToolDockCallbacks callbacks;

  @override
  State<ToolDock> createState() => _ToolDockState();
}

class _ToolDockState extends State<ToolDock> {
  bool _settingsOpen = false;

  // The delete-selection pill, the settings panel and the custom-color
  // picker float ABOVE the dock bar. A plain Stack child positioned outside
  // the bar's bounds paints (Clip.none) but is unreachable:
  // RenderStack.hitTest rejects any point outside its own size before
  // descending. So all floats render through OverlayPortal into the root
  // Overlay — full-screen, always hittable — and CompositedTransformFollower
  // keeps them glued to this dock bar.
  final _link = LayerLink();
  final _pillPortal = OverlayPortalController();
  final _settingsPortal = OverlayPortalController();
  final _pickerPortal = OverlayPortalController();

  /// live hue/saturation/value inside the open picker (seeded from the
  /// current stroke color each time it opens)
  HSVColor _pickerHsv = HSVColor.fromColor(const Color(0xFF1F2937));

  /// the dock's palette is host-provided; a stroke color outside it is a
  /// custom pick — the picker dot shows it until a preset is tapped again
  bool _isCustomColor(InkEditorTheme theme) {
    final presets = theme.penColors.map(_hex).toSet();
    return !presets.contains(widget.style.color);
  }

  void _openColorPicker() {
    setState(() {
      _pickerHsv = HSVColor.fromColor(Color(_argb(widget.style.color)));
      _pickerPortal.show();
    });
  }

  void _closeColorPicker() {
    setState(() => _pickerPortal.hide());
  }

  void _applyPickedColor() {
    final c = _pickerHsv.toColor();
    widget.callbacks.onStyleChange(
      InkStyle(
        kind: widget.style.kind,
        color: _hex(c),
        widthFrac: widget.style.widthFrac,
      ),
    );
    _closeColorPicker();
  }

  bool get _isPenKind =>
      widget.tool == NoteTool.pen || widget.tool == NoteTool.highlighter;

  @override
  void didUpdateWidget(ToolDock oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.hasSelection != oldWidget.hasSelection) {
      // show()/hide() assert outside build — defer past this frame
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) {
          widget.hasSelection ? _pillPortal.show() : _pillPortal.hide();
        }
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = InkEditorThemeScope.of(context);
    return CompositedTransformTarget(
      link: _link,
      child: OverlayPortal(
        controller: _pillPortal,
        overlayChildBuilder: _pillOverlay,
        child: OverlayPortal(
          controller: _settingsPortal,
          overlayChildBuilder: (context) => _settingsOverlay(theme),
          child: OverlayPortal(
            controller: _pickerPortal,
            overlayChildBuilder: (context) => _pickerOverlay(),
            child: Stack(
              clipBehavior: Clip.none,
              children: [
                Container(
                  decoration: const BoxDecoration(
                    color: Color(0xFFFFFFFF),
                    border: Border(top: BorderSide(color: Color(0xFFE2E8F0))),
                  ),
                  child: SafeArea(
                    top: false,
                    child: Row(
                      children: [
                        // tools + ruler toggle
                        Expanded(
                          flex: 0,
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              for (final (tool, label, icon) in _tools)
                                _DockButton(
                                  icon: icon,
                                  label: label,
                                  active: widget.tool == tool,
                                  accent: theme.accent,
                                  onPressed: () => tool == NoteTool.image
                                      // action, not a mode — chooser opens, tool stays
                                      ? widget.callbacks.onInsertImage()
                                      : widget.callbacks.onToolChange(tool),
                                ),
                              _DockButton(
                                icon: Icons.straighten,
                                label: 'Ruler',
                                active: widget.rulerOn,
                                accent: theme.accent,
                                onPressed: () => widget.callbacks
                                    .onRulerToggle(!widget.rulerOn),
                              ),
                            ],
                          ),
                        ),
                        // context strip
                        Expanded(
                          child: _contextStrip(theme),
                        ),
                        _DockButton(
                          icon: Icons.keyboard_arrow_down,
                          label: 'Hide toolbar',
                          active: false,
                          accent: theme.accent,
                          onPressed: widget.callbacks.onHide,
                        ),
                        _DockButton(
                          icon: Icons.settings,
                          label: 'Settings',
                          active: _settingsOpen,
                          accent: theme.accent,
                          onPressed: () => setState(() {
                            _settingsOpen
                                ? _settingsPortal.hide()
                                : _settingsPortal.show();
                            _settingsOpen = !_settingsOpen;
                          }),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  /// the floating 'Delete stroke' pill, centered above the dock bar.
  /// OverlayPortal lays its overlay child out with tight fullscreen
  /// constraints, so the follower's child must be a Stack that loosens them
  /// for the (non-positioned, bottom-centered) pill — a bare pill Container
  /// would inflate to cover the whole overlay.
  Widget _pillOverlay(BuildContext context) {
    return CompositedTransformFollower(
      link: _link,
      targetAnchor: Alignment.topCenter,
      followerAnchor: Alignment.bottomCenter,
      offset: const Offset(0, -20),
      child: Stack(
        alignment: Alignment.bottomCenter,
        children: [
          GestureDetector(
            onTap: widget.callbacks.onDeleteSelection,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              decoration: BoxDecoration(
                color: const Color(0xFFDC2626),
                borderRadius: BorderRadius.circular(999),
                boxShadow: const [
                  BoxShadow(blurRadius: 10, color: Color(0x44000000)),
                ],
              ),
              child: const Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(Icons.delete_outline,
                      size: 16, color: Color(0xFFFFFFFF)),
                  SizedBox(width: 6),
                  Text(
                    'Delete stroke',
                    style: TextStyle(
                      color: Color(0xFFFFFFFF),
                      fontSize: 14,
                      fontWeight: FontWeight.w500,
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

  /// the palm-rejection panel plus a full-screen tap-to-close backdrop
  Widget _settingsOverlay(InkEditorTheme theme) {
    return Stack(children: [
      Positioned.fill(
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: () => setState(() {
            _settingsOpen = false;
            _settingsPortal.hide();
          }),
        ),
      ),
      CompositedTransformFollower(
        link: _link,
        targetAnchor: Alignment.bottomRight,
        followerAnchor: Alignment.bottomRight,
        offset: const Offset(0, -8),
        child: _settingsPanel(theme),
      ),
    ]);
  }

  /// palette + widths for pen kinds; hint text otherwise
  Widget _contextStrip(InkEditorTheme theme) {
    if (_isPenKind) {
      return Row(
        mainAxisAlignment: MainAxisAlignment.center,
        mainAxisSize: MainAxisSize.min,
        children: [
          Flexible(
            child: SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  for (final c in theme.penColors)
                    _ColorDot(
                      key: ValueKey('dot:${_hex(c)}'),
                      color: c,
                      selected: widget.style.color == _hex(c),
                      onPressed: () => widget.callbacks
                          .onStyleChange(_withColor(widget.style, c)),
                    ),
                  // rainbow-ringed "pick any color" dot — opens the picker
                  // panel; shows the active custom color while one is selected
                  _CustomColorDot(
                    key: const ValueKey('dot:custom'),
                    customActive: _isCustomColor(theme),
                    customColor: Color(_argb(widget.style.color)),
                    onPressed: _openColorPicker,
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(width: 4),
          Row(
            children: [
              for (final w in widthPresets)
                _WidthPreset(
                  key: ValueKey('width:$w'),
                  widthFrac: w,
                  color: Color(_argb(widget.style.color)),
                  selected: (widget.style.widthFrac - w).abs() < 1e-6,
                  onPressed: () => widget.callbacks.onStyleChange(InkStyle(
                    kind: widget.style.kind,
                    color: widget.style.color,
                    widthFrac: w,
                  )),
                ),
            ],
          ),
        ],
      );
    }
    return Text(
      switch (widget.tool) {
        NoteTool.eraser => 'Eraser removes ink — and whole images it touches',
        NoteTool.select => 'Tap a stroke or image to select',
        _ => 'Pick a tool',
      },
      textAlign: TextAlign.center,
      style: const TextStyle(fontSize: 12, color: Color(0xFF94A3B8)),
    );
  }

  Widget _settingsPanel(InkEditorTheme theme) {
    const modes = [('off', 'Off'), ('auto', 'Auto'), ('strict', 'Pencil only')];
    return Container(
      width: 256,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: const Color(0xFFFFFFFF),
        border: Border.all(color: const Color(0xFFE2E8F0)),
        borderRadius: BorderRadius.circular(12),
        boxShadow: const [
          BoxShadow(blurRadius: 24, color: Color(0x29000000)),
        ],
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Palm rejection',
            style: TextStyle(
                fontSize: 14,
                fontWeight: FontWeight.w500,
                color: Color(0xFF334155)),
          ),
          const SizedBox(height: 8),
          Container(
            padding: const EdgeInsets.all(3),
            decoration: BoxDecoration(
              color: const Color(0xFFF1F5F9),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Row(
              children: [
                for (final (mode, label) in modes)
                  Expanded(
                    child: GestureDetector(
                      onTap: () => widget.callbacks.onPalmChange(mode),
                      child: Container(
                        padding: const EdgeInsets.symmetric(vertical: 6),
                        decoration: BoxDecoration(
                          color: widget.palmRejection == mode
                              ? const Color(0xFFFFFFFF)
                              : const Color(0x00000000),
                          borderRadius: BorderRadius.circular(6),
                          boxShadow: widget.palmRejection == mode
                              ? const [
                                  BoxShadow(
                                      blurRadius: 2, color: Color(0x22000000)),
                                ]
                              : null,
                        ),
                        child: Text(
                          label,
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w500,
                            color: widget.palmRejection == mode
                                ? const Color(0xFF0F172A)
                                : const Color(0xFF64748B),
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 8),
          Text(
            switch (widget.palmRejection) {
              'off' => 'Everything draws.',
              'strict' =>
                'Once the pencil has been used, touch never draws — and while writing, any second contact is a palm.',
              _ =>
                'Rejects palm-sized contacts (works without a pencil — finger or any stylus); after the pencil rests, finger draws again.',
            },
            style: const TextStyle(fontSize: 12, color: Color(0xFF64748B)),
          ),
        ],
      ),
    );
  }

  /// the color-picker panel plus a full-screen tap-to-close backdrop
  Widget _pickerOverlay() {
    return Stack(children: [
      Positioned.fill(
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: _closeColorPicker,
        ),
      ),
      CompositedTransformFollower(
        link: _link,
        targetAnchor: Alignment.bottomRight,
        followerAnchor: Alignment.bottomRight,
        offset: const Offset(0, -8),
        child: _pickerPanel(),
      ),
    ]);
  }

  /// Compact HSV picker (no dependencies): a saturation/value square over the
  /// current hue, a hue slider, live preview, Cancel/Apply. Flat panel like
  /// the settings one — no dialog, no Navigator requirement.
  Widget _pickerPanel() {
    final picked = _pickerHsv.toColor();
    return Container(
      width: 256,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: const Color(0xFFFFFFFF),
        border: Border.all(color: const Color(0xFFE2E8F0)),
        borderRadius: BorderRadius.circular(12),
        boxShadow: const [
          BoxShadow(blurRadius: 24, color: Color(0x29000000)),
        ],
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Custom color',
            style: TextStyle(
                fontSize: 14,
                fontWeight: FontWeight.w500,
                color: Color(0xFF334155)),
          ),
          const SizedBox(height: 10),
          _svSquare(height: 140),
          const SizedBox(height: 10),
          _hueSlider(),
          const SizedBox(height: 10),
          Row(children: [
            _swatch(widget.style.color, 'current'),
            const SizedBox(width: 6),
            _swatch(_hex(picked), 'new'),
          ]),
          const SizedBox(height: 8),
          Row(
            mainAxisAlignment: MainAxisAlignment.end,
            children: [
              TextButton(
                onPressed: _closeColorPicker,
                child: const Text('Cancel',
                    style: TextStyle(color: Color(0xFF64748B))),
              ),
              const SizedBox(width: 4),
              FilledButton(
                key: const ValueKey('picker:apply'),
                style: FilledButton.styleFrom(
                  backgroundColor: const Color(0xFFDC2626),
                  foregroundColor: const Color(0xFFFFFFFF),
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                ),
                onPressed: _applyPickedColor,
                child: const Text('Apply'),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _swatch(String hex, String label) {
    return Expanded(
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Container(
          height: 20,
          decoration: BoxDecoration(
            color: Color(_argb(hex)),
            borderRadius: BorderRadius.circular(6),
            border: Border.all(color: const Color(0xFFE2E8F0)),
          ),
        ),
        const SizedBox(height: 2),
        Text(label,
            style: const TextStyle(fontSize: 10, color: Color(0xFF94A3B8))),
      ]),
    );
  }

  /// saturation (left→right) / value (top→bottom) square at the live hue
  Widget _svSquare({required double height}) {
    return LayoutBuilder(
        key: const ValueKey('picker:sv'),
        builder: (context, constraints) {
          final w = constraints.maxWidth;
          final hue = HSVColor.fromAHSV(1, _pickerHsv.hue, 1, 1).toColor();
          void setFrom(Offset local) {
            setState(() {
              _pickerHsv = HSVColor.fromAHSV(
                1,
                _pickerHsv.hue,
                (local.dx / w).clamp(0.0, 1.0),
                1.0 - (local.dy / height).clamp(0.0, 1.0),
              );
            });
          }

          return GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTapDown: (d) => setFrom(d.localPosition),
            onPanStart: (d) => setFrom(d.localPosition),
            onPanUpdate: (d) => setFrom(d.localPosition),
            child: Stack(children: [
              SizedBox(
                width: w,
                height: height,
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(8),
                  child: Stack(children: [
                    Container(color: hue),
                    Container(
                      decoration: const BoxDecoration(
                        gradient: LinearGradient(
                          begin: Alignment.centerLeft,
                          end: Alignment.centerRight,
                          colors: [Color(0xFFFFFFFF), Color(0x00FFFFFF)],
                        ),
                      ),
                    ),
                    Container(
                      decoration: const BoxDecoration(
                        gradient: LinearGradient(
                          begin: Alignment.topCenter,
                          end: Alignment.bottomCenter,
                          colors: [Color(0x00000000), Color(0xFF000000)],
                        ),
                      ),
                    ),
                  ]),
                ),
              ),
              Positioned(
                left: _pickerHsv.saturation * w - 9,
                top: (1 - _pickerHsv.value) * height - 9,
                child: _thumb(_pickerHsv.toColor()),
              ),
            ]),
          );
        });
  }

  /// full-spectrum hue slider (0°–360°)
  Widget _hueSlider() {
    return LayoutBuilder(
        key: const ValueKey('picker:hue'),
        builder: (context, constraints) {
          final w = constraints.maxWidth;
          const rainbow = [
            Color(0xFFFF0000),
            Color(0xFFFFFF00),
            Color(0xFF00FF00),
            Color(0xFF00FFFF),
            Color(0xFF0000FF),
            Color(0xFFFF00FF),
            Color(0xFFFF0000),
          ];
          void setFrom(Offset local) {
            setState(() {
              _pickerHsv = HSVColor.fromAHSV(
                1,
                ((local.dx / w).clamp(0.0, 1.0)) * 360,
                _pickerHsv.saturation,
                _pickerHsv.value,
              );
            });
          }

          return GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTapDown: (d) => setFrom(d.localPosition),
            onPanStart: (d) => setFrom(d.localPosition),
            onPanUpdate: (d) => setFrom(d.localPosition),
            child: SizedBox(
              width: w,
              height: 20,
              child: Stack(children: [
                Positioned.fill(
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      gradient: const LinearGradient(colors: rainbow),
                      borderRadius: BorderRadius.circular(10),
                    ),
                  ),
                ),
                Positioned(
                  left: (_pickerHsv.hue / 360) * w - 9,
                  top: 1,
                  child: _thumb(_pickerHsv.toColor(), size: 18),
                ),
              ]),
            ),
          );
        });
  }

  Widget _thumb(Color color, {double size = 18}) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: color,
        border: Border.all(color: const Color(0xFFFFFFFF), width: 2),
        boxShadow: const [BoxShadow(blurRadius: 2, color: Color(0x44000000))],
      ),
    );
  }

  static String _hex(Color c) {
    final argb = c.toARGB32();
    return '#${argb.toRadixString(16).padLeft(8, '0').substring(2)}';
  }

  static int _argb(String hex) {
    final body = hex.replaceFirst('#', '');
    return int.tryParse(
          body.length == 6 ? 'FF$body' : body,
          radix: 16,
        ) ??
        0xFF1F2937;
  }

  static InkStyle _withColor(InkStyle s, Color c) => InkStyle(
        kind: s.kind,
        color: _hex(c),
        widthFrac: s.widthFrac,
      );
}

/// Square icon button with the accent fill when active.
class _DockButton extends StatelessWidget {
  const _DockButton({
    required this.icon,
    required this.label,
    required this.active,
    required this.accent,
    required this.onPressed,
  });

  final IconData icon;
  final String label;
  final bool active;
  final Color accent;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return Tooltip(
      message: label,
      child: InkWell(
        onTap: onPressed,
        borderRadius: BorderRadius.circular(8),
        child: Container(
          padding: const EdgeInsets.all(10),
          decoration: BoxDecoration(
            color: active ? accent : const Color(0x00000000),
            borderRadius: BorderRadius.circular(8),
          ),
          child: Icon(
            icon,
            size: 20,
            color: active ? const Color(0xFFFFFFFF) : const Color(0xFF475569),
          ),
        ),
      ),
    );
  }
}

class _ColorDot extends StatelessWidget {
  const _ColorDot({
    required this.color,
    required this.selected,
    required this.onPressed,
    super.key,
  });

  final Color color;
  final bool selected;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onPressed,
      child: Container(
        margin: const EdgeInsets.symmetric(horizontal: 3),
        width: 28,
        height: 28,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: color,
          border: Border.all(
            color: selected ? const Color(0xFF1E293B) : const Color(0xFFE2E8F0),
            width: 2,
          ),
          // selected dots pop 10% larger (web scale-110)
          boxShadow: selected
              ? const [BoxShadow(blurRadius: 2, color: Color(0x44000000))]
              : null,
        ),
      ),
    );
  }
}

/// Rainbow-ringed "pick any color" dot — opens the picker panel. While a
/// non-palette color is active, the dot itself shows it so the choice stays
/// visible after the panel closes.
class _CustomColorDot extends StatelessWidget {
  const _CustomColorDot({
    required this.customActive,
    required this.customColor,
    required this.onPressed,
    super.key,
  });

  final bool customActive;
  final Color customColor;
  final VoidCallback onPressed;

  static const _rainbow = [
    Color(0xFFEF4444),
    Color(0xFFEAB308),
    Color(0xFF22C55E),
    Color(0xFF06B6D4),
    Color(0xFF3B82F6),
    Color(0xFFA855F7),
    Color(0xFFEF4444),
  ];

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onPressed,
      child: Tooltip(
        message: 'Custom color',
        child: Container(
          margin: const EdgeInsets.symmetric(horizontal: 3),
          width: 28,
          height: 28,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: customActive ? customColor : null,
            gradient:
                customActive ? null : const SweepGradient(colors: _rainbow),
            border: Border.all(
              color: customActive
                  ? const Color(0xFF1E293B)
                  : const Color(0xFFE2E8F0),
              width: 2,
            ),
            boxShadow: customActive
                ? const [BoxShadow(blurRadius: 2, color: Color(0x44000000))]
                : null,
          ),
        ),
      ),
    );
  }
}

class _WidthPreset extends StatelessWidget {
  const _WidthPreset({
    required this.widthFrac,
    required this.color,
    required this.selected,
    required this.onPressed,
    super.key,
  });

  final double widthFrac;
  final Color color;
  final bool selected;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    final d = 4 + widthFrac * 800;
    return GestureDetector(
      onTap: onPressed,
      child: Container(
        margin: const EdgeInsets.symmetric(horizontal: 2),
        width: 36,
        height: 36,
        decoration: BoxDecoration(
          color: selected ? const Color(0x1A0F172A) : const Color(0x00000000),
          borderRadius: BorderRadius.circular(8),
        ),
        child: Center(
          child: Container(
            width: d,
            height: d,
            decoration: BoxDecoration(shape: BoxShape.circle, color: color),
          ),
        ),
      ),
    );
  }
}
