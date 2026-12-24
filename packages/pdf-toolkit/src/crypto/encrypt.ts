// Post-quantum encrypt engine — whole-file AES-256-GCM inside a PQC1
// envelope (see ./envelope.ts for the format). The .pqc output is NOT a PDF;
// pdfeditor.asia's Post-Quantum Encrypt page (or this toolkit) opens it.
import { fileToUint8Array } from '../core/files';
import type { OutputFile, ToolContext } from '../types';
import { buildEnvelope, isEnvelope, MAX_RECIPIENTS } from './envelope';
import { xwingPublicKeyFromSeed } from './keys';
import { kemById } from './kems';
import type { EnvelopeRecipient } from './envelope';

export interface EncryptPqcOptions {
  /** Unlock password (min 8 chars). Optional if keys are given. */
  password?: string;
  /** X-Wing SECRET keys (32-byte seeds) to encrypt to — public keys are
   * derived from them. Emitted as wire type 2 for backward compatibility. */
  keySeeds?: Uint8Array[];
  /** KEM recipients by algorithm — {seed, kemId} from ./kems.ts. Emitted as
   * wire type 3. */
  keyCandidates?: Array<{ seed: Uint8Array; kemId: number }>;
  /** PBKDF2 iterations; default 600_000. */
  iterations?: number;
}

export async function encryptPqc({ files, options, report, signal }: ToolContext): Promise<OutputFile[]> {
  const opts = options as unknown as EncryptPqcOptions;
  const password = typeof opts.password === 'string' && opts.password.length > 0 ? opts.password : undefined;
  const keySeeds = opts.keySeeds ?? [];
  const keyCandidates = opts.keyCandidates ?? [];
  if (!password && keySeeds.length === 0 && keyCandidates.length === 0) {
    throw new Error('Add a password or at least one quantum key to encrypt with');
  }
  if (password && password.length < 8) {
    throw new Error('Use a password of at least 8 characters');
  }
  const keyCount = keySeeds.length + keyCandidates.length;
  if (keyCount > MAX_RECIPIENTS || (password ? keyCount + 1 : keyCount) > MAX_RECIPIENTS) {
    throw new Error(`At most ${MAX_RECIPIENTS} unlock methods per file`);
  }

  const bytes = await fileToUint8Array(files[0]);
  if (isEnvelope(bytes)) {
    throw new Error('This file is already quantum-encrypted. Decrypt it first to change the password or keys.');
  }

  signal.throwIfAborted();
  report({ percent: 15, label: 'Preparing quantum recipients' });
  const recipients: EnvelopeRecipient[] = [];
  if (password) recipients.push({ type: 'password', password, iterations: opts.iterations });
  for (const seed of keySeeds) {
    recipients.push({ type: 'xwing', publicKey: xwingPublicKeyFromSeed(seed) });
  }
  for (const { seed, kemId } of keyCandidates) {
    const def = kemById(kemId); // throws on unknown/reserved algorithms
    recipients.push({ type: 'kem', kemId, publicKey: def.kem.keygen(seed).publicKey });
  }

  signal.throwIfAborted();
  report({ percent: 45, label: password ? 'Deriving your password key' : 'Wrapping file key' });
  const out = await buildEnvelope({ plaintext: bytes, meta: { name: files[0].name }, recipients });

  signal.throwIfAborted();
  report({ percent: 100 });
  const base = files[0].name.replace(/\.(pdf|pqc)$/i, '');
  return [
    {
      name: `${base}.pqc`,
      blob: new Blob([out as unknown as BlobPart], { type: 'application/octet-stream' }),
    },
  ];
}
