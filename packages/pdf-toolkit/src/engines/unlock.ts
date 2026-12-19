import { loadPdf, probePdf } from '../core/pdfLib';
import { fileToUint8Array } from '../core/files';
import type { OutputFile, ToolContext } from '../types';

export interface UnlockOptions {
  password: string;
}

export async function unlockPdf({ files, options, report, signal }: ToolContext): Promise<OutputFile[]> {
  const opts = options as unknown as UnlockOptions;
  const bytes = await fileToUint8Array(files[0]);

  report({ percent: 15, label: 'Inspecting document' });
  const probe = await probePdf(bytes);
  if (!probe.isEncrypted) {
    throw new Error('This PDF is not password-protected — it is already unlocked.');
  }
  if (!opts.password) {
    throw new Error('Enter the document password to unlock it.');
  }

  report({ percent: 40, label: 'Decrypting' });
  signal.throwIfAborted();
  // wrong password throws PdfPasswordError — the workflow stays in the ready
  // phase so the user can simply retype it without re-adding the file
  const doc = await loadPdf(bytes, opts.password);

  report({ percent: 80, label: 'Saving unlocked copy' });
  const out = await doc.save();
  report({ percent: 100 });
  const base = files[0].name.replace(/\.pdf$/i, '');
  return [{ name: `${base}-unlocked.pdf`, blob: new Blob([out], { type: 'application/pdf' }) }];
}
