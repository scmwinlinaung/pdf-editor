// Stamp tests: layout geometry (the contract shared with any host UI),
// burn ops (operator-level asserts on the emitted content stream), the
// stampPdf round-trip through the package's own reader, and the
// AnnotationHistory undo/redo semantics.
import 'dart:io';
import 'dart:typed_data';

import 'package:test/test.dart';
import 'package:pdf_toolkit/pdf_toolkit.dart';
import 'package:pdf_toolkit/src/content.dart' as content;
import 'package:pdf_toolkit/src/writer.dart' show pdfNum;

Uint8List fx(String name) =>
    Uint8List.fromList(File('test/fixtures/$name').readAsBytesSync());

void main() {
  group('wrapText', () {
    // Helvetica-Bold hand widths: A=722, B=722, space=278 (per 1000 units).
    test('single line when it fits', () {
      expect(
        wrapText('AB', size: 100, maxWidth: boldWidthOfTextAtSize('AB', 100)),
        ['AB'],
      );
    });

    test('greedy wrap at the space', () {
      // 'A B' at 100 = 172.2 wide; 'A' = 72.2
      final lines = wrapText(
        'A B',
        size: 100,
        maxWidth: boldWidthOfTextAtSize('A', 100),
      );
      expect(lines, ['A', 'B']);
    });

    test('explicit newlines force breaks', () {
      expect(wrapText('AB\nAB', size: 100, maxWidth: 9999), ['AB', 'AB']);
    });

    test('an over-long word keeps its own line', () {
      expect(
        wrapText('BBBB', size: 100, maxWidth: boldWidthOfTextAtSize('A', 100)),
        ['BBBB'],
      );
    });
  });

  group('stampLayout', () {
    test('single-line height formula', () {
      final item = StampItem(
        id: 'a',
        pageIndex: 0,
        xFrac: 0.1,
        yFrac: 0.1,
        wFrac: 0.5,
        text: 'PAID',
        fontSizeFrac: 0.1,
      );
      final l = stampLayout(item, pageAspect: 595.28 / 841.89);
      expect(l.lines, ['PAID']);
      expect(l.lineHeightW, closeTo(kStampLineHeight * 0.1, 1e-12));
      expect(l.padYW, closeTo(kStampPadY * 0.1, 1e-12));
      expect(l.boxHW, closeTo(l.lineHeightW + 2 * l.padYW, 1e-12));
      // box height in page-height fraction == boxHW × aspect
      expect(l.boxHFracH, closeTo(l.boxHW * (595.28 / 841.89), 1e-12));
    });

    test('wrapping raises the height by the line count', () {
      // 'PAID IN FULL' (bold, kerned): one line in a 0.95 box (max width
      // 830), three lines in a 0.4 box (max width 280).
      final wide = StampItem(
          id: 'a',
          pageIndex: 0,
          xFrac: 0.1,
          yFrac: 0.1,
          wFrac: 0.95,
          text: 'PAID IN FULL',
          fontSizeFrac: 0.1);
      final narrow = StampItem(
          id: 'a',
          pageIndex: 0,
          xFrac: 0.1,
          yFrac: 0.1,
          wFrac: 0.4,
          text: 'PAID IN FULL',
          fontSizeFrac: 0.1);
      final lw = stampLayout(wide, pageAspect: 0.7);
      final ln = stampLayout(narrow, pageAspect: 0.7);
      expect(lw.lines, ['PAID IN FULL']);
      expect(ln.lines.length, 3);
      expect(
        ln.boxHW,
        closeTo(ln.lines.length * lw.lineHeightW + 2 * lw.padYW, 1e-12),
      );
      expect(
        lw.boxHW,
        closeTo(lw.lineHeightW + 2 * lw.padYW, 1e-12),
      );
    });

    test('inner width floors at 0.05', () {
      final item = StampItem(
          id: 'a',
          pageIndex: 0,
          xFrac: 0.1,
          yFrac: 0.1,
          wFrac: 0.08,
          text: 'A',
          fontSizeFrac: 0.1);
      final l = stampLayout(item, pageAspect: 0.7);
      expect(l.innerWW, 0.05);
    });
  });

  group('AnnotationHistory', () {
    test('apply / undo / redo round trip', () {
      final h = AnnotationHistory<List<String>>(['a']);
      expect(h.canUndo, isFalse);
      h.apply(['a', 'b']);
      expect(h.current, ['a', 'b']);
      expect(h.canUndo, isTrue);
      expect(h.undo(), isTrue);
      expect(h.current, ['a']);
      expect(h.canRedo, isTrue);
      expect(h.redo(), isTrue);
      expect(h.current, ['a', 'b']);
      expect(h.redo(), isFalse);
    });

    test('a fresh apply discards the redo stack', () {
      final h = AnnotationHistory<List<String>>(['a']);
      h.apply(['a', 'b']);
      h.undo();
      h.apply(['a', 'c']);
      expect(h.canRedo, isFalse);
      expect(h.redo(), isFalse);
      expect(h.undo(), isTrue);
      expect(h.current, ['a']);
    });

    test('depth caps at $AnnotationHistory.maxDepth', () {
      final h = AnnotationHistory<int>(0);
      for (var i = 1; i <= AnnotationHistory.maxDepth + 10; i++) {
        h.apply(i);
      }
      expect(h.current, AnnotationHistory.maxDepth + 10);
      var steps = 0;
      while (h.undo()) {
        steps++;
      }
      expect(steps, AnnotationHistory.maxDepth);
      expect(h.current, 10); // the 10 oldest states fell off
    });
  });

  group('stampBurnOps', () {
    final base = StampItem(
      id: 's',
      pageIndex: 0,
      xFrac: 0.2,
      yFrac: 0.3,
      wFrac: 0.4,
      text: 'REVIEWED',
      fontSizeFrac: 0.05,
      color: '#dc2626',
    );
    const pageW = 595.28;
    const pageH = 841.89;

    test('border none + full opacity: text only, no rect, no gs', () {
      final ops = stampBurnOps(item: base, pageW: pageW, pageH: pageH);
      expect(ops.contains(' re\n'), isFalse, reason: ops);
      expect(ops.contains('gs\n'), isFalse, reason: ops);
      expect(ops.contains('(REVIEWED) Tj'), isTrue, reason: ops);
    });

    test('single border: exactly one stroked rect with the pivot in cm', () {
      final ops = stampBurnOps(
        item: base.copyWith(border: StampBorder.single),
        pageW: pageW,
        pageH: pageH,
      );
      final sCount = ops.split('\n').where((l) => l.trim() == 'S').length;
      expect(sCount, 1, reason: ops);
      // pivot: bottom-left corner in PDF coords
      final layout = stampLayout(base, pageAspect: pageW / pageH);
      final ax = base.xFrac * pageW;
      final ay = pageH - base.yFrac * pageH - layout.boxHW * pageW;
      expect(
        ops.contains('1 0 0 1 ${pdfNum(ax)} ${pdfNum(ay)} cm'),
        isTrue,
        reason: ops,
      );
    });

    test('double border: outer + inset rects, both stroked', () {
      final ops = stampBurnOps(
        item: base.copyWith(border: StampBorder.double),
        pageW: pageW,
        pageH: pageH,
      );
      final sCount = ops.split('\n').where((l) => l.trim() == 'S').length;
      expect(sCount, 2, reason: ops);
    });

    test('rotation 30° CW negates into the CCW matrix', () {
      final ops = stampBurnOps(
        item: base.copyWith(rotDeg: 30, border: StampBorder.single),
        pageW: pageW,
        pageH: pageH,
      );
      // cos(−30°)=0.866025404, sin(−30°)=−0.5 → matrix a b c d
      expect(ops.contains('0.866025404 -0.5 0.5 0.866025404'), isTrue,
          reason: ops);
    });

    test('opacity < 1 emits the ExtGState selector', () {
      final ops = stampBurnOps(
        item: base.copyWith(opacity: 0.85),
        pageW: pageW,
        pageH: pageH,
        gsName: '/TkGS2',
      );
      expect(ops.contains('/TkGS2 gs'), isTrue, reason: ops);
    });

    test('bgColor adds a filled rect', () {
      final ops = stampBurnOps(
        item: base.copyWith(bgColor: '#ffffff'),
        pageW: pageW,
        pageH: pageH,
      );
      expect(ops.split('\n').where((l) => l.trim() == 'f').length, 1,
          reason: ops);
    });

    test('multi-line text centers each line in the unrotated frame', () {
      final wrapped = StampItem(
        id: 's',
        pageIndex: 0,
        xFrac: 0.2,
        yFrac: 0.3,
        wFrac: 0.2,
        text: 'APPROVED STAMP',
        fontSizeFrac: 0.05,
      );
      final ops = stampBurnOps(item: wrapped, pageW: pageW, pageH: pageH);
      final lines = stampLayout(wrapped, pageAspect: pageW / pageH).lines;
      expect(lines.length, 2, reason: ops);
      for (final l in lines) {
        expect(
            ops.contains('(${content.escapePdfString(encodeWinAnsi(l))}) Tj'),
            isTrue,
            reason: ops);
      }
    });
  });

  group('stampPdf', () {
    test('round-trip: re-open through the package reader', () {
      final out = stampPdf(
          fx('classic-3p.pdf'),
          [
            StampItem(
              id: 'a',
              pageIndex: 0,
              xFrac: 0.2,
              yFrac: 0.3,
              wFrac: 0.4,
              text: 'REVIEWED',
              fontSizeFrac: 0.05,
              rotDeg: 15,
              opacity: 0.85,
              border: StampBorder.double,
            ),
            StampItem(
              id: 'b',
              pageIndex: 1,
              xFrac: 0.2,
              yFrac: 0.5,
              wFrac: 0.4,
              text: 'PAID',
              fontSizeFrac: 0.05,
              border: StampBorder.single,
            ),
            const StampItem(
              id: 'c',
              pageIndex: 2,
              xFrac: 0.2,
              yFrac: 0.7,
              wFrac: 0.4,
              text: 'DRAFT',
              fontSizeFrac: 0.05,
            ),
          ],
          fileName: 'classic-3p.pdf');
      expect(out.name, 'classic-3p-stamped.pdf');
      final doc = PdfDocument.open(out.bytes);
      expect(doc.pageCount, 3);
    });

    test('empty items throws', () {
      expect(() => stampPdf(fx('classic-3p.pdf'), []), throwsArgumentError);
    });

    test('pageIndex out of range throws', () {
      expect(
        () => stampPdf(fx('classic-3p.pdf'), [
          StampItem(
              id: 'a',
              pageIndex: 3,
              xFrac: 0.2,
              yFrac: 0.3,
              wFrac: 0.4,
              text: 'PAID',
              fontSizeFrac: 0.05),
        ]),
        throwsArgumentError,
      );
    });

    test('non-WinAnsi text throws UnsupportedFeatureException', () {
      expect(
        () => stampPdf(fx('classic-3p.pdf'), [
          StampItem(
              id: 'a',
              pageIndex: 0,
              xFrac: 0.2,
              yFrac: 0.3,
              wFrac: 0.4,
              text: '承認',
              fontSizeFrac: 0.05),
        ]),
        throwsA(isA<UnsupportedFeatureException>()),
      );
    });
  });
}
