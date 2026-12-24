// PQC1 envelope format v1 — the post-quantum container behind
// pdfeditor.asia's "Post-Quantum Encrypt". Byte-identical to the Dart twin
// in packages/pdf_toolkit/lib/src/envelope.dart; CHANGE THE FORMAT ONLY IN
// BOTH FILES AT ONCE (spec lives at the top of each file).
//
// Layout (big-endian; content AAD = bytes[0 .. ciphertextOffset)):
//   magic "PQC1" | version u8=1 | recipientCount u8 (1..8)
//   per recipient: type u8 (1=password, 2=xwing, 3=kem)
//     password: kdfId u8=1 | iterations u32 | saltLen u8=16 | salt(16)
//               | wrapNonce(12) | wrapLen u16=48 | wrappedCEK(48)
//     xwing:    keyFp(8) | kemCt(1120) | wrapNonce(12) | wrapLen u16=48
//               | wrappedCEK(48)
//     kem:      kemId u8 | keyFp(8) | kemCtLen u16 | kemCt(kemCtLen)
//               | wrapNonce(12) | wrapLen u16=48 | wrappedCEK(48)
//   metaLen u16 | meta JSON {"name": "..."} (plaintext, authenticated)
//   contentNonce(12) | AES-256-GCM(CEK, contentNonce, plaintext, AAD) ct||tag
import { ml_kem768_x25519, randomBytes, concatBytes, bytesToHex } from '@winlinaung/post-quantum';
import { EnvelopeFormatError } from './errors';
import { deriveKekPassword, deriveKekXwing, deriveKemKek } from './kdf';
import { aesGcmSeal, NONCE_LEN, TAG_LEN } from './wrap';
import { keyFingerprint } from './keys';
import { RECIPIENT_KEM, kemById, kemNameById } from './kems';

export const ENVELOPE_MAGIC = 'PQC1';
export const ENVELOPE_VERSION = 1;
export const RECIPIENT_PASSWORD = 1;
export const RECIPIENT_XWING = 2;
export const KDF_PBKDF2_SHA256 = 1;
export const DEFAULT_ITERATIONS = 600_000; // OWASP 2023 recommendation
export const MIN_ITERATIONS = 1_000;
export const MAX_ITERATIONS = 10_000_000;
export const SALT_LEN = 16;
export const CEK_LEN = 32;
export const MAX_RECIPIENTS = 8;
export const MAX_META_LEN = 4096;
export const KEY_FP_LEN = 8;
export const XWING_CT_LEN = 1120; // ml_kem768_x25519 ciphertext
export const XWING_ENCAP_RAND_LEN = 64; // encapsulate() randomness
export const MIN_CIPHER_LEN = TAG_LEN + 1;

export interface EnvelopeRecipientPassword {
  type: 'password';
  password: string;
  iterations?: number;
}
export interface EnvelopeRecipientXwing {
  type: 'xwing';
  publicKey: Uint8Array;
}
export interface EnvelopeRecipientKem {
  type: 'kem';
  /** envelope-local KEM id (see ./kems.ts) */
  kemId: number;
  publicKey: Uint8Array;
}
export type EnvelopeRecipient = EnvelopeRecipientPassword | EnvelopeRecipientXwing | EnvelopeRecipientKem;

/** Everything random is injectable so goldens can rebuild envelopes
 * byte-for-byte. Per-record arrays are consumed in recipient order. */
export interface EnvelopeRandomness {
  cek?: Uint8Array;
  contentNonce?: Uint8Array;
  passwordSalt?: Uint8Array;
  passwordWrapNonce?: Uint8Array[];
  xwingWrapNonce?: Uint8Array[];
  xwingEncapRandomness?: Uint8Array[];
  kemWrapNonce?: Uint8Array[];
  kemEncapRandomness?: Uint8Array[];
}

export interface EnvelopeMeta {
  name: string;
}

export interface ParsedPasswordRecipient {
  type: 'password';
  iterations: number;
  salt: Uint8Array;
  wrapNonce: Uint8Array;
  wrappedCek: Uint8Array;
}
export interface ParsedXwingRecipient {
  type: 'xwing';
  keyFp: Uint8Array;
  kemCt: Uint8Array;
  wrapNonce: Uint8Array;
  wrappedCek: Uint8Array;
}
export interface ParsedKemRecipient {
  type: 'kem';
  kemId: number;
  keyFp: Uint8Array;
  kemCt: Uint8Array;
  wrapNonce: Uint8Array;
  wrappedCek: Uint8Array;
}
export type ParsedRecipient = ParsedPasswordRecipient | ParsedXwingRecipient | ParsedKemRecipient;

export interface ParsedEnvelope {
  version: number;
  meta: EnvelopeMeta;
  recipients: ParsedRecipient[];
  contentNonce: Uint8Array;
  /** AAD for the body — bytes[0 .. ciphertextOffset). */
  aad: Uint8Array;
  ciphertext: Uint8Array;
}

export interface InspectedEnvelope {
  version: number;
  name: string;
  recipients: Array<
    | { type: 'password' }
    | { type: 'xwing'; keyFpHex: string }
    | { type: 'kem'; kemId: number; kemName: string; keyFpHex: string }
  >;
}

export function isEnvelope(bytes: Uint8Array): boolean {
  return bytes.length >= 4 + 2 && asciiEquals(bytes.subarray(0, 4), ENVELOPE_MAGIC);
}

function asciiEquals(bytes: Uint8Array, s: string): boolean {
  if (bytes.length !== s.length) return false;
  for (let i = 0; i < s.length; i++) if (bytes[i] !== s.charCodeAt(i)) return false;
  return true;
}

const utf8 = new TextEncoder();
const utf8Decoder = new TextDecoder();

function u16(view: DataView, at: number): number {
  return view.getUint16(at, false);
}
function u32(view: DataView, at: number): number {
  return view.getUint32(at, false);
}

/** Build a complete envelope. Throws EnvelopeFormatError-family validation
 * errors (via Error) on bad inputs; wrap/derive failures propagate. */
export async function buildEnvelope(opts: {
  plaintext: Uint8Array;
  meta: EnvelopeMeta;
  recipients: EnvelopeRecipient[];
  randomness?: EnvelopeRandomness;
}): Promise<Uint8Array> {
  const { plaintext, meta, recipients } = opts;
  const rnd = opts.randomness ?? {};
  if (recipients.length < 1 || recipients.length > MAX_RECIPIENTS) {
    throw new Error(`Envelope needs 1–${MAX_RECIPIENTS} recipients`);
  }
  const nameBytes = utf8.encode(meta.name);
  if (nameBytes.length < 1 || nameBytes.length > 255) {
    throw new Error('File name must be 1–255 bytes');
  }

  const cek = rnd.cek ?? randomBytes(CEK_LEN);
  if (cek.length !== CEK_LEN) throw new Error('CEK must be 32 bytes');
  const contentNonce = rnd.contentNonce ?? randomBytes(NONCE_LEN);
  if (contentNonce.length !== NONCE_LEN) throw new Error('Content nonce must be 12 bytes');

  // -- recipient records -------------------------------------------------
  const recordChunks: Uint8Array[] = [];
  // All password records share one salt (the KDF params are per-record, but
  // a single salt dedupes derivation work and keeps goldens deterministic).
  const pwSalt = rnd.passwordSalt ?? randomBytes(SALT_LEN);
  if (pwSalt.length !== SALT_LEN) throw new Error('Salt must be 16 bytes');
  let pwWrapIdx = 0;
  let xwWrapIdx = 0;
  let xwEncIdx = 0;
  let kemWrapIdx = 0;
  let kemEncIdx = 0;
  let sawPassword = false;
  let sawXwing = false;
  let sawKem = false;
  for (const r of recipients) {
    if (r.type === 'password') {
      sawPassword = true;
      const iterations = r.iterations ?? DEFAULT_ITERATIONS;
      if (!Number.isInteger(iterations) || iterations < MIN_ITERATIONS || iterations > MAX_ITERATIONS) {
        throw new Error(`Iterations must be ${MIN_ITERATIONS}–${MAX_ITERATIONS}`);
      }
      const salt = pwSalt;
      const wrapNonce = rnd.passwordWrapNonce?.[pwWrapIdx] ?? randomBytes(NONCE_LEN);
      pwWrapIdx++;
      if (wrapNonce.length !== NONCE_LEN) throw new Error('Wrap nonce must be 12 bytes');
      const kek = await deriveKekPassword(r.password, salt, iterations);
      const wrapped = await aesGcmSeal(kek, wrapNonce, cek);
      if (wrapped.length !== CEK_LEN + TAG_LEN) throw new Error('Unexpected wrap length');
      const rec = new Uint8Array(1 + 1 + 4 + 1 + SALT_LEN + NONCE_LEN + 2 + wrapped.length);
      const v = new DataView(rec.buffer);
      let o = 0;
      rec[o++] = RECIPIENT_PASSWORD;
      rec[o++] = KDF_PBKDF2_SHA256;
      v.setUint32(o, iterations, false); o += 4;
      rec[o++] = SALT_LEN;
      rec.set(salt, o); o += SALT_LEN;
      rec.set(wrapNonce, o); o += NONCE_LEN;
      v.setUint16(o, wrapped.length, false); o += 2;
      rec.set(wrapped, o);
      recordChunks.push(rec);
    } else if (r.type === 'xwing') {
      sawXwing = true;
      if (r.publicKey.length !== ml_kem768_x25519.lengths.publicKey) {
        throw new Error(`X-Wing public key must be ${ml_kem768_x25519.lengths.publicKey} bytes`);
      }
      const fp = keyFingerprint(r.publicKey);
      const encRand = rnd.xwingEncapRandomness?.[xwEncIdx];
      xwEncIdx++;
      const enc = encRand
        ? ml_kem768_x25519.encapsulate(r.publicKey, encRand)
        : ml_kem768_x25519.encapsulate(r.publicKey);
      const wrapNonce = rnd.xwingWrapNonce?.[xwWrapIdx] ?? randomBytes(NONCE_LEN);
      xwWrapIdx++;
      if (wrapNonce.length !== NONCE_LEN) throw new Error('Wrap nonce must be 12 bytes');
      const kek = deriveKekXwing(enc.sharedSecret);
      const wrapped = await aesGcmSeal(kek, wrapNonce, cek);
      const rec = new Uint8Array(
        1 + KEY_FP_LEN + XWING_CT_LEN + NONCE_LEN + 2 + wrapped.length,
      );
      const v = new DataView(rec.buffer);
      let o = 0;
      rec[o++] = RECIPIENT_XWING;
      rec.set(fp, o); o += KEY_FP_LEN;
      rec.set(enc.cipherText, o); o += XWING_CT_LEN;
      rec.set(wrapNonce, o); o += NONCE_LEN;
      v.setUint16(o, wrapped.length, false); o += 2;
      rec.set(wrapped, o);
      recordChunks.push(rec);
    } else {
      // general-KEM recipient (type 3)
      sawKem = true;
      const def = kemById(r.kemId); // throws on unknown/reserved ids
      if (r.publicKey.length !== def.publicKeyLen) {
        throw new Error(`${def.name} public key must be ${def.publicKeyLen} bytes`);
      }
      const fp = keyFingerprint(r.publicKey);
      const encRand = rnd.kemEncapRandomness?.[kemEncIdx];
      kemEncIdx++;
      const enc = encRand ? def.kem.encapsulate(r.publicKey, encRand) : def.kem.encapsulate(r.publicKey);
      if (enc.cipherText.length !== def.ctLen) throw new Error(`Unexpected ${def.name} ciphertext length`);
      const wrapNonce = rnd.kemWrapNonce?.[kemWrapIdx] ?? randomBytes(NONCE_LEN);
      kemWrapIdx++;
      if (wrapNonce.length !== NONCE_LEN) throw new Error('Wrap nonce must be 12 bytes');
      const kek = deriveKemKek(def.id, enc.sharedSecret);
      const wrapped = await aesGcmSeal(kek, wrapNonce, cek);
      const rec = new Uint8Array(
        1 + 1 + KEY_FP_LEN + 2 + def.ctLen + NONCE_LEN + 2 + wrapped.length,
      );
      const v = new DataView(rec.buffer);
      let o = 0;
      rec[o++] = RECIPIENT_KEM;
      rec[o++] = def.id;
      rec.set(fp, o); o += KEY_FP_LEN;
      v.setUint16(o, def.ctLen, false); o += 2;
      rec.set(enc.cipherText, o); o += def.ctLen;
      rec.set(wrapNonce, o); o += NONCE_LEN;
      v.setUint16(o, wrapped.length, false); o += 2;
      rec.set(wrapped, o);
      recordChunks.push(rec);
    }
  }
  if (!sawPassword && !sawXwing && !sawKem) throw new Error('No valid recipients');

  // -- header ------------------------------------------------------------
  const magicBytes = utf8.encode(ENVELOPE_MAGIC);
  const header = new Uint8Array(magicBytes.length + 1 + 1);
  header.set(magicBytes, 0);
  header[magicBytes.length] = ENVELOPE_VERSION;
  header[magicBytes.length + 1] = recordChunks.length;

  const metaJson = utf8.encode(JSON.stringify({ name: meta.name }));
  if (metaJson.length > MAX_META_LEN) throw new Error('Metadata too large');
  const metaLenBytes = new Uint8Array(2);
  new DataView(metaLenBytes.buffer).setUint16(0, metaJson.length, false);

  const aad = concatBytes(header, ...recordChunks, metaLenBytes, metaJson, contentNonce);
  const ciphertext = await aesGcmSeal(cek, contentNonce, plaintext, aad);
  return concatBytes(aad, ciphertext);
}

/** Parse and validate a PQC1 envelope. Fail-closed: every field is checked. */
export function parseEnvelope(bytes: Uint8Array): ParsedEnvelope {
  const fail = (m: string): never => {
    throw new EnvelopeFormatError(m);
  };
  if (bytes.length < 4 + 1 + 1) fail('File is too short to be an encrypted container');
  if (!asciiEquals(bytes.subarray(0, 4), ENVELOPE_MAGIC)) fail('Not a quantum-encrypted container');
  if (bytes[4] !== ENVELOPE_VERSION) fail(`Unsupported envelope version ${bytes[4]}`);
  const count = bytes[5];
  if (count < 1 || count > MAX_RECIPIENTS) fail(`Invalid recipient count ${count}`);

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let o = 6;
  const need = (n: number, what: string) => {
    if (o + n > bytes.length) fail(`Truncated ${what}`);
  };

  const recipients: ParsedRecipient[] = [];
  for (let i = 0; i < count; i++) {
    need(1, 'recipient record');
    const type = bytes[o++];
    if (type === RECIPIENT_PASSWORD) {
      need(1 + 4 + 1, 'password record');
      const kdfId = bytes[o++];
      if (kdfId !== KDF_PBKDF2_SHA256) fail(`Unsupported KDF ${kdfId}`);
      const iterations = u32(view, o); o += 4;
      if (iterations < MIN_ITERATIONS || iterations > MAX_ITERATIONS) fail('Invalid iteration count');
      const saltLen = bytes[o++];
      if (saltLen !== SALT_LEN) fail(`Unsupported salt length ${saltLen}`);
      need(SALT_LEN + NONCE_LEN + 2, 'password record');
      const salt = bytes.slice(o, o + SALT_LEN); o += SALT_LEN;
      const wrapNonce = bytes.slice(o, o + NONCE_LEN); o += NONCE_LEN;
      const wrapLen = u16(view, o); o += 2;
      if (wrapLen !== CEK_LEN + TAG_LEN) fail('Invalid wrap length');
      need(wrapLen, 'wrapped key');
      const wrappedCek = bytes.slice(o, o + wrapLen); o += wrapLen;
      recipients.push({ type: 'password', iterations, salt, wrapNonce, wrappedCek });
    } else if (type === RECIPIENT_XWING) {
      need(KEY_FP_LEN + XWING_CT_LEN + NONCE_LEN + 2, 'key record');
      const keyFp = bytes.slice(o, o + KEY_FP_LEN); o += KEY_FP_LEN;
      const kemCt = bytes.slice(o, o + XWING_CT_LEN); o += XWING_CT_LEN;
      const wrapNonce = bytes.slice(o, o + NONCE_LEN); o += NONCE_LEN;
      const wrapLen = u16(view, o); o += 2;
      if (wrapLen !== CEK_LEN + TAG_LEN) fail('Invalid wrap length');
      need(wrapLen, 'wrapped key');
      const wrappedCek = bytes.slice(o, o + wrapLen); o += wrapLen;
      recipients.push({ type: 'xwing', keyFp, kemCt, wrapNonce, wrappedCek });
    } else if (type === RECIPIENT_KEM) {
      need(1 + KEY_FP_LEN + 2 + NONCE_LEN + 2, 'kem record');
      const kemId = bytes[o++];
      const def = kemById(kemId); // EnvelopeFormatError for unknown/reserved ids
      const keyFp = bytes.slice(o, o + KEY_FP_LEN); o += KEY_FP_LEN;
      const kemCtLen = u16(view, o); o += 2;
      if (kemCtLen !== def.ctLen) fail(`Invalid ${def.name} ciphertext length ${kemCtLen}`);
      need(kemCtLen, 'kem ciphertext');
      const kemCt = bytes.slice(o, o + kemCtLen); o += kemCtLen;
      need(NONCE_LEN + 2, 'kem record');
      const wrapNonce = bytes.slice(o, o + NONCE_LEN); o += NONCE_LEN;
      const wrapLen = u16(view, o); o += 2;
      if (wrapLen !== CEK_LEN + TAG_LEN) fail('Invalid wrap length');
      need(wrapLen, 'wrapped key');
      const wrappedCek = bytes.slice(o, o + wrapLen); o += wrapLen;
      recipients.push({ type: 'kem', kemId, keyFp, kemCt, wrapNonce, wrappedCek });
    } else {
      fail(`Unknown recipient type ${type}`);
    }
  }

  need(2, 'metadata length');
  const metaLen = u16(view, o); o += 2;
  if (metaLen > MAX_META_LEN) fail('Metadata too large');
  need(metaLen, 'metadata');
  const metaBytes = bytes.slice(o, o + metaLen); o += metaLen;
  const meta: EnvelopeMeta = (() => {
    try {
      const obj = JSON.parse(utf8Decoder.decode(metaBytes)) as { name?: unknown };
      if (typeof obj?.name !== 'string' || obj.name.length < 1 || obj.name.length > 255) {
        throw new Error('bad name');
      }
      return { name: obj.name };
    } catch {
      return fail('Corrupt envelope metadata'); // never returns
    }
  })();

  need(NONCE_LEN, 'content nonce');
  const contentNonce = bytes.slice(o, o + NONCE_LEN); o += NONCE_LEN;
  const aad = bytes.slice(0, o);
  const ciphertext = bytes.slice(o);
  if (ciphertext.length < MIN_CIPHER_LEN) fail('Encrypted body is too short');
  return { version: bytes[4], meta, recipients, contentNonce, aad, ciphertext };
}

/** Header-only look (no keys needed) — powers the decrypt UI. */
export function inspectEnvelope(bytes: Uint8Array): InspectedEnvelope {
  const env = parseEnvelope(bytes);
  return {
    version: env.version,
    name: env.meta.name,
    recipients: env.recipients.map((r) =>
      r.type === 'xwing'
        ? { type: 'xwing' as const, keyFpHex: bytesToHex(r.keyFp) }
        : r.type === 'kem'
          ? { type: 'kem' as const, kemId: r.kemId, kemName: kemNameById(r.kemId), keyFpHex: bytesToHex(r.keyFp) }
          : { type: 'password' as const },
    ),
  };
}
