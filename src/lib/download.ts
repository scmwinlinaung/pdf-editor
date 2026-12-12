import type { OutputFile } from './tools/types';

/** Trigger a browser download for a blob. */
export function saveBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Give the browser a moment to start the download before revoking.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Bundle multiple outputs into a single .zip download (stored, no recompression). */
export async function zipAndSave(
  outputs: OutputFile[],
  zipName: string,
  onProgress?: (percent: number) => void,
): Promise<void> {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const usedNames = new Set<string>();
  for (const out of outputs) {
    // guard against duplicate names inside the zip
    let name = out.name;
    let i = 2;
    while (usedNames.has(name)) {
      const dot = out.name.lastIndexOf('.');
      name = dot === -1 ? `${out.name} (${i})` : `${out.name.slice(0, dot)} (${i})${out.name.slice(dot)}`;
      i++;
    }
    usedNames.add(name);
    zip.file(name, out.blob);
  }
  const blob = await zip.generateAsync(
    { type: 'blob', compression: 'STORE' },
    (meta) => onProgress?.(meta.percent),
  );
  saveBlob(blob, zipName);
}
