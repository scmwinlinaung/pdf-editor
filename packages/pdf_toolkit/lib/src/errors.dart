/// Base class for every error pdf_toolkit throws. Catch this to handle any
/// toolkit failure; the subclasses carry the specific cause.
class PdfToolkitException implements Exception {
  final String message;
  const PdfToolkitException(this.message);

  @override
  String toString() => '$runtimeType: $message';
}

/// The document is encrypted. pdf_toolkit v1 does not decrypt — remove the
/// password first (e.g. with the unlock tool on pdfeditor.asia, which runs
/// the same engines as the npm package).
class PdfEncryptedException extends PdfToolkitException {
  const PdfEncryptedException([
    super.message =
        'Encrypted PDFs are not supported yet — remove the password first.',
  ]);
}

/// The file's cross-reference table or object structure is unreadable.
class PdfStructureException extends PdfToolkitException {
  const PdfStructureException(super.message);
}

/// The operation needs something the pure-Dart v1 deliberately does not
/// implement (e.g. PNG embedding, non-WinAnsi watermark text).
class UnsupportedFeatureException extends PdfToolkitException {
  const UnsupportedFeatureException(super.message);
}
