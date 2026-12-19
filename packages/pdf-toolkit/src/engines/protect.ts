import { loadPdf, probePdf } from '../core/pdfLib';
import { fileToUint8Array } from '../core/files';
import type { OutputFile, ToolContext } from '../types';

export interface ProtectOptions {
  password: string;
  /** true = allow high-resolution printing */
  allowPrinting: boolean;
  allowCopying: boolean;
  allowModifying: boolean;
  allowAnnotating: boolean;
}

export async function protectPdf({ files, options, report, signal }: ToolContext): Promise<OutputFile[]> {
  const opts = options as unknown as ProtectOptions;
  if (!opts.password || opts.password.length < 3) {
    throw new Error('Enter a password of at least 3 characters');
  }

  const bytes = await fileToUint8Array(files[0]);
  const probe = await probePdf(bytes);
  if (probe.isEncrypted) {
    throw new Error('This PDF is already password-protected. Unlock it first if you want to change the password.');
  }

  report({ percent: 30, label: 'Reading document' });
  const doc = await loadPdf(bytes);

  signal.throwIfAborted();
  report({ percent: 60, label: 'Encrypting with AES-256' });
  doc.encrypt({
    userPassword: opts.password,
    ownerPassword: opts.password,
    permissions: {
      printing: opts.allowPrinting ? 'highResolution' : undefined,
      copying: opts.allowCopying,
      modifying: opts.allowModifying,
      annotating: opts.allowAnnotating,
    },
  });

  const out = await doc.save();
  report({ percent: 100 });
  const base = files[0].name.replace(/\.pdf$/i, '');
  return [{ name: `${base}-protected.pdf`, blob: new Blob([out], { type: 'application/pdf' }) }];
}
