// Note content fingerprint — "is this the same note?" independent of ids.
// Matching Drive backups by notebookId can't see a RESTORED copy: restore
// keeps the content but mints fresh notebook/page ids, resets revs and
// timestamps, and remaps asset ids — so a copy synced from a second device
// would otherwise land as a second, byte-identical Drive file. The
// fingerprint is a sha-256 over a canonical JSON of the note with exactly
// those volatile fields stripped/normalized: ids dropped, underlay/audioId
// references replaced by the ASSET's own content hash, derived state (rev,
// updatedAt, OCR) excluded. Same ink + text + assets ⇒ same fingerprint.

import type { AssetRecord, NoteNotebook, NotePage } from '@winlinaung/ink-engine/core';

/** keys that never participate in identity — ids are restored-fresh, rev /
 * updatedAt are bookkeeping, ocr is derived from the ink itself */
const STRIP = new Set(['id', 'notebookId', 'rev', 'updatedAt', 'createdAt', 'ocr']);

/** reference keys whose string value is an ASSET id — replaced by that
 * asset's content hash so remapped ids still compare equal */
const ASSET_REFS = new Set(['assetId', 'audioId', 'thumbAssetId', 'audioIds']);

/** stable stringify — object keys sorted, arrays in order, so the same
 * semantic content always serializes identically */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value && typeof value === 'object') {
    const keys = Object.keys(value as object).sort();
    const parts = keys.map((k) => `${JSON.stringify(k)}:${canonicalJson((value as Record<string, unknown>)[k])}`);
    return `{${parts.join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

function hex(digest: ArrayBuffer): string {
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** the canonical identity document for a notebook + its pages, with asset
 * references resolved to content hashes (`hashes`: assetId → hex) */
export function canonicalNoteJson(
  nb: Pick<NoteNotebook, 'name' | 'paper' | 'ruled'>,
  pages: NotePage[],
  hashes: Record<string, string>,
): unknown {
  const resolve = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(resolve);
    if (v && typeof v === 'object') {
      const out: Record<string, unknown> = {};
      for (const k of Object.keys(v as object).sort()) {
        const val = (v as Record<string, unknown>)[k];
        if (STRIP.has(k)) continue;
        if (ASSET_REFS.has(k)) {
          // an asset reference (string id) or a list of them — swap for
          // content hashes; assets that vanished resolve to null
          if (Array.isArray(val)) out[k] = val.map((id) => hashes[String(id)] ?? null);
          else out[k] = hashes[String(val)] ?? null;
          continue;
        }
        out[k] = resolve(val);
      }
      return out;
    }
    return v;
  };
  return resolve({ name: nb.name, paper: nb.paper, ruled: nb.ruled, pages });
}

/** sha-256 fingerprint of a note's semantic content (first 40 hex chars —
 * 80 bits is far beyond collision-relevant here and keeps Drive
 * appProperties well under their 124-byte value cap) */
export async function contentFingerprint(
  nb: Pick<NoteNotebook, 'name' | 'paper' | 'ruled'>,
  pages: NotePage[],
  assets: AssetRecord[],
): Promise<string> {
  const hashes: Record<string, string> = {};
  for (const a of assets) {
    hashes[a.id] = hex(await crypto.subtle.digest('SHA-256', await a.blob.arrayBuffer()));
  }
  const doc = canonicalJson(canonicalNoteJson(nb, pages, hashes));
  return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(doc))).slice(0, 40);
}
