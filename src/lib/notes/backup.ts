// Notebook backup bundles — a single .zip (jszip) holding the notebook
// record, its pages, and all binary assets. This IS the iCloud/manual
// backup path (save via download picker → Files/iCloud Drive) and the
// Google Drive sync transport (P6). Parse/restore round-trips in Node.

import {
  migrateNotebook,
  migratePage,
  newId,
  type AssetRecord,
  type NoteFolder,
  type NoteNotebook,
  type NotePage,
} from '@winlinaung/ink-engine/core';
import { getAsset, putAsset, putNotebook, putPages } from '@winlinaung/ink-engine/web';

export const BUNDLE_KIND = 'pdfeditor-notes-backup';
export const BUNDLE_VERSION = 1;

export interface BundleManifest {
  kind: string;
  v: number;
  exportedAt: number;
  notebook: NoteNotebook;
  pages: NotePage[];
  /** asset id → { mime, file: 'assets/<id>' } */
  assets: Array<{ id: string; mime: string; file: string }>;
  /** folder NAME the note lived in (optional; v1 bundles from before folder
   * support lack it). Name-keyed because local folder ids don't survive the
   * cross-device restore below — it mints fresh ids. */
  folderName?: string;
}

/** Collect every asset referenced by the notebook (underlays + images + audio + thumb). */
export async function collectNotebookAssets(nb: NoteNotebook, pages: NotePage[]): Promise<AssetRecord[]> {
  const ids = new Set<string>();
  for (const p of pages) {
    if (p.underlay) ids.add(p.underlay.assetId);
    for (const i of p.images) ids.add(i.assetId);
  }
  for (const id of nb.audioIds) ids.add(id);
  if (nb.thumbAssetId) ids.add(nb.thumbAssetId);
  const out: AssetRecord[] = [];
  for (const id of ids) {
    const rec = await getAsset(id);
    if (rec) out.push(rec);
  }
  return out;
}

/** Build the portable .zip for one notebook. `folderName` rides the manifest
 * so a cross-device restore can re-resolve the folder by NAME. */
export async function buildBackupZip(nb: NoteNotebook, pages: NotePage[], assets: AssetRecord[], folderName?: string): Promise<Blob> {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const manifest: BundleManifest = {
    kind: BUNDLE_KIND,
    v: BUNDLE_VERSION,
    exportedAt: Date.now(),
    notebook: nb,
    pages,
    assets: assets.map((a) => ({ id: a.id, mime: a.mime, file: `assets/${a.id}` })),
    ...(folderName ? { folderName } : {}),
  };
  zip.file('bundle.json', JSON.stringify(manifest));
  for (const a of assets) {
    zip.file(`assets/${a.id}`, await a.blob.arrayBuffer());
  }
  return zip.generateAsync({ type: 'blob', compression: 'STORE' });
}

export interface ParsedBackup {
  notebook: NoteNotebook;
  pages: NotePage[];
  assets: Array<{ id: string; mime: string; bytes: Uint8Array }>;
  folderName?: string;
}

/** Parse + validate a backup bundle. Throws on foreign/invalid zips. */
export async function parseBackupZip(file: Blob): Promise<ParsedBackup> {
  const { default: JSZip } = await import('jszip');
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const manifestFile = zip.file('bundle.json');
  if (!manifestFile) throw new Error('Not a notes backup file.');
  let manifest: BundleManifest;
  try {
    manifest = JSON.parse(await manifestFile.async('string')) as BundleManifest;
  } catch {
    throw new Error('Backup file is corrupted.');
  }
  if (manifest.kind !== BUNDLE_KIND || manifest.v !== BUNDLE_VERSION || !manifest.notebook) {
    throw new Error('Not a notes backup file.');
  }
  const notebook = migrateNotebook(manifest.notebook);
  if (!notebook) throw new Error('Backup file is corrupted.');
  const pages = (manifest.pages ?? [])
    .map((p) => migratePage(p))
    .filter((p): p is NotePage => p !== null);
  const assets: ParsedBackup['assets'] = [];
  for (const entry of manifest.assets ?? []) {
    const f = zip.file(entry.file);
    if (!f) continue;
    assets.push({ id: entry.id, mime: entry.mime || 'application/octet-stream', bytes: await f.async('uint8array') });
  }
  return { notebook, pages, assets, ...(manifest.folderName ? { folderName: manifest.folderName } : {}) };
}

/**
 * Import a parsed bundle as a NEW notebook: fresh ids for the notebook,
 * pages and assets, with underlay/audio references rewritten. Existing
 * notes are never overwritten. Returns the new notebook id.
 *
 * The source bundle's `notebook.folderId` is ALWAYS dropped — it named a
 * folder on another device. When `resolveFolder` is given it re-resolves
 * the folder by NAME (bundles carry folderName) and returns the local id
 * to attach; otherwise the note lands in the library root.
 */
export async function restoreBackup(parsed: ParsedBackup, resolveFolder?: (folderName?: string) => Promise<NoteFolder | null>): Promise<string> {
  const newNbId = newId();
  const assetIdMap = new Map<string, string>();
  for (const a of parsed.assets) {
    const newId_ = `a-${newId()}`;
    assetIdMap.set(a.id, newId_);
    await putAsset({
      id: newId_,
      notebookId: newNbId,
      kind:
        a.mime === 'application/pdf'
          ? 'pdf'
          : a.mime.startsWith('audio/')
            ? 'audio'
            : a.mime.startsWith('image/')
              ? 'image'
              : 'thumb',
      mime: a.mime,
      blob: new Blob([a.bytes.buffer as ArrayBuffer], { type: a.mime }),
      createdAt: Date.now(),
    });
  }
  // folderId from the source device is dangling here — strip it, then
  // re-resolve by NAME when the host can (see pickRestoreFolder).
  const { folderId: _dropped, ...notebook } = parsed.notebook;
  void _dropped;
  const folder = resolveFolder ? await resolveFolder(parsed.folderName) : null;
  const nb: NoteNotebook = {
    ...notebook,
    id: newNbId,
    v: 1,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    audioIds: parsed.notebook.audioIds.map((id) => assetIdMap.get(id) ?? id).filter((id) => assetIdMap.has(id)),
    thumbAssetId: parsed.notebook.thumbAssetId ? assetIdMap.get(parsed.notebook.thumbAssetId) : undefined,
    ...(folder ? { folderId: folder.id } : {}),
  };
  const pages = parsed.pages.map((p) => ({
    ...p,
    id: newId(),
    notebookId: newNbId,
    underlay: p.underlay ? { ...p.underlay, assetId: assetIdMap.get(p.underlay.assetId) ?? p.underlay.assetId } : undefined,
    images: p.images.map((i) => ({ ...i, assetId: assetIdMap.get(i.assetId) ?? i.assetId })),
    rev: 1,
    updatedAt: Date.now(),
  }));
  nb.pageCount = pages.length;
  await putNotebook(nb);
  await putPages(pages);
  return newNbId;
}
