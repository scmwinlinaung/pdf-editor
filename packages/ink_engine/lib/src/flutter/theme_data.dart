// Editor theming: wraps the core InkTheme (ints) in material Colors and
// ships it down the tree. Runtime accent change = the host rebuilds the
// editor with a new InkEditorTheme → the scope notifies → dock chips, tool
// highlight, ruler knob, selection chrome, handles, rail ring all recolor
// (the React package's `accent` prop analog).

import 'package:flutter/widgets.dart';

import '../theme.dart';

/// Material-flavored view of the core [InkTheme].
@immutable
class InkEditorTheme {
  /// source of truth (accent + palette as 0xAARRGGBB ints)
  final InkTheme core;

  /// active-tool / selection highlight
  Color get accent => Color(core.accent);

  /// pressed variant of the accent (15% toward black)
  Color get accentPressed =>
      Color.lerp(Color(core.accent), const Color(0xFF000000), 0.15)!;

  /// pen + highlighter palette offered to the writer
  List<Color> get penColors => [for (final c in core.penColors) Color(c)];

  const InkEditorTheme({this.core = const InkTheme()});

  /// copy with a different accent — `theme.withAccent(0xFF16A34A)`
  InkEditorTheme withAccent(int argb) =>
      InkEditorTheme(core: core.withAccent(argb));

  @override
  bool operator ==(Object other) =>
      other is InkEditorTheme &&
      other.core.accent == core.accent &&
      _listEq(other.core.penColors, core.penColors);

  @override
  int get hashCode => Object.hash(core.accent, Object.hashAll(core.penColors));

  static bool _listEq(List<int> a, List<int> b) {
    if (identical(a, b) || a.length != b.length) return a.length == b.length;
    for (var i = 0; i < a.length; i++) {
      if (a[i] != b[i]) return false;
    }
    return true;
  }
}

/// Delivers the editor theme to every widget below; hosts may nest any
/// widget tree under a different scope without touching the editor itself.
class InkEditorThemeScope extends InheritedWidget {
  const InkEditorThemeScope({
    required this.theme,
    required super.child,
    super.key,
  });

  final InkEditorTheme theme;

  static InkEditorTheme of(BuildContext context) =>
      context
          .dependOnInheritedWidgetOfExactType<InkEditorThemeScope>()
          ?.theme ??
      const InkEditorTheme();

  @override
  bool updateShouldNotify(InkEditorThemeScope oldWidget) =>
      oldWidget.theme != theme;
}
