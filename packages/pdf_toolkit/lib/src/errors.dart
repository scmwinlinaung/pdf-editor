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
  final String? suggestSlug;
  const PdfEncryptedException([
    super.message =
        'Encrypted PDFs are not supported yet — remove the password first.',
    this.suggestSlug = 'unlock-pdf',
  ]);
}

/// An inspection or tool precondition failure that carries an optional
/// recommended follow-up tool slug (e.g. `edit-pdf` for a flat PDF without
/// AcroForm fields, or `unlock-pdf` for encrypted input).
class FormInspectionException extends PdfToolkitException {
  final String? suggestSlug;
  const FormInspectionException(super.message, {this.suggestSlug});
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

/// A `.pqc` container problem: either the envelope bytes are malformed
/// (fail-closed parse) or the supplied password / keys did not unlock it.
/// Both cases are safe to retry with different credentials — unlike
/// [PqcDataException], nothing was decrypted yet.
class PqcEnvelopeException extends PdfToolkitException {
  const PqcEnvelopeException(super.message);
}

/// The file key unwrapped but the encrypted body failed AES-GCM
/// verification — the `.pqc` file is corrupted. Not retriable.
class PqcDataException extends PqcEnvelopeException {
  const PqcDataException(super.message);
}
