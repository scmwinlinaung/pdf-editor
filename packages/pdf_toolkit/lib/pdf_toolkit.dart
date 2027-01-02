/// Pure-Dart PDF toolkit: merge, split, organize (reorder/rotate),
/// JPEG-to-PDF, page numbers, text watermarks, rubber stamps, and
/// post-quantum whole-file encryption (.pqc containers, ML-KEM-768 +
/// X25519) — the document-engine companion to the @winlinaung/pdf-toolkit
/// npm package behind pdfeditor.asia.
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
///
/// The post-quantum pair — [encryptPqc] / [decryptPqc] — is the only ASYNC
/// part of this package (PBKDF2 at 600 000 iterations must not block a UI
/// isolate). Everything else stays sync.
library;

export 'src/annotations.dart'
    show
        AnnotationHistory,
        TextEditItem,
        TextFontFamily,
        burnTextEdits,
        shouldSkipTextEdit,
        standardFontNameFor;
export 'src/colors.dart' show hexToRgb01;
export 'src/document.dart' show PdfDocument;
export 'src/errors.dart'
    show
        FormInspectionException,
        PdfEncryptedException,
        PdfStructureException,
        PdfToolkitException,
        PqcDataException,
        PqcEnvelopeException,
        UnsupportedFeatureException;
export 'src/forms.dart'
    show
        FillFormResult,
        FormFieldType,
        PdfFormField,
        PdfRect,
        countFilledFormValues,
        decodePdfText,
        encodePdfText,
        escapePdfName,
        fillPdfForm,
        humanizeFieldName,
        inspectFormFields,
        isSignatureField;
export 'src/envelope.dart'
    show
        CEK_LEN,
        DEFAULT_ITERATIONS,
        ENVELOPE_MAGIC,
        ENVELOPE_VERSION,
        KEY_FP_LEN,
        KDF_PBKDF2_SHA256,
        MAX_ITERATIONS,
        MAX_META_LEN,
        MAX_RECIPIENTS,
        MIN_CIPHER_LEN,
        MIN_ITERATIONS,
        NONCE_LEN,
        RECIPIENT_PASSWORD,
        RECIPIENT_XWING,
        RECIPIENT_KEM,
        SALT_LEN,
        TAG_LEN,
        XWING_CT_LEN,
        KEM_ML_KEM_768,
        KEM_ML_KEM_1024,
        KEM_ML_KEM_768_X25519,
        KEM_ML_KEM_768_P256,
        KEM_ML_KEM_1024_P384,
        KemSpec,
        kemSpecById,
        InspectedEnvelope,
        InspectedRecipient,
        ParsedEnvelope,
        ParsedKemRecipient,
        ParsedPasswordRecipient,
        ParsedRecipient,
        ParsedXwingRecipient,
        inspectEnvelope,
        isEnvelope,
        parseEnvelope;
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
export 'src/pqc.dart'
    show
        XWING_KEK_LABEL,
        kemKekLabel,
        KemSecretKey,
        PqcRandomness,
        PqcRecipient,
        RecipientKem,
        RecipientPassword,
        RecipientXwing,
        decryptPqc,
        encryptPqc,
        xwingFingerprint,
        xwingPublicKeyFromSeed;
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
export 'src/ink.dart' show InkPoint, InkStroke, PageImage, inkPdf, inkStrokeOps;
