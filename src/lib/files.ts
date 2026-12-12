import type { ToolConfig } from './tools';

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function fileExtension(name: string): string {
  const i = name.lastIndexOf('.');
  return i === -1 ? '' : name.slice(i).toLowerCase();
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

export async function fileToUint8Array(file: File): Promise<Uint8Array> {
  return new Uint8Array(await file.arrayBuffer());
}
