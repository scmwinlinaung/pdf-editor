// Lazy gateway to @cantoo/pdf-lib. Never import this module's dependencies at
// the top level of a server component — the library is browser-only and must
// stay out of the initial bundle.

type PdfLib = typeof import('@cantoo/pdf-lib');

let libPromise: Promise<PdfLib> | null = null;

export function getPdfLib(): Promise<PdfLib> {
  libPromise ??= import('@cantoo/pdf-lib');
  return libPromise;
}

/** The document is encrypted and no password was supplied. */
export class PdfEncryptedError extends Error {
  constructor() {
    super('This PDF is password-protected.');
    this.name = 'PdfEncryptedError';
  }
}

/** A password was supplied but it is incorrect. Retriable in-place. */
export class PdfPasswordError extends Error {
  constructor(message = 'That password did not unlock the document. Check it and try again.') {
    super(message);
    this.name = 'PdfPasswordError';
  }
}

function isEncryptionError(err: unknown): boolean {
  const msg = err instanceof Error ? `${err.name} ${err.message}` : String(err);
  // cantoo throws "Password incorrect" (no "encrypt" in the message) for a
  // wrong password on AES documents — both cases map to the password flow.
  return /encrypt|password/i.test(msg);
}

/**
 * Load a PDF. Without a password, an encrypted file throws PdfEncryptedError
 * (never produce corrupt output via ignoreEncryption). With a password, a
 * wrong password throws PdfPasswordError.
 */
export async function loadPdf(bytes: Uint8Array, password?: string) {
  const lib = await getPdfLib();
  if (password !== undefined) {
    try {
      const doc = await lib.PDFDocument.load(bytes, { password });
      stripEncryptionLeftovers(doc, lib);
      return doc;
    } catch (err) {
      if (isEncryptionError(err)) throw new PdfPasswordError();
      throw err;
    }
  }
  try {
    return await lib.PDFDocument.load(bytes);
  } catch (err) {
    if (isEncryptionError(err)) throw new PdfEncryptedError();
    throw err;
  }
}

/**
 * After a password-decrypted load, remnants of the original encryption stay in
 * the context as ordinary indirect objects: the /Encrypt dictionary and the
 * old /Type /XRef cross-reference streams (whose dicts carry /Encrypt). Cantoo
 * merges ANY /Type /XRef object's dict into trailerInfo on reparse, so a
 * saved output would re-open as "encrypted" even though its content is
 * decrypted. Dropping these leftovers makes every save() clean.
 */
function stripEncryptionLeftovers(
  doc: Awaited<ReturnType<typeof import('@cantoo/pdf-lib').PDFDocument.load>>,
  lib: Awaited<ReturnType<typeof getPdfLib>>,
): void {
  const { PDFDict, PDFName, PDFRawStream } = lib;
  const xref = PDFName.of('XRef');
  const standard = PDFName.of('Standard');
  for (const [ref, obj] of doc.context.enumerateIndirectObjects()) {
    if (obj instanceof PDFRawStream) {
      if (obj.dict.get(PDFName.of('Type')) === xref) doc.context.delete(ref);
      continue;
    }
    if (obj instanceof PDFDict) {
      if (obj.get(PDFName.of('Type')) === xref || obj.get(PDFName.of('Filter')) === standard) {
        doc.context.delete(ref);
      }
    }
  }
  delete doc.context.trailerInfo.Encrypt;
}

/**
 * Probe a document without decrypting (ignoreEncryption) — used to check
 * `isEncrypted` state cheaply before deciding the workflow.
 */
export async function probePdf(bytes: Uint8Array) {
  const { PDFDocument } = await getPdfLib();
  return PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
}
