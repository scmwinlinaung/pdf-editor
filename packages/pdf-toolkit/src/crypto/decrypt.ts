// Post-quantum decrypt engine — opens a PQC1 envelope and restores the
// exact original bytes. Tries fingerprint-matched X-Wing keys first, then
// the password record; wrong credentials throw the RETRIABLE PqcUnlockError.
import { fileToUint8Array } from '../core/files';
import type { OutputFile, ToolContext } from '../types';
import { ml_kem768_x25519, bytesToHex } from '@winlinaung/post-quantum';
import { isEnvelope, parseEnvelope } from './envelope';
import { PqcDataError, PqcUnlockError, WrapError } from './errors';
import { aesGcmOpen } from './wrap';
import { deriveKekPassword, deriveKekXwing, deriveKemKek } from './kdf';
import { keyFingerprint, xwingPublicKeyFromSeed } from './keys';
import { kemById } from './kems';

export interface DecryptPqcOptions {
  password?: string;
  /** X-Wing secret keys (32-byte seeds) to try (wire type 2 records). */
  keys?: Uint8Array[];
  /** General-KEM keys by algorithm (wire type 3 records): {seed, kemId}. A
   * candidate only matches a record when BOTH kemId and fingerprint agree. */
  kemKeys?: Array<{ seed: Uint8Array; kemId: number }>;
}

export async function decryptPqc({ files, options, report, signal }: ToolContext): Promise<OutputFile[]> {
  const opts = options as unknown as DecryptPqcOptions;
  const password = typeof opts.password === 'string' && opts.password.length > 0 ? opts.password : undefined;
  const keys = opts.keys ?? [];
  const kemKeys = opts.kemKeys ?? [];

  const bytes = await fileToUint8Array(files[0]);
  if (!isEnvelope(bytes)) {
    if (
      bytes.length >= 4 &&
      bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 // "%PDF"
    ) {
      throw new Error('This is a plain PDF. Use "Remove password" (unlock-pdf) for standard password-protected PDFs.');
    }
    throw new PqcUnlockError('This file is not a quantum-encrypted (.pqc) container.');
  }
  const env = parseEnvelope(bytes);

  signal.throwIfAborted();
  report({ percent: 20, label: 'Matching unlock methods' });

  const tryUnwrap = async (kek: Uint8Array, wrapNonce: Uint8Array, wrappedCek: Uint8Array) => {
    try {
      return await aesGcmOpen(kek, wrapNonce, wrappedCek);
    } catch (e) {
      if (e instanceof WrapError) return null;
      throw e;
    }
  };

  let cek: Uint8Array | null = null;

  // X-Wing records whose fingerprint matches a provided key.
  for (const rec of env.recipients) {
    if (rec.type !== 'xwing' || keys.length === 0) continue;
    const recFp = bytesToHex(rec.keyFp);
    for (const seed of keys) {
      const pk = xwingPublicKeyFromSeed(seed);
      if (bytesToHex(keyFingerprint(pk)) !== recFp) continue;
      try {
        const ss = ml_kem768_x25519.decapsulate(rec.kemCt, seed); // throws on low-order points
        cek = await tryUnwrap(deriveKekXwing(ss), rec.wrapNonce, rec.wrappedCek);
      } catch {
        cek = null; // bad point / malformed record — try the next candidate
      }
      if (cek) break;
    }
    if (cek) break;
  }

  // General-KEM records (type 3): kemId AND fingerprint must both match a
  // candidate — a key for another algorithm never false-matches.
  for (const rec of env.recipients) {
    if (rec.type !== 'kem' || kemKeys.length === 0) continue;
    const recFp = bytesToHex(rec.keyFp);
    for (const { seed, kemId } of kemKeys) {
      if (kemId !== rec.kemId) continue;
      let def;
      try {
        def = kemById(kemId);
      } catch {
        continue; // reserved/unknown algorithm — this key can't match anything
      }
      const kp = def.kem.keygen(seed);
      if (bytesToHex(keyFingerprint(kp.publicKey)) !== recFp) continue;
      const sk = kp.secretKey;
      try {
        const ss = def.kem.decapsulate(rec.kemCt, sk);
        cek = await tryUnwrap(deriveKemKek(kemId, ss), rec.wrapNonce, rec.wrappedCek);
      } catch {
        cek = null; // bad point / malformed record — try the next candidate
      }
      if (cek) break;
    }
    if (cek) break;
  }

  // Password records.
  if (!cek && password) {
    for (const rec of env.recipients) {
      if (rec.type !== 'password') continue;
      const kek = await deriveKekPassword(password, rec.salt, rec.iterations);
      cek = await tryUnwrap(kek, rec.wrapNonce, rec.wrappedCek);
      if (cek) break;
    }
  }

  if (!cek) {
    throw new PqcUnlockError('That password or key did not unlock the file. Check it and try again.');
  }

  signal.throwIfAborted();
  report({ percent: 60, label: 'Decrypting file' });
  let plain: Uint8Array;
  try {
    plain = await aesGcmOpen(cek, env.contentNonce, env.ciphertext, env.aad);
  } catch (e) {
    if (e instanceof WrapError) {
      throw new PqcDataError('The encrypted contents failed verification — this .pqc file is corrupted.');
    }
    throw e;
  }

  report({ percent: 100 });
  const safeName = sanitizeName(env.meta.name) ?? `${files[0].name.replace(/\.pqc$/i, '')}-decrypted.pdf`;
  return [{ name: safeName, blob: new Blob([plain as unknown as BlobPart], { type: 'application/pdf' }) }];
}

function sanitizeName(name: string): string | null {
  if (!name || name.length > 255) return null;
  if (/[/\\\0]/.test(name)) return null;
  return name;
}
