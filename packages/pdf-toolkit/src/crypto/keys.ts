// X-Wing (ml_kem768_x25519) key helpers for the PQC1 envelope. A "key" at
// the API surface is the 32-byte X-Wing SECRET (root seed) — the public key
// is derived from it when needed (keygen is deterministic in the seed).
import { ml_kem768_x25519, sha3_256, bytesToHex, hexToBytes } from '@winlinaung/post-quantum';

export type XWingKeypair = { publicKey: Uint8Array; secretKey: Uint8Array };

/** Fresh keypair; pass a 32-byte seed for deterministic goldens. */
export function generateXwingKeypair(seed?: Uint8Array): XWingKeypair {
  return ml_kem768_x25519.keygen(seed);
}

/** The public key a seed decrypts with — used by encryptors who only hold
 * secret keys (encrypting "to yourself"). */
export function xwingPublicKeyFromSeed(secretKey: Uint8Array): Uint8Array {
  return ml_kem768_x25519.keygen(secretKey).publicKey;
}

/** 8-byte public-key fingerprint = sha3_256(publicKey)[0..7]. Stored in the
 * envelope header so a decryptor can tell which of its keys matches. */
export function keyFingerprint(publicKey: Uint8Array): Uint8Array {
  return sha3_256(publicKey).slice(0, 8);
}

export { bytesToHex, hexToBytes };
