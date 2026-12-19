/// Color parsing, ported from the website's `core/colors.ts`.
library;

/// Parse a hex color like `#dc2626` into RGB components (0–1). Invalid input
/// yields black — matching the TS engine.
({double r, double g, double b}) hexToRgb01(String hex) {
  final m = RegExp(r'^#?([0-9a-fA-F]{6})$').firstMatch(hex.trim());
  if (m == null) return (r: 0, g: 0, b: 0);
  final v = int.parse(m.group(1)!, radix: 16);
  return (
    r: ((v >> 16) & 255) / 255,
    g: ((v >> 8) & 255) / 255,
    b: (v & 255) / 255,
  );
}
