import type { ToolConfig } from './tools';
import { fileExtension } from '@winlinaung/pdf-toolkit/core';

// Engine-side helpers live in the npm package; re-exported so site code can
// keep importing them from this module.
export { fileExtension, fileToUint8Array } from '@winlinaung/pdf-toolkit/core';

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export interface FileValidation {
  accepted: File[];
  errors: string[];
}

/** Validate files against a tool config (type, size). Count limits are handled by the caller. */
export function validateFiles(files: File[], config: Pick<ToolConfig, 'extensions' | 'maxFileMb'>): FileValidation {
  const accepted: File[] = [];
  const errors: string[] = [];
  for (const f of files) {
    const ext = fileExtension(f.name);
    if (!config.extensions.includes(ext)) {
      errors.push(`"${f.name}" is not a supported file type (${config.extensions.join(', ')})`);
      continue;
    }
    if (f.size > config.maxFileMb * 1024 * 1024) {
      errors.push(`"${f.name}" is larger than the ${config.maxFileMb} MB limit`);
      continue;
    }
    accepted.push(f);
  }
  return { accepted, errors };
}
