/// Theme knobs for hosts building their own editor chrome — the package
/// ships no widgets (Flutter hosts draw with CustomPainter + listeners), so
/// theming means passing these values into YOUR toolbars, palettes and
/// highlights. Defaults mirror the web editor: a blue accent and the same
/// pen palette. Colors are 0xAARRGGBB ints to keep this package
/// dependency-free — wrap in `Color(...)` at the Flutter boundary.
///
/// ```dart
/// const theme = InkTheme(accent: 0xFFDC2626); // red chrome
/// myToolbar(color: Color(theme.accent));
/// for (final c in theme.penColors) { /* palette chips */ }
/// ```
class InkTheme {
  const InkTheme({
    this.accent = 0xFF2563EB,
    this.penColors = defaultPenColors,
  });

  /// Active-tool / selection highlight (web default: Tailwind brand-600).
  final int accent;

  /// Pen + highlighter palette offered to the writer.
  final List<int> penColors;

  static const defaultPenColors = <int>[
    0xFF1F2937, // near-black
    0xFF6B7280, // gray
    0xFFDC2626, // red
    0xFFEA580C, // orange
    0xFFEAB308, // yellow
    0xFF16A34A, // green
    0xFF0D9488, // teal
    0xFF2563EB, // blue
    0xFF4F46E5, // indigo
    0xFF9333EA, // purple
    0xFF92400E, // brown
  ];

  /// Copy with a different accent — the one-liner most hosts want:
  /// `const theme = InkTheme().withAccent(0xFF16A34A);`
  InkTheme withAccent(int argb) => InkTheme(accent: argb, penColors: penColors);
}
