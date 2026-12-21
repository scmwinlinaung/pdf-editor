// Local keyring for the Post-Quantum Encrypt tool. X-Wing secret keys are
// 32-byte seeds; we store the hex in localStorage and derive the matching
// public key's fingerprint for display + envelope matching. Keys never
// leave the device — export is an explicit user action that downloads a
// plain-text .pqkey file.
import {
  bytesToHex,
  generateXwingKeypair,
  hexToBytes,
  keyFingerprint,
  xwingPublicKeyFromSeed,
} from '@winlinaung/pdf-toolkit/crypto';
import { saveBlob } from './download';

export interface PqcKeyEntry {
  id: string;
  label: string;
  /** X-Wing secret key (32-byte seed) as 64 hex chars. */
  sk: string;
  /** Public key fingerprint (8 bytes) as 16 hex chars. */
  fp: string;
  createdAt: number;
}

const STORE_KEY = 'pdfeditor-pqc-keys';
const MAX_KEYS = 8;

export function fingerprintOf(skHex: string): string {
  return bytesToHex(keyFingerprint(xwingPublicKeyFromSeed(hexToBytes(skHex))));
}

/** The 32-byte secret seed a stored entry carries — what the engines take. */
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

/** Validate a pasted/uploaded secret key: 64 hex chars. */
export function isValidSecretHex(text: string): boolean {
  return /^[0-9a-fA-F]{64}$/.test(text.trim());
}

/** Add a key from its 64-hex secret. Dedupes by fingerprint; caps at 8. */
export function addKey(label: string, skHex: string): { entry?: PqcKeyEntry; error?: string } {
  const sk = skHex.trim().toLowerCase();
  if (!isValidSecretHex(sk)) return { error: 'That does not look like a valid key (expected 64 hex characters).' };
  const fp = fingerprintOf(sk);
  const keys = listKeys();
  if (keys.some((k) => k.fp === fp)) return { error: 'This key is already saved in this browser.' };
  if (keys.length >= MAX_KEYS) return { error: `You can store up to ${MAX_KEYS} keys in this browser.` };
  const entry: PqcKeyEntry = {
    id: `k${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`,
    label: label.trim() || 'Key',
    sk,
    fp,
    createdAt: Date.now(),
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
export function generateAndStoreKey(label: string): PqcKeyEntry {
  const { secretKey } = generateXwingKeypair();
  const skHex = bytesToHex(secretKey);
  const res = addKey(label, skHex);
  if (!res.entry) throw new Error(res.error ?? 'Could not store the key');
  return res.entry;
}

/** Download the secret key as a plain-text .pqkey file. */
export function exportKeyFile(entry: PqcKeyEntry): void {
  saveBlob(new Blob([entry.sk], { type: 'text/plain' }), `pqc-key-${entry.fp.slice(0, 8)}.pqkey`);
}
