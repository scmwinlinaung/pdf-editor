// Hands files chosen on the homepage to a tool page during client-side
// navigation. In-memory only — files are never persisted anywhere.

let pending: File[] | null = null;

export function setPendingFiles(files: File[]) {
  pending = files;
}

export function takePendingFiles(): File[] | null {
  const p = pending;
  pending = null;
  return p;
}
