// Key-derivation for the PQC1 envelope. Byte-identical to the Dart twin:
// PBKDF2-HMAC-SHA-256 (RFC 8018) and SHAKE256 (FIPS 202) are standardized
// algorithms, so every conforming implementation produces the same bytes.
import { shake256, concatBytes } from '@winlinaung/post-quantum';

export const XWING_KEK_LABEL = 'pqc-envelope-v1/xwing-kek';

/** PBKDF2-HMAC-SHA-256 → 32-byte KEK (WebCrypto, RFC-identical). */
export async function deriveKekPassword(
  password: string,
  salt: Uint8Array,
  iterations: number,
): Promise<Uint8Array> {
  const buf = (b: Uint8Array): BufferSource => b as unknown as BufferSource;
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: buf(salt), iterations },
    keyMaterial,
    256,
  );
  return new Uint8Array(bits);
}

/** SHAKE256(label || sharedSecret, 32) — domain-separated KEK from an X-Wing
 * shared secret, derived with the post-quantum package's own SHAKE so the
 * twins agree byte-for-byte. */
export function deriveKekXwing(sharedSecret: Uint8Array): Uint8Array {
  const label = new TextEncoder().encode(XWING_KEK_LABEL);
  return shake256(concatBytes(label, sharedSecret), { dkLen: 32 });
}

/** KEK label for general-KEM (type-3) recipients: per-kemId domain
 * separation. X-Wing type-2 records keep XWING_KEK_LABEL forever — the two
 * label spaces must never collide. */
export function kemKekLabel(kemId: number): string {
  return `pqc-envelope-v1/kem/${kemId}-kek`;
}

/** SHAKE256(per-kemId label || sharedSecret, 32) for recipient type 3. */
export function deriveKemKek(kemId: number, sharedSecret: Uint8Array): Uint8Array {
  const label = new TextEncoder().encode(kemKekLabel(kemId));
  return shake256(concatBytes(label, sharedSecret), { dkLen: 32 });
}
