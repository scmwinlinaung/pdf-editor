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

/** Print a PDF blob locally via a hidden same-origin iframe so the browser's
 * native print dialog opens directly without uploading the document. Falls
 * back to opening the blob in a new tab if iframe printing is blocked. */
export async function printBlob(blob: Blob): Promise<void> {
  const url = URL.createObjectURL(blob);
  const existing = document.getElementById('pdfeditor-print-frame');
  if (existing) existing.remove();

  const iframe = document.createElement('iframe');
  iframe.id = 'pdfeditor-print-frame';
  iframe.title = 'Print PDF';
  iframe.setAttribute('data-pdfeditor-print', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '1px';
  iframe.style.height = '1px';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';
  iframe.style.border = '0';

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    iframe.remove();
    URL.revokeObjectURL(url);
  };
  const timer = setTimeout(cleanup, 60_000);

  try {
    await new Promise<void>((resolve) => {
      iframe.onload = () => {
        const win = iframe.contentWindow;
        if (!win) {
          window.open(url, '_blank', 'noopener');
          resolve();
          return;
        }
        const onAfterPrint = () => {
          clearTimeout(timer);
          setTimeout(cleanup, 500);
        };
        win.addEventListener('afterprint', onAfterPrint, { once: true });
        try {
          win.focus();
          win.print();
        } catch {
          window.open(url, '_blank', 'noopener');
          clearTimeout(timer);
          setTimeout(cleanup, 10_000);
        }
        resolve();
      };
      iframe.onerror = () => {
        window.open(url, '_blank', 'noopener');
        clearTimeout(timer);
        setTimeout(cleanup, 10_000);
        resolve();
      };
      iframe.src = url;
      document.body.appendChild(iframe);
    });
  } catch {
    clearTimeout(timer);
    cleanup();
    window.open(url, '_blank', 'noopener');
  }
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
