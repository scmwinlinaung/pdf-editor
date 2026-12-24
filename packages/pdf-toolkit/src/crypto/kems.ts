// Envelope-local KEM registry for PQC1 recipient type 3 (general KEM
// recipients). Deliberately NOT the post-quantum package's algorithm table —
// these bytes are part of the cross-language envelope contract and must never
// renumber. Byte-identical to the Dart twin in
// packages/pdf_toolkit/lib/src/envelope.dart (RECIPIENT_KEM + KEM_* constants
// live beside the format there).
//
// Ids 4 and 5 are the CG hybrids @winlinaung/post-quantum ships from v0.4.0 —
// they were fail-closed before that version; keep the ids stable forever.
import { ml_kem1024_p384, ml_kem768, ml_kem768_p256, ml_kem768_x25519 } from '@winlinaung/post-quantum';
import { ml_kem1024 } from '@winlinaung/post-quantum';
import type { KEM } from '@winlinaung/post-quantum';
import { EnvelopeFormatError } from './errors';

/** recipient record type u8 for general-KEM recipients */
export const RECIPIENT_KEM = 3;

export const KEM_ML_KEM_768 = 1;
export const KEM_ML_KEM_1024 = 2;
export const KEM_ML_KEM_768_X25519 = 3; // general-form X-Wing (encrypt keeps emitting type 2)
export const KEM_ML_KEM_768_P256 = 4; // RESERVED — needs @winlinaung/post-quantum v0.4
export const KEM_ML_KEM_1024_P384 = 5; // RESERVED — needs @winlinaung/post-quantum v0.4

export interface KemDefinition {
  id: number;
  /** human name for UI + inspector output */
  name: string;
  kem: KEM;
  /** ciphertext length the envelope validates exactly */
  ctLen: number;
  publicKeyLen: number;
  /** secret SEED length (keyring model: seed in, sk derived via keygen) */
  seedLen: number;
  /** explicit randomness length for encapsulate() (goldens) */
  encRandLen: number;
  /** false while the post-quantum package lacks the algorithm */
  implemented: boolean;
}

export const KEM_REGISTRY: KemDefinition[] = [
  {
    id: KEM_ML_KEM_768,
    name: 'ML-KEM-768',
    kem: ml_kem768,
    ctLen: ml_kem768.lengths.cipherText,
    publicKeyLen: ml_kem768.lengths.publicKey,
    seedLen: ml_kem768.lengths.seed ?? 64,
    encRandLen: ml_kem768.lengths.msgRand ?? 32,
    implemented: true,
  },
  {
    id: KEM_ML_KEM_1024,
    name: 'ML-KEM-1024',
    kem: ml_kem1024,
    ctLen: ml_kem1024.lengths.cipherText,
    publicKeyLen: ml_kem1024.lengths.publicKey,
    seedLen: ml_kem1024.lengths.seed ?? 64,
    encRandLen: ml_kem1024.lengths.msgRand ?? 32,
    implemented: true,
  },
  {
    id: KEM_ML_KEM_768_X25519,
    name: 'ML-KEM-768-X25519 (X-Wing)',
    kem: ml_kem768_x25519,
    ctLen: ml_kem768_x25519.lengths.cipherText,
    publicKeyLen: ml_kem768_x25519.lengths.publicKey,
    seedLen: ml_kem768_x25519.lengths.seed ?? 32,
    encRandLen: ml_kem768_x25519.lengths.msgRand ?? 64,
    implemented: true,
  },
  {
    id: KEM_ML_KEM_768_P256,
    name: 'ML-KEM-768-P256',
    kem: ml_kem768_p256,
    ctLen: ml_kem768_p256.lengths.cipherText,
    publicKeyLen: ml_kem768_p256.lengths.publicKey,
    seedLen: ml_kem768_p256.lengths.seed ?? 32,
    encRandLen: ml_kem768_p256.lengths.msgRand ?? 160,
    implemented: true,
  },
  {
    id: KEM_ML_KEM_1024_P384,
    name: 'ML-KEM-1024-P384',
    kem: ml_kem1024_p384,
    ctLen: ml_kem1024_p384.lengths.cipherText,
    publicKeyLen: ml_kem1024_p384.lengths.publicKey,
    seedLen: ml_kem1024_p384.lengths.seed ?? 32,
    encRandLen: ml_kem1024_p384.lengths.msgRand ?? 80,
    implemented: true,
  },
];

/** Look up a KEM by envelope kemId. Throws EnvelopeFormatError for unknown
 * or unimplemented ids — the parser fails closed. */
export function kemById(kemId: number): KemDefinition {
  const def = KEM_REGISTRY.find((k) => k.id === kemId);
  if (!def) throw new EnvelopeFormatError(`Unknown KEM id ${kemId}`);
  if (!def.implemented) throw new EnvelopeFormatError(`KEM ${def.name} requires a newer @winlinaung/post-quantum`);
  return def;
}

/** Name for a kemId even when reserved (inspector/UI surfaces). */
export function kemNameById(kemId: number): string {
  return KEM_REGISTRY.find((k) => k.id === kemId)?.name ?? `KEM ${kemId}`;
}
