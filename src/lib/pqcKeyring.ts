// Local keyring for the Post-Quantum Encrypt tool. Secret keys are stored as
// hex seeds — X-Wing uses a 32-byte root seed, ML-KEM a 64-byte keygen seed —
// and we derive the matching public key's fingerprint for display + envelope
// matching. Keys never leave the device — export is an explicit user action
// that downloads a plain-text .pqkey file.
import {
  bytesToHex,
  generateXwingKeypair,
  hexToBytes,
  keyFingerprint,
  kemById,
  KEM_ML_KEM_1024,
  KEM_ML_KEM_1024_P384,
  KEM_ML_KEM_768,
  KEM_ML_KEM_768_P256,
  xwingPublicKeyFromSeed,
} from '@winlinaung/pdf-toolkit/crypto';
import { saveBlob } from './download';

/** Key algorithms this keyring can hold. Absent field on a stored entry
 * means legacy X-Wing (all pre-algorithm entries). */
export type PqcKeyAlg = 'xwing' | 'ml-kem-768' | 'ml-kem-1024' | 'ml-kem-768-p256' | 'ml-kem-1024-p384';

/** Envelope kemId for a non-X-Wing algorithm (see crypto/kems.ts). */
export function algToKemId(alg: PqcKeyAlg): number | null {
  switch (alg) {
    case 'ml-kem-768':
      return KEM_ML_KEM_768;
    case 'ml-kem-1024':
      return KEM_ML_KEM_1024;
    case 'ml-kem-768-p256':
      return KEM_ML_KEM_768_P256;
    case 'ml-kem-1024-p384':
      return KEM_ML_KEM_1024_P384;
    default:
      return null; // xwing rides wire type 2, never a kemId
  }
}

export interface PqcKeyEntry {
  id: string;
  label: string;
  /** Secret seed as hex: 64 chars for X-Wing, 128 for ML-KEM. */
  sk: string;
  /** Public key fingerprint (8 bytes) as 16 hex chars. */
  fp: string;
  createdAt: number;
  /** Key algorithm; absent = legacy xwing. */
  alg?: PqcKeyAlg;
}

const STORE_KEY = 'pdfeditor-pqc-keys';
const MAX_KEYS = 8;

export function keyAlg(entry: PqcKeyEntry): PqcKeyAlg {
  return entry.alg ?? 'xwing';
}

/** Hex length of the secret seed for an algorithm (X-Wing and the CG
 * hybrids use 32-byte root seeds; pure ML-KEM uses a 64-byte keygen seed). */
export function seedHexLen(alg: PqcKeyAlg): number {
  return alg === 'ml-kem-768' || alg === 'ml-kem-1024' ? 128 : 64;
}

/** The public key a stored seed derives to, per algorithm. */
export function publicKeyFromSeed(seed: Uint8Array, alg: PqcKeyAlg): Uint8Array {
  if (alg === 'xwing') return xwingPublicKeyFromSeed(seed);
  return kemById(algToKemId(alg)!).kem.keygen(seed).publicKey;
}

export function fingerprintOf(skHex: string, alg: PqcKeyAlg = 'xwing'): string {
  return bytesToHex(keyFingerprint(publicKeyFromSeed(hexToBytes(skHex), alg)));
}

/** The secret seed a stored entry carries — what the engines take. */
export function seedOf(entry: PqcKeyEntry): Uint8Array {
  return hexToBytes(entry.sk);
}

export function listKeys(): PqcKeyEntry[] {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    const parsed = raw ? (JSON.parse(raw) as PqcKeyEntry[]) : [];
    return Array.isArray(parsed) ? parsed.filter((e) => e && typeof e.sk === 'string' && typeof e.fp === 'string') : [];
  } catch {
    return [];
  }
}

function writeKeys(keys: PqcKeyEntry[]): void {
  localStorage.setItem(STORE_KEY, JSON.stringify(keys));
}

/** Validate a pasted/uploaded secret key for an algorithm. */
export function isValidSecretHex(text: string, alg: PqcKeyAlg = 'xwing'): boolean {
  return new RegExp(`^[0-9a-fA-F]{${seedHexLen(alg)}}$`).test(text.trim());
}

/** Add a key from its hex secret. Dedupes by fingerprint; caps at 8. */
export function addKey(label: string, skHex: string, alg: PqcKeyAlg = 'xwing'): { entry?: PqcKeyEntry; error?: string } {
  const sk = skHex.trim().toLowerCase();
  if (!isValidSecretHex(sk, alg)) {
    return { error: `That does not look like a valid key (expected ${seedHexLen(alg)} hex characters for ${alg === 'xwing' ? 'X-Wing' : alg === 'ml-kem-768' ? 'ML-KEM-768' : 'ML-KEM-1024'}).` };
  }
  const fp = fingerprintOf(sk, alg);
  const keys = listKeys();
  if (keys.some((k) => k.fp === fp)) return { error: 'This key is already saved in this browser.' };
  if (keys.length >= MAX_KEYS) return { error: `You can store up to ${MAX_KEYS} keys in this browser.` };
  const entry: PqcKeyEntry = {
    id: `k${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`,
    label: label.trim() || 'Key',
    sk,
    fp,
    createdAt: Date.now(),
    ...(alg === 'xwing' ? {} : { alg }),
  };
  writeKeys([...keys, entry]);
  return { entry };
}

export function removeKey(id: string): void {
  writeKeys(listKeys().filter((k) => k.id !== id));
}

export function renameKey(id: string, label: string): void {
  writeKeys(listKeys().map((k) => (k.id === id ? { ...k, label } : k)));
}

/** Generate a fresh keypair and store it. Returns the full entry (secret shown once by the caller). */
export function generateAndStoreKey(label: string, alg: PqcKeyAlg = 'xwing'): PqcKeyEntry {
  let skHex: string;
  if (alg === 'xwing') {
    skHex = bytesToHex(generateXwingKeypair().secretKey);
  } else {
    // store the keygen SEED (the full secret key derives from it
    // deterministically) — same storage model as the X-Wing seed
    const def = kemById(algToKemId(alg)!);
    const seed = crypto.getRandomValues(new Uint8Array(def.seedLen));
    def.kem.keygen(seed); // validate the seed derives cleanly before storing
    skHex = bytesToHex(seed);
  }
  const res = addKey(label, skHex, alg);
  if (!res.entry) throw new Error(res.error ?? 'Could not store the key');
  return res.entry;
}

/** Download the secret key as a plain-text .pqkey file. */
export function exportKeyFile(entry: PqcKeyEntry): void {
  saveBlob(new Blob([entry.sk], { type: 'text/plain' }), `pqc-key-${entry.fp.slice(0, 8)}.pqkey`);
}
