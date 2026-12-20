// PageRail — vertical page-thumbnail strip (left of the editor). Thumbs are
// recorded from the stroke model and cached per `'$pageId:$rev'` so page
// switches don't re-rasterize; the cache clears wholesale past 60 entries
// (web parity). Duplicate/delete chips sit on the thumb's top-right corner —
// the web reveals them on hover, but touch devices have no hover, so they
// stay visible here. Deleting routes through [PageRail.confirmDelete] so
// hosts (and tests) control the dialog.

import 'dart:ui' as ui;

import 'package:flutter/material.dart';

import '../model.dart';
import 'ink_renderer.dart' show recordPageThumb;
import 'theme_data.dart';

/// viewport width under which the rail hides (Tailwind `md:`)
const double pageRailMinWidth = 768;

const double _thumbRecordPx = 160;

/// Left-hand page strip. Host decides visibility (width vs [pageRailMinWidth]).
class PageRail extends StatefulWidget {
  const PageRail({
    required this.pages,
    required this.pageIndex,
    required this.onSelect,
    required this.onAdd,
    required this.onDuplicate,
    required this.onDelete,
    this.confirmDelete,
    super.key,
  });

  final List<NotePage> pages;
  final int pageIndex;
  final ValueChanged<int> onSelect;
  final VoidCallback onAdd;
  final ValueChanged<String> onDuplicate;
  final ValueChanged<String> onDelete;

  /// gate before [onDelete] fires; defaults to a Material confirm dialog with
  /// the web's wording. Return false to cancel.
  final Future<bool> Function(NotePage page, int index)? confirmDelete;

  @override
  State<PageRail> createState() => _PageRailState();
}

class _PageRailState extends State<PageRail> {
  final Map<String, ui.Picture> _thumbs = {};
  final Set<int> _hovered = {};

  ui.Picture _thumbFor(NotePage page) {
    final key = '${page.id}:${page.rev}';
    return _thumbs[key] ??= () {
      final pic = recordPageThumb(page, widthPx: _thumbRecordPx);
      if (_thumbs.length > 60) {
        for (final p in _thumbs.values) {
          p.dispose();
        }
        _thumbs.clear();
      }
      return pic;
    }();
  }

  @override
  void didUpdateWidget(PageRail oldWidget) {
    super.didUpdateWidget(oldWidget);
    // drop pictures for pages that changed rev or left the notebook
    final live = {for (final p in widget.pages) '${p.id}:${p.rev}'};
    _thumbs.removeWhere((k, v) {
      final stale = !live.contains(k);
      if (stale) v.dispose();
      return stale;
    });
  }

  @override
  void dispose() {
    for (final p in _thumbs.values) {
      p.dispose();
    }
    super.dispose();
  }

  Future<void> _delete(NotePage page, int index) async {
    final confirm =
        widget.confirmDelete ?? _defaultConfirm;
    if (await confirm(page, index)) widget.onDelete(page.id);
  }

  Future<bool> _defaultConfirm(NotePage page, int index) async {
    final context = this.context;
    final result = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text('Delete page ${index + 1}?'),
        content: const Text('This cannot be undone.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(false),
            child: const Text('Cancel'),
          ),
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
    return result ?? false;
  }

  @override
  Widget build(BuildContext context) {
    final theme = InkEditorThemeScope.of(context);
    return Container(
      width: 112,
      decoration: const BoxDecoration(
        color: Color(0xFFF8FAFC), // slate-50
        border: Border(right: BorderSide(color: Color(0xFFE2E8F0))),
      ),
      child: Column(
        children: [
          Expanded(
            child: ListView.separated(
              padding: const EdgeInsets.all(8),
              itemCount: widget.pages.length,
              separatorBuilder: (_, __) => const SizedBox(height: 8),
              itemBuilder: (context, i) => _pageItem(theme, i),
            ),
          ),
          // add Page
          InkWell(
            onTap: widget.onAdd,
            child: Container(
              padding: const EdgeInsets.symmetric(vertical: 12),
              decoration: const BoxDecoration(
                border: Border(top: BorderSide(color: Color(0xFFE2E8F0))),
              ),
              child: const Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(Icons.add, size: 16, color: Color(0xFF475569)),
                  SizedBox(width: 4),
                  Text(
                    'Page',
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
        ],
      ),
    );
  }

  Widget _pageItem(InkEditorTheme theme, int i) {
    final page = widget.pages[i];
    final current = i == widget.pageIndex;
    final aspect = page.aspect > 0 ? page.aspect : 1.0;
    final hovered = _hovered.contains(i);
    return MouseRegion(
      onEnter: (_) => setState(() => _hovered.add(i)),
      onExit: (_) => setState(() => _hovered.remove(i)),
      child: GestureDetector(
        onTap: () => widget.onSelect(i),
        child: SizedBox(
          width: double.infinity,
          child: Stack(
            children: [
              // thumbnail
              AspectRatio(
                aspectRatio: 1 / aspect,
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    color: const Color(0xFFFFFFFF),
                    borderRadius: BorderRadius.circular(6),
                    border: Border.all(
                      color: current
                          ? theme.accent
                          : hovered
                              ? const Color(0xFF94A3B8)
                              : const Color(0xFFE2E8F0),
                      width: 2,
                    ),
                  ),
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(4),
                    child: CustomPaint(
                      painter:
                          _ThumbPainter(_thumbFor(page), _thumbRecordPx),
                    ),
                  ),
                ),
              ),
              // duplicate + delete chips
              Positioned(
                right: 4,
                top: 4,
                child: Row(
                  children: [
                    _chip(
                      icon: Icons.copy,
                      tooltip: 'Duplicate page ${i + 1}',
                      color: const Color(0xFF475569),
                      onPressed: () => widget.onDuplicate(page.id),
                    ),
                    if (widget.pages.length > 1)
                      _chip(
                        icon: Icons.delete_outline,
                        tooltip: 'Delete page ${i + 1}',
                        color: const Color(0xFFF43F5E),
                        onPressed: () => _delete(page, i),
                      ),
                  ],
                ),
              ),
              // page number badge
              Positioned(
                left: 4,
                bottom: 4,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 4),
                  decoration: BoxDecoration(
                    color: const Color(0xD9FFFFFF), // white/85
                    borderRadius: BorderRadius.circular(3),
                  ),
                  child: Text(
                    '${i + 1}',
                    style: const TextStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.w500,
                      color: Color(0xFF64748B),
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _chip({
    required IconData icon,
    required String tooltip,
    required Color color,
    required VoidCallback onPressed,
  }) {
    return Tooltip(
      message: tooltip,
      child: GestureDetector(
        onTap: onPressed,
        child: Container(
          margin: const EdgeInsets.only(left: 4),
          padding: const EdgeInsets.all(4),
          decoration: BoxDecoration(
            color: const Color(0xE6FFFFFF), // white/90
            borderRadius: BorderRadius.circular(4),
            boxShadow: const [
              BoxShadow(blurRadius: 2, color: Color(0x33000000)),
            ],
          ),
          child: Icon(icon, size: 14, color: color),
        ),
      ),
    );
  }
}

/// Draws a cached thumbnail picture at whatever size the box gives it
/// (recorded at a known width — downscaled display stays crisp on retina).
class _ThumbPainter extends CustomPainter {
  _ThumbPainter(this.picture, this.srcWidth);

  final ui.Picture picture;

  /// width the picture was recorded at
  final double srcWidth;

  @override
  void paint(ui.Canvas canvas, ui.Size size) {
    if (srcWidth <= 0) return;
    canvas.scale(size.width / srcWidth);
    canvas.drawPicture(picture);
  }

  @override
  bool shouldRepaint(_ThumbPainter oldDelegate) =>
      oldDelegate.picture != picture;
}
