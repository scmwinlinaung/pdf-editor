// Purity guard: everything under lib/src/ except lib/src/flutter/ must stay
// importable from pure Dart (server-side, CLI) — no dart:ui, no Flutter.
// Scans the source tree directly so the check can't drift from the code.

import 'dart:io';

import 'package:test/test.dart';

void main() {
  test('lib/src (except flutter/) has no dart:ui or flutter imports', () {
    final libDir = Directory('lib/src');
    final offenders = <String>[];
    for (final entry in libDir.listSync(recursive: true)) {
      if (entry is! File || !entry.path.endsWith('.dart')) continue;
      final rel = entry.path.replaceAll('\\', '/');
      if (rel.contains('lib/src/flutter/')) continue;
      for (final line in entry.readAsLinesSync()) {
        final trimmed = line.trim();
        final isUi = trimmed.startsWith("import 'dart:ui");
        final isFlutter = trimmed.startsWith('import "dart:ui') ||
            trimmed.startsWith("import 'package:flutter/") ||
            trimmed.startsWith('import "package:flutter/');
        if (isUi || isFlutter) offenders.add('$rel: $trimmed');
      }
    }
    expect(offenders, isEmpty,
        reason: 'pure core must not import Flutter — see lib/ink_engine.dart');
  });
}
