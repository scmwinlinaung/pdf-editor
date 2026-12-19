import { getPdfLib, loadPdf } from '../core/pdfLib';
import { fileToUint8Array } from '../core/files';
import type { OutputFile, ToolContext } from '../types';

/** One entry in the organized page order. */
export interface OrganizedPage {
  /** index in the original document */
  srcIndex: number;
  /** additional rotation applied on top of the original */
  rotate: 0 | 90 | 180 | 270;
}

export interface OrganizeOptions {
  pages: OrganizedPage[];
}

export async function organizePdf({ files, options, report, signal }: ToolContext): Promise<OutputFile[]> {
  const { degrees } = await getPdfLib();
  const opts = options as unknown as OrganizeOptions;
  if (!opts.pages?.length) throw new Error('Keep at least one page');

  const src = await loadPdf(await fileToUint8Array(files[0]));
  const out = await src.copy(); // clone preserves everything, we then reshape pages

  // Remove all pages from the clone, then re-add in the chosen order.
  const pageCount = out.getPageCount();
  for (let i = pageCount - 1; i >= 0; i--) out.removePage(i);

  report({ percent: 30, label: 'Rebuilding page order' });
  const copied = await out.copyPages(src, opts.pages.map((p) => p.srcIndex));
  for (const [i, page] of copied.entries()) {
    signal.throwIfAborted();
    const original = page.getRotation().angle;
    const delta = opts.pages[i].rotate;
    const total = ((original + delta) % 360 + 360) % 360;
    page.setRotation(degrees(total));
    out.addPage(page);
  }

  signal.throwIfAborted();
  report({ percent: 90, label: 'Saving' });
  const bytes = await out.save();
  report({ percent: 100 });
  const base = files[0].name.replace(/\.pdf$/i, '');
  return [{ name: `${base}-organized.pdf`, blob: new Blob([bytes], { type: 'application/pdf' }) }];
}
