// Post-quantum encrypt engine — whole-file AES-256-GCM inside a PQC1
// envelope (see ./envelope.ts for the format). The .pqc output is NOT a PDF;
// pdfeditor.asia's Post-Quantum Encrypt page (or this toolkit) opens it.
import { fileToUint8Array } from '../core/files';
import type { OutputFile, ToolContext } from '../types';
import { buildEnvelope, isEnvelope, MAX_RECIPIENTS } from './envelope';
import { xwingPublicKeyFromSeed } from './keys';
import type { EnvelopeRecipient } from './envelope';

export interface EncryptPqcOptions {
  /** Unlock password (min 8 chars). Optional if keys are given. */
  password?: string;
  /** X-Wing SECRET keys (32-byte seeds) to encrypt to — public keys are
   * derived from them. */
  keySeeds?: Uint8Array[];
  /** PBKDF2 iterations; default 600_000. */
  iterations?: number;
}

export async function encryptPqc({ files, options, report, signal }: ToolContext): Promise<OutputFile[]> {
  const opts = options as unknown as EncryptPqcOptions;
  const password = typeof opts.password === 'string' && opts.password.length > 0 ? opts.password : undefined;
  const keySeeds = opts.keySeeds ?? [];
  if (!password && keySeeds.length === 0) {
    throw new Error('Add a password or at least one quantum key to encrypt with');
  }
  if (password && password.length < 8) {
    throw new Error('Use a password of at least 8 characters');
  }
  if (keySeeds.length > MAX_RECIPIENTS || (password ? keySeeds.length + 1 : keySeeds.length) > MAX_RECIPIENTS) {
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
