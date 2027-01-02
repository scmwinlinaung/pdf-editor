import 'dart:convert';
import 'dart:typed_data';

import 'package:pdf_toolkit/pdf_toolkit.dart';
import 'package:test/test.dart';

/// Build a multi-field AcroForm PDF fixture directly in valid PDF syntax so
/// tests exercise the real parser, field-tree walker, appearance generator, and
/// flattener end-to-end without external fixtures.
Uint8List _buildFormFixturePdf() {
  final objects = <String>[
    // 1: Catalog
    '<< /Type /Catalog /Pages 2 0 R /AcroForm 6 0 R >>',
    // 2: Pages
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    // 3: Page 1
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /Helv 5 0 R >> >> /Contents 4 0 R /Annots [7 0 R 8 0 R 9 0 R 10 0 R 11 0 R 12 0 R 13 0 R 14 0 R] >>',
    // 4: Page content stream
    '<< /Length 25 >>\nstream\nBT /Helv 12 Tf 10 700 Td X ET\nendstream',
    // 5: Helvetica font
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    // 6: AcroForm dictionary
    '<< /Fields [7 0 R 8 0 R 9 0 R 10 0 R 11 0 R 12 0 R 13 0 R 14 0 R] /DR << /Font << /Helv 5 0 R >> >> /DA (/Helv 12 Tf 0 g) >>',
    // 7: Text field (applicant_name)
    '<< /Type /Annot /Subtype /Widget /FT /Tx /T (applicant_name) /V (Initial) /Rect [50 700 300 724] /P 3 0 R /DA (/Helv 12 Tf 0 g) >>',
    // 8: Read-only text field (locked_ref)
    '<< /Type /Annot /Subtype /Widget /FT /Tx /T (locked_ref) /Ff 1 /V (REF-2027) /Rect [50 660 300 684] /P 3 0 R /DA (/Helv 12 Tf 0 g) >>',
    // 9: Checkbox (agree_terms, checked by default)
    '<< /Type /Annot /Subtype /Widget /FT /Btn /T (agree_terms) /V /Yes /AS /Yes /Rect [50 630 72 652] /P 3 0 R >>',
    // 10: Radio group parent with 2 widget kids (11 & 12)
    '<< /FT /Btn /Ff 32768 /T (plan_tier) /V /Basic /Kids [11 0 R 12 0 R] >>',
    // 11: Radio widget 1 (Basic)
    '<< /Type /Annot /Subtype /Widget /Parent 10 0 R /AS /Basic /Rect [50 600 72 622] /P 3 0 R /AP << /N << /Basic 15 0 R /Off 15 0 R >> >> >>',
    // 12: Radio widget 2 (Pro)
    '<< /Type /Annot /Subtype /Widget /Parent 10 0 R /AS /Off /Rect [120 600 142 622] /P 3 0 R /AP << /N << /Pro 15 0 R /Off 15 0 R >> >> >>',
    // 13: Dropdown (country)
    '<< /Type /Annot /Subtype /Widget /FT /Ch /Ff 131072 /T (country) /Opt [(Myanmar) (Japan) (Spain) (Kenya)] /V (Myanmar) /Rect [50 560 260 584] /P 3 0 R >>',
    // 14: Signature field (should be omitted by inspectFormFields)
    '<< /Type /Annot /Subtype /Widget /FT /Sig /T (sig_block) /Rect [50 510 260 550] /P 3 0 R >>',
    // 15: Empty form XObject for fixture radio AP
    '<< /Type /XObject /Subtype /Form /BBox [0 0 22 22] /Length 0 >>\nstream\n\nendstream',
  ];

  final buf = StringBuffer('%PDF-1.7\n');
  final offsets = <int>[0];
  for (var i = 0; i < objects.length; i++) {
    offsets.add(buf.length);
    buf.write('${i + 1} 0 obj\n${objects[i]}\nendobj\n');
  }
  final xrefOffset = buf.length;
  buf.write('xref\n0 ${objects.length + 1}\n');
  buf.write('0000000000 65535 f \n');
  for (var i = 1; i <= objects.length; i++) {
    buf.write('${offsets[i].toString().padLeft(10, '0')} 00000 n \n');
  }
  buf.write(
      'trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n$xrefOffset\n%%EOF\n');
  return Uint8List.fromList(latin1.encode(buf.toString()));
}

Uint8List _buildFlatPdf() {
  final doc = PdfDocument();
  final ops = doc.addContentStream('BT /F1 12 Tf 72 720 Td (Flat PDF) Tj ET');
  final font = doc.newObject(PdfDict({
    '/Type': const PdfName('Font'),
    '/Subtype': const PdfName('Type1'),
    '/BaseFont': const PdfName('Helvetica'),
  }));
  doc.addPage(
    width: 612,
    height: 792,
    content: ops,
    resources: {
      '/Font': PdfDict({'/F1': font}),
    },
  );
  return doc.save('flat.pdf').bytes;
}

Uint8List _buildEncryptedPdf() {
  final objects = <String>[
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [] /Count 0 >>',
    '<< /Filter /Standard /V 1 /R 2 >>',
  ];
  final buf = StringBuffer('%PDF-1.7\n');
  final offsets = <int>[0];
  for (var i = 0; i < objects.length; i++) {
    offsets.add(buf.length);
    buf.write('${i + 1} 0 obj\n${objects[i]}\nendobj\n');
  }
  final xrefOffset = buf.length;
  buf.write('xref\n0 ${objects.length + 1}\n');
  buf.write('0000000000 65535 f \n');
  for (var i = 1; i <= objects.length; i++) {
    buf.write('${offsets[i].toString().padLeft(10, '0')} 00000 n \n');
  }
  buf.write(
    'trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Encrypt 3 0 R >>\nstartxref\n$xrefOffset\n%%EOF\n',
  );
  return Uint8List.fromList(latin1.encode(buf.toString()));
}

void main() {
  group('forms engine', () {
    test('humanizeFieldName formats brackets, underscores, and camelCase', () {
      expect(
        humanizeFieldName('form1[0].Page1[0].first_name[0]'),
        equals('First Name'),
      );
      expect(humanizeFieldName('applicant_name'), equals('Applicant Name'));
      expect(humanizeFieldName('dateOfBirth'), equals('Date Of Birth'));
      expect(humanizeFieldName('plan-tier'), equals('Plan Tier'));
    });

    test('inspectFormFields detects all fillable fields and omits signatures',
        () {
      final fields = inspectFormFields(_buildFormFixturePdf());
      expect(fields.length, equals(5));

      final byName = {for (final f in fields) f.name: f};
      expect(byName['applicant_name']!.type, equals(FormFieldType.text));
      expect(byName['applicant_name']!.value, equals('Initial'));
      expect(byName['applicant_name']!.label, equals('Applicant Name'));
      expect(byName['applicant_name']!.readOnly, isFalse);
      expect(byName['applicant_name']!.pageIndex, equals(0));

      expect(byName['locked_ref']!.readOnly, isTrue);
      expect(byName['locked_ref']!.value, equals('REF-2027'));

      expect(byName['agree_terms']!.type, equals(FormFieldType.checkbox));
      expect(byName['agree_terms']!.checked, isTrue);

      expect(byName['plan_tier']!.type, equals(FormFieldType.radio));
      expect(byName['plan_tier']!.value, equals('Basic'));
      expect(byName['plan_tier']!.options, containsAll(['Basic', 'Pro']));

      expect(byName['country']!.type, equals(FormFieldType.dropdown));
      expect(byName['country']!.value, equals('Myanmar'));
      expect(
        byName['country']!.options,
        equals(['Myanmar', 'Japan', 'Spain', 'Kenya']),
      );

      expect(byName.containsKey('sig_block'), isFalse);
      expect(
          isSignatureField(PdfDict({'/FT': const PdfName('Sig')}),
              PdfReader(_buildFlatPdf())),
          isTrue);
    });

    test('countFilledFormValues ignores read-only fields', () {
      final fields = inspectFormFields(_buildFormFixturePdf());
      final count = countFilledFormValues(fields, {
        'applicant_name': 'Aung Kyaw',
        'locked_ref': 'OVERRIDDEN',
        'agree_terms': true,
        'plan_tier': 'Pro',
        'country': '',
      });
      // applicant_name + agree_terms + plan_tier = 3 (locked_ref ignored)
      expect(count, equals(3));
    });

    test('fillPdfForm updates editable fields and protects read-only fields',
        () {
      final res = fillPdfForm(
        _buildFormFixturePdf(),
        values: {
          'applicant_name': 'Aung Kyaw',
          'locked_ref': 'HACKED',
          'agree_terms': false,
          'plan_tier': 'Pro',
          'country': 'Japan',
        },
        flatten: false,
        fileName: 'application.pdf',
      );

      expect(res.name, equals('application-filled.pdf'));
      expect(res.totalFields, equals(5));
      expect(res.filledCount, equals(3));
      expect(res.skippedReadOnly, equals(1));
      expect(res.flattened, isFalse);

      final reRead = {
        for (final f in inspectFormFields(res.bytes)) f.name: f,
      };
      expect(reRead['applicant_name']!.value, equals('Aung Kyaw'));
      expect(reRead['locked_ref']!.value, equals('REF-2027'));
      expect(reRead['locked_ref']!.readOnly, isTrue);
      expect(reRead['agree_terms']!.checked, isFalse);
      expect(reRead['plan_tier']!.value, equals('Pro'));
      expect(reRead['country']!.value, equals('Japan'));
    });

    test('fillPdfForm with flatten removes widgets and bakes text into stream',
        () {
      final res = fillPdfForm(
        _buildFormFixturePdf(),
        values: {
          'applicant_name': 'Aung Kyaw',
          'agree_terms': true,
          'plan_tier': 'Pro',
          'country': 'Kenya',
        },
        flatten: true,
      );

      expect(res.flattened, isTrue);
      expect(res.filledCount, equals(4));
      expect(inspectFormFields(res.bytes), isEmpty);

      // Verify page /Annots is completely stripped and baked text appears in stream
      final reader = PdfReader(res.bytes);
      final pages = reader.pages();
      expect(pages.length, equals(1));
      expect(pages.first.page['/Annots'], isNull);
      final root = reader.resolve(reader.rootRef) as PdfDict;
      final acro = reader.resolve(root['/AcroForm']) as PdfDict;
      expect((reader.resolve(acro['/Fields']) as PdfArray).items, isEmpty);
      final rawText = latin1.decode(res.bytes, allowInvalid: true);
      expect(rawText, contains('(Aung Kyaw) Tj'));
      expect(rawText, contains('(Kenya) Tj'));
      expect(rawText, contains('(REF-2027) Tj'));
    });

    test('flat PDF without AcroForm returns empty fields list', () {
      expect(inspectFormFields(_buildFlatPdf()), isEmpty);
    });

    test('encrypted PDF throws PdfEncryptedException with unlock-pdf slug', () {
      expect(
        () => inspectFormFields(_buildEncryptedPdf()),
        throwsA(
          isA<PdfEncryptedException>()
              .having((e) => e.suggestSlug, 'suggestSlug', 'unlock-pdf'),
        ),
      );
    });
  });

  group('Edit Text font overrides (annotations.dart)', () {
    test('standardFontNameFor maps family + bold + italic combinations', () {
      expect(
          standardFontNameFor(TextFontFamily.helvetica), equals('Helvetica'));
      expect(standardFontNameFor(TextFontFamily.times, bold: true),
          equals('Times-Bold'));
      expect(
        standardFontNameFor(TextFontFamily.times, bold: true, italic: true),
        equals('Times-BoldItalic'),
      );
      expect(standardFontNameFor(TextFontFamily.courier, italic: true),
          equals('Courier-Oblique'));
    });

    test('shouldSkipTextEdit skips untouched spans but burns style/text edits',
        () {
      const untouched = TextEditItem(
        id: '1',
        pageIndex: 0,
        xFrac: 0.1,
        yFrac: 0.2,
        text: 'Alpha',
        fontSizeFrac: 0.02,
        fontFamily: TextFontFamily.times,
        bold: false,
        italic: false,
        color: '#000000',
        origText: 'Alpha',
        origFontSizeFrac: 0.02,
        origColor: '#000000',
        origFontFamily: TextFontFamily.times,
        origBold: false,
        origItalic: false,
      );
      expect(shouldSkipTextEdit(untouched), isTrue);

      // Style-only edit (family + italic) must NOT be skipped
      final styleChanged = untouched.copyWith(
        fontFamily: TextFontFamily.courier,
        italic: true,
      );
      expect(shouldSkipTextEdit(styleChanged), isFalse);

      // Text edit must NOT be skipped
      final textChanged = untouched.copyWith(text: 'Beta');
      expect(shouldSkipTextEdit(textChanged), isFalse);
    });

    test('burnTextEdits burns changed style/text with cover box and skips noop',
        () {
      final out = burnTextEdits(
        _buildFlatPdf(),
        const [
          TextEditItem(
            id: 'skip',
            pageIndex: 0,
            xFrac: 0.1,
            yFrac: 0.1,
            text: 'Unchanged',
            fontSizeFrac: 0.02,
            origText: 'Unchanged',
          ),
          TextEditItem(
            id: 'burn',
            pageIndex: 0,
            xFrac: 0.15,
            yFrac: 0.3,
            text: 'Updated Serif',
            fontSizeFrac: 0.025,
            fontFamily: TextFontFamily.times,
            bold: true,
            italic: true,
            backgroundColor: '#ffffff',
            color: '#112233',
            origText: 'Old',
          ),
        ],
        fileName: 'sample.pdf',
      );
      expect(out.name, equals('sample-edited.pdf'));
      final raw = latin1.decode(out.bytes, allowInvalid: true);
      expect(raw, contains('/BaseFont /Times-BoldItalic'));
      expect(raw, contains('(Updated Serif) Tj'));
      expect(raw, isNot(contains('(Unchanged) Tj')));
    });
  });
}
