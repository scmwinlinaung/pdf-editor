// AES-256-GCM seal/open over WebCrypto (browser + Node >=20.19). Output is
// ct||tag — exactly what the Dart twin assembles from cryptography's
// SecretBox, so the envelope bytes match across languages.
import { WrapError } from './errors';

export const NONCE_LEN = 12;
export const TAG_LEN = 16;

// TS 5.9's generic typed arrays make Uint8Array<ArrayBufferLike> ≠
// BufferSource; every buffer here is a plain ArrayBuffer-backed view (file
// bytes or fresh allocations), so this cast is sound.
const buf = (b: Uint8Array): BufferSource => b as unknown as BufferSource;

async function importAesKey(keyBytes: Uint8Array, usage: KeyUsage[]) {
  return crypto.subtle.importKey('raw', buf(keyBytes), 'AES-GCM', false, usage);
}

/** Encrypt → ciphertext||tag (16-byte tag appended). */
export async function aesGcmSeal(
  keyBytes: Uint8Array,
  nonce: Uint8Array,
  plaintext: Uint8Array,
  aad?: Uint8Array,
): Promise<Uint8Array> {
  const key = await importAesKey(keyBytes, ['encrypt']);
  // Chrome rejects `additionalData: undefined` outright (Node treats it as
  // absent) — the member must be omitted, not set to undefined.
  const params: AesGcmParams = { name: 'AES-GCM', iv: buf(nonce), tagLength: TAG_LEN * 8 };
  if (aad) params.additionalData = buf(aad);
  const ct = await crypto.subtle.encrypt(params, key, buf(plaintext));
  return new Uint8Array(ct);
}

/** Decrypt ct||tag → plaintext; auth failure throws WrapError. */
export async function aesGcmOpen(
  keyBytes: Uint8Array,
  nonce: Uint8Array,
  ciphertextAndTag: Uint8Array,
  aad?: Uint8Array,
): Promise<Uint8Array> {
  const key = await importAesKey(keyBytes, ['decrypt']);
  const params: AesGcmParams = { name: 'AES-GCM', iv: buf(nonce), tagLength: TAG_LEN * 8 };
  if (aad) params.additionalData = buf(aad);
  try {
    return new Uint8Array(await crypto.subtle.decrypt(params, key, buf(ciphertextAndTag)));
  } catch {
    throw new WrapError();
  }
}
