// Engine-side file helpers (pure — used by engines and safe in Node).
// Carved out of the app's src/lib/files.ts, which keeps the UI-side
// validation helpers that depend on site config.

export function fileExtension(name: string): string {
  const i = name.lastIndexOf('.');
  return i === -1 ? '' : name.slice(i).toLowerCase();
}

export async function fileToUint8Array(file: File): Promise<Uint8Array> {
  return new Uint8Array(await file.arrayBuffer());
}
