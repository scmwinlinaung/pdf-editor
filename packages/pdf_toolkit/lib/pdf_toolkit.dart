/// Pure-Dart PDF toolkit: merge, split, organize (reorder/rotate),
/// JPEG-to-PDF, page numbers, text watermarks, and rubber stamps — the
/// document-engine companion to the @winlinaung/pdf-toolkit npm package
/// behind pdfeditor.asia.
///
/// ```dart
/// import 'dart:io';
/// import 'package:pdf_toolkit/pdf_toolkit.dart';
///
/// final merged = mergePdfs([await File('a.pdf').readAsBytes(), await File('b.pdf').readAsBytes()]);
/// await File('merged.pdf').writeAsBytes(merged.bytes);
/// ```
///
/// All operations parse the input fully (classic xref tables, xref streams,
/// object streams), deep-copy what they keep, and emit a fresh classic-xref
/// PDF. Encrypted input throws [PdfEncryptedException]; unreadable structure
/// throws [PdfStructureException].
library;

export 'src/annotations.dart' show AnnotationHistory;
export 'src/colors.dart' show hexToRgb01;
export 'src/document.dart' show PdfDocument;
export 'src/errors.dart'
    show
        PdfEncryptedException,
        PdfStructureException,
        PdfToolkitException,
        UnsupportedFeatureException;
export 'src/fonts.dart'
    show
        boldHeightAtSize,
        boldWidthOfTextAtSize,
        encodeWinAnsi,
        heightAtSize,
        isWinAnsi,
        widthOfTextAtSize;
export 'src/objects.dart'
    show
        PdfArray,
        PdfBool,
        PdfDict,
        PdfDictX,
        PdfName,
        PdfNullValue,
        PdfNum,
        PdfRef,
        PdfString,
        PdfStreamValue,
        PdfValue;
export 'src/operations.dart'
    show
        ImagePageSize,
        OrganizedPage,
        PageNumberPosition,
        SplitMode,
        ToolOutput,
        ToolOutputs,
        WatermarkPosition,
        addPageNumbers,
        calcWatermarkPosition,
        jpgToPdf,
        mergePdfs,
        organizePdf,
        splitPdf,
        watermarkPdf;
export 'src/page_ranges.dart' show RangeParseResult, parsePageRanges;
export 'src/reader.dart' show PageInfo, PdfReader;
export 'src/stamps.dart'
    show
        StampBorder,
        StampItem,
        StampLayout,
        stampBurnOps,
        stampLayout,
        stampPdf,
        wrapText,
        kStampBorderW,
        kStampDoubleInset,
        kStampLineHeight,
        kStampPadX,
        kStampPadY;
