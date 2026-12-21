/** Base class for envelope errors — lets hosts branch on `err.name` without
 * importing the classes (matches how PdfPasswordError is handled). */
export class PqcEnvelopeError extends Error {
  constructor(name: string, message: string) {
    super(message);
    this.name = name;
  }
}

/** The bytes are not a well-formed PQC1 envelope (bad magic/version/layout). */
export class EnvelopeFormatError extends PqcEnvelopeError {
  constructor(message: string) {
    super('EnvelopeFormatError', message);
  }
}

/** Wrong password or no matching key — RETRIABLE in place (the file is fine,
 * the credential is wrong). Mirrors PdfPasswordError's UX contract. */
export class PqcUnlockError extends PqcEnvelopeError {
  constructor(message: string) {
    super('PqcUnlockError', message);
  }
}

/** A recipient unwrapped the key but the encrypted body failed GCM
 * authentication — the container is corrupted. Not retriable. */
export class PqcDataError extends PqcEnvelopeError {
  constructor(message: string) {
    super('PqcDataError', message);
  }
}

/** GCM unwrap/open failure (auth tag mismatch) — internal, callers translate. */
export class WrapError extends Error {
  constructor(message = 'Authentication failed') {
    super(message);
    this.name = 'WrapError';
  }
}
