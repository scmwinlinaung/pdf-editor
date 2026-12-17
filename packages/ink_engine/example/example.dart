// Example: straighten a wobbly stroke along the ruler's ticked edge.
//
// Run with: dart run example/example.dart
import 'package:ink_engine/ink_engine.dart';

void main() {
  // Ambient ruler thickness from the viewport (clamped to 40..64 px).
  final barH = rulerBarH(1280, 720); // 54
  final ruler =
      RulerState(xF: 0.5, yF: 0.4, angle: 0, lenFrac: 0.6, barHPx: barH);

  // The ticked (top) drawing edge, in page fractions.
  final edge = rulerEdgeLine(ruler, 800, 600);

  // A wobbly draft drawn near the edge…
  final draft = [
    InkSample(x: 0.2, y: edge.y0 + 0.004, p: 0.5, t: 0),
    InkSample(x: 0.5, y: edge.y0 - 0.002, p: 0.6, t: 12),
    InkSample(x: 0.8, y: edge.y0 + 0.003, p: 0.5, t: 24),
  ];

  // …snaps to a straight segment when every sample hugs the edge.
  final seg = straightenStroke(edge, draft, rulerTolPx, 800, 600);
  print('edge y: ${edge.y0}');
  print('straightened: ${seg != null ? 'yes' : 'no (freehand)'}');
  print(
      'ticks on a 240 px bar at $barH px thick: ${rulerTicks(240, barH).length}');
}
