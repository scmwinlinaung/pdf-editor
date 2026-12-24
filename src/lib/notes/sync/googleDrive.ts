// Google Drive backup provider — 100% client-side. OAuth authorization-code
// flow with PKCE (least-privilege drive.file scope: only files this app
// created are visible), refresh token in localStorage, access token in
// memory, visible `pdfeditor-notes/` folder in the user's Drive. Files stay
// accessible to the app on any device signed into the same Google account —
// that's what makes cross-device restore work without a server.
//
// Why a refresh token is stored: Google's token popup needs a user gesture,
// so a returning visit could never mint a token by itself — the user had to
// click Connect every visit. A refresh token turns reconnecting into a
// plain fetch (no popup, no gesture): page load, background sweeps, and
// mid-session expiry all self-heal silently. It only grants drive.file, and
// Disconnect removes it and revokes it server-side.

import { saveBlob } from '@/lib/download';
import type { ParsedBackup } from '../backup';

const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const FOLDER_NAME = 'pdfeditor-notes';
const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const REVOKE_URL = 'https://oauth2.googleapis.com/revoke';

// static member access only — computed lookups silently defeat Next env
// inlining (see AdSlot.tsx for the documented incident)
const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
// Google's token endpoint requires a client_secret on "Web application"
// clients even with PKCE (only native client types may omit it, and those
// can't use an https redirect). The site is 100% client-side, so the secret
// ships in the bundle by design: it authenticates the APP — user data is
// guarded by consent + the drive.file scope + the redirect-URI allowlist.
const CLIENT_SECRET = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_SECRET;

export function hasDriveClientId(): boolean {
  return typeof CLIENT_ID === 'string' && CLIENT_ID.length > 0;
}

function hasDriveClientSecret(): boolean {
  return typeof CLIENT_SECRET === 'string' && CLIENT_SECRET.length > 0;
}

/** attach the app secret to a token-endpoint request */
function withSecret(params: URLSearchParams): URLSearchParams {
  if (hasDriveClientSecret()) params.set('client_secret', CLIENT_SECRET as string);
  return params;
}

// --- OAuth tokens -----------------------------------------------------------

interface TokenResponse {
  access_token?: string;
  refresh_token?: string;
  error?: string;
  error_description?: string;
}

let accessToken: string | null = null;

// The one stored secret: a drive.file-scoped refresh token. Its presence
// doubles as the "connected before" preference — the next visit silently
// swaps it for a fresh access token. Explicit Disconnect removes + revokes.
const REFRESH_KEY = 'pdfeditor-drive-refresh';

function storedRefresh(): string | null {
  try {
    return localStorage.getItem(REFRESH_KEY);
  } catch {
    return null;
  }
}

function storeRefresh(token: string | null): void {
  try {
    if (token) localStorage.setItem(REFRESH_KEY, token);
    else localStorage.removeItem(REFRESH_KEY);
  } catch {
    // storage unavailable — connection still works for this visit
  }
}

/** did the user connect on a previous visit (and not disconnect)? */
export function driveWasEnabled(): boolean {
  return storedRefresh() !== null;
}

function base64url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function tokenRequest(body: URLSearchParams): Promise<{ accessToken: string; refreshToken?: string }> {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  const data = (await res.json().catch(() => ({}))) as TokenResponse;
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description ?? data.error ?? `Google token request failed (${res.status}).`);
  }
  return { accessToken: data.access_token, refreshToken: data.refresh_token };
}

// single-flight — parallel 401s inside one sweep share a single refresh call
let refreshing: Promise<boolean> | null = null;

/** Exchange the stored refresh token for a fresh access token — a plain
 * fetch: no popup, no user gesture. This is what makes revisits and
 * mid-session expiry reconnect with zero interaction. An invalid_grant
 * (user revoked the app in Google settings, or six months unused) clears
 * the stored token so the next visit behaves like a fresh connect. */
function refreshAccessToken(): Promise<boolean> {
  refreshing ??= (async () => {
    const refresh = storedRefresh();
    if (!hasDriveClientId() || !hasDriveClientSecret() || !refresh) return false;
    try {
      const tokens = await tokenRequest(
        withSecret(new URLSearchParams({ client_id: CLIENT_ID as string, refresh_token: refresh, grant_type: 'refresh_token' })),
      );
      accessToken = tokens.accessToken;
      return true;
    } catch (err) {
      if (err instanceof Error && /invalid_grant/.test(err.message)) storeRefresh(null);
      return false;
    }
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

/** Is the app running as an installed Home-Screen web app? iOS standalone
 * windows cannot `window.open` at all (no popup windows exist there), so
 * Drive connect must use a full-page redirect instead of the popup flow. */
export function isStandaloneDisplay(): boolean {
  try {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true
    );
  } catch {
    return false;
  }
}

/** Connect — MUST run inside a user-gesture handler (popup). Google
 * redirects the popup back to /notes/?code=…, where the same app mounts,
 * hands the code back via postMessage, and closes itself; this tab then
 * exchanges the code (with the PKCE verifier) for an access + refresh
 * token pair. The redirect URI must be registered in the Google Cloud
 * OAuth client as `<origin>/notes/`.
 *
 * In an installed standalone app (iOS Home-Screen), popups don't exist —
 * there we persist the PKCE verifier + state in sessionStorage and navigate
 * the whole window; the return lands in driveCompleteRedirectAuth(). */
export async function driveConnect(): Promise<void> {
  if (!hasDriveClientId()) throw new Error('Google Drive backup is not configured.');
  if (!hasDriveClientSecret()) throw new Error('Drive setup incomplete — the Google OAuth client secret is missing.');
  if (typeof window === 'undefined' || typeof btoa === 'undefined') throw new Error('Google Drive backup needs a browser.');
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  const state = base64url(crypto.getRandomValues(new Uint8Array(16)));
  const redirectUri = `${window.location.origin}/notes/`;
  const auth = new URL(AUTH_URL);
  auth.search = new URLSearchParams({
    client_id: CLIENT_ID as string,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: SCOPE,
    access_type: 'offline', // refresh token, please
    prompt: 'consent', // …guaranteed, on every connect
    code_challenge: challenge,
    code_challenge_method: 'S256',
    state,
  }).toString();

  if (isStandaloneDisplay()) {
    try {
      sessionStorage.setItem('pdfeditor-drive-oauth', JSON.stringify({ verifier, state }));
    } catch {
      throw new Error('Session storage unavailable — cannot start Drive sign-in.');
    }
    window.location.assign(auth.toString());
    return; // navigation takes over — nothing after this runs
  }

  const popup = window.open(auth.toString(), 'pdfeditor-drive-auth', 'width=480,height=640');
  if (!popup) throw new Error('Popup blocked — allow popups for this site, then connect again.');
  const code = await new Promise<string>((resolve, reject) => {
    const cleanup = () => {
      window.removeEventListener('message', onMessage);
      clearInterval(poll);
    };
    function onMessage(e: MessageEvent) {
      const d = e.data as { source?: string; code?: string; state?: string; error?: string } | null;
      if (e.origin !== window.location.origin || d?.source !== 'pdfeditor-drive-auth') return;
      cleanup();
      if (d.error) {
        reject(new Error(d.error === 'access_denied' ? 'Google sign-in was cancelled.' : `Google sign-in failed: ${d.error}`));
      } else if (d.state !== state) {
        reject(new Error('Sign-in state mismatch — please try again.'));
      } else {
        resolve(d.code as string);
      }
    }
    const poll = setInterval(() => {
      if (popup.closed) {
        cleanup();
        reject(new Error('Sign-in window closed before finishing.'));
      }
    }, 500);
    window.addEventListener('message', onMessage);
  });
  const tokens = await tokenRequest(
    withSecret(
      new URLSearchParams({
        client_id: CLIENT_ID as string,
        code,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
        code_verifier: verifier,
      }),
    ),
  );
  accessToken = tokens.accessToken;
  if (tokens.refreshToken) storeRefresh(tokens.refreshToken);
}

/** Complete the standalone redirect flow: Google navigated the whole
 * (installed-app) window back to /notes/?code=… and we persisted the PKCE
 * verifier + state in sessionStorage before leaving. Exchanges the code,
 * stores the tokens, and reports success. False when this load isn't a
 * redirect completion (no code, or no stored verifier — e.g. a stale URL
 * opened in a fresh tab). Throws on an invalid state or token failure. */
export async function driveCompleteRedirectAuth(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  const code = params.get('code');
  const error = params.get('error');
  if (!code && !error) return false;
  let saved: { verifier?: string; state?: string } | null = null;
  try {
    saved = JSON.parse(sessionStorage.getItem('pdfeditor-drive-oauth') ?? 'null') as { verifier?: string; state?: string } | null;
  } catch {
    saved = null;
  }
  if (!saved?.verifier) return false; // popup flow owns code-handing when no verifier was stored
  try {
    sessionStorage.removeItem('pdfeditor-drive-oauth');
  } catch {
    // best effort
  }
  window.history.replaceState(null, '', window.location.pathname);
  if (error) throw new Error(error === 'access_denied' ? 'Google sign-in was cancelled.' : `Google sign-in failed: ${error}`);
  if (!code || saved.state !== params.get('state')) throw new Error('Sign-in state mismatch — please try again.');
  const tokens = await tokenRequest(
    withSecret(
      new URLSearchParams({
        client_id: CLIENT_ID as string,
        code,
        grant_type: 'authorization_code',
        redirect_uri: `${window.location.origin}/notes/`,
        code_verifier: saved.verifier,
      }),
    ),
  );
  accessToken = tokens.accessToken;
  if (tokens.refreshToken) storeRefresh(tokens.refreshToken);
  return true;
}

export async function driveTrySilentConnect(): Promise<boolean> {
  if (!driveWasEnabled()) return false;
  return refreshAccessToken();
}

export function driveIsConnected(): boolean {
  return accessToken !== null;
}

export function driveDisconnect(): void {
  const refresh = storedRefresh();
  accessToken = null;
  storeRefresh(null); // explicit off — no silent reconnect next visit
  if (refresh) {
    // revoke server-side, best-effort — being offline must not block the UI
    void fetch(REVOKE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token: refresh }),
    }).catch(() => {});
  }
}

async function api(url: string, init?: RequestInit, retried = false): Promise<Response> {
  if (!accessToken) throw new Error('Not connected to Google Drive.');
  const res = await fetch(url, {
    ...init,
    headers: { ...(init?.headers ?? {}), Authorization: `Bearer ${accessToken}` },
  });
  if (res.status === 401) {
    // access tokens live ~1 h — a sweep hitting the expiry self-heals with
    // the stored refresh token (plain fetch, no gesture) and retries once
    accessToken = null;
    if (!retried && (await refreshAccessToken())) return api(url, init, true);
    try {
      window.dispatchEvent(new CustomEvent('notes-drive-expired'));
    } catch {
      // no window — nothing to announce to
    }
    throw new Error('Drive session expired — connect again.');
  }
  if (!res.ok) throw new Error(`Drive request failed (${res.status}): ${await describeDriveError(res)}`);
  return res;
}

/** Drive error bodies carry a machine reason + human message — surface those
 * (quota / rate limit / permissions) instead of a bare status code. */
async function describeDriveError(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { error?: { message?: string; errors?: Array<{ reason?: string }> } };
    const reason = body.error?.errors?.[0]?.reason ?? '';
    const message = body.error?.message ?? '';
    const friendly: Record<string, string> = {
      storageQuotaExceeded: 'your Google Drive is out of storage — free up space (this account shares 15 GB with Gmail/Photos) and sync again',
      rateLimitExceeded: 'Drive is busy right now — try again in a minute',
      userRateLimitExceeded: 'Drive is busy right now — try again in a minute',
      sharedLinkDrivesQuotaExceeded: 'your Google Drive is out of storage — free up space and sync again',
      insufficientPermissions: 'Drive denied the request — disconnect, reconnect, and try again',
      appNotAuthorizedToFile: 'that backup belongs to a different app or account — disconnect, reconnect, and try again',
      teamDrivesFolderLimitExceeded: 'the Drive folder hit its item limit',
      invalid: 'Drive rejected the request as malformed',
    };
    return friendly[reason] ?? message ?? reason ?? 'unknown error';
  } catch {
    return 'unknown error';
  }
}

// --- Drive REST -------------------------------------------------------------

export interface DriveBackupInfo {
  fileId: string;
  name: string;
  updatedAt: number;
  notebookId: string;
  /** sha-256 of the note's semantic content (see notes/fingerprint.ts) —
   * present on files pushed since it shipped; lets a RESTORED copy (fresh
   * ids, same ink) be recognized as a duplicate of the original */
  fingerprint?: string;
  /** Drive folder the backup lives in (root = pdfeditor-notes/, otherwise a
   * mirrored library-folder subfolder); absent when Drive didn't say */
  parentFolderId?: string;
}

/** Find-or-create the backup root folder — exported for the folder-reconcile
 * pass (subfolders hang off it). */
export async function ensureBackupRoot(): Promise<string> {
  const q = encodeURIComponent(`name = '${FOLDER_NAME}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`);
  const res = await api(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&pageSize=5`);
  const data = (await res.json()) as { files: Array<{ id: string }> };
  if (data.files.length > 0) return data.files[0].id;
  const created = await api('https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder' }),
  });
  const folder = (await created.json()) as { id: string };
  return folder.id;
}

/** Find-or-create the subfolder mirroring a library folder (name-keyed under
 * the backup root — local folder ids don't survive cross-device restore).
 * `cachedDriveFileId` skips the query when we already know it. Returns the
 * Drive folder id (caller persists it on the local folder record). */
export async function ensureSubFolder(rootId: string, folderName: string, cachedDriveFileId?: string): Promise<string> {
  if (cachedDriveFileId) {
    // still there? (a folder deleted from the Drive web UI must re-create)
    try {
      const res = await api(`https://www.googleapis.com/drive/v3/files/${cachedDriveFileId}?fields=id,trashed`);
      const data = (await res.json()) as { id: string; trashed?: boolean };
      if (!data.trashed) return data.id;
    } catch {
      // gone — fall through to find-or-create
    }
  }
  const safe = folderName.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  // same query shape as ensureFolder (the only q-syntax Drive has never
  // rejected on us) — parent filtering happens client-side on `parents`
  const q = encodeURIComponent(`name = '${safe}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`);
  const res = await api(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,parents)&pageSize=10`);
  const data = (await res.json()) as { files: Array<{ id: string; parents?: string[] }> };
  const underRoot = data.files.find((f) => f.parents?.includes(rootId));
  if (underRoot) return underRoot.id;
  const created = await api('https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: folderName, mimeType: 'application/vnd.google-apps.folder', parents: [rootId] }),
  });
  const folder = (await created.json()) as { id: string };
  return folder.id;
}

export interface DriveSubFolderInfo {
  id: string;
  name: string;
}

/** Library-folder subfolders directly under the backup root (mirrors of
 * local folders — input for the reverse reconcile, pickFolderImports).
 * Uses ONLY the battle-tested `'<id>' in parents and trashed = false`
 * query (fancier filters 400'd on production Drive); folders are filtered
 * client-side by mimeType, like driveListBackups does. */
export async function listDriveSubFolders(rootId?: string): Promise<DriveSubFolderInfo[]> {
  const parentId = rootId ?? (await ensureBackupRoot());
  const q = encodeURIComponent(`'${parentId}' in parents and trashed = false`);
  const res = await api(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,mimeType)&pageSize=100`);
  const data = (await res.json()) as { files: Array<{ id: string; name: string; mimeType?: string }> };
  return data.files
    .filter((f) => f.mimeType === 'application/vnd.google-apps.folder')
    .map((f) => ({ id: f.id, name: f.name }));
}

/** Move a backup file between folders (parents are NOT writable on the
 * multipart upload endpoint, but files.update handles addParents/removeParents).
 * Best-effort callers pass cached folder ids. */
export async function moveBackupFile(fileId: string, addParentId: string, removeParentId: string): Promise<void> {
  await api(
    `https://www.googleapis.com/drive/v3/files/${fileId}?addParents=${encodeURIComponent(addParentId)}&removeParents=${encodeURIComponent(removeParentId)}&fields=id`,
    { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{}' },
  );
}

/** Rename a Drive subfolder after a local folder rename. */
export async function renameDriveFolder(fileId: string, newName: string): Promise<void> {
  await api(`https://www.googleapis.com/drive/v3/files/${fileId}?fields=id`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: newName }),
  });
}

/** List app-created notebook backups across the whole tree (backup root +
 * each library subfolder). Uses ONLY the query shapes this app has run
 * against real Drive for months (`'<id>' in parents and trashed = false`) —
 * fancier filters (appProperties has {}) 400'd on production. Only files
 * carrying appProperties.notebookId are backups; the root/subfolders
 * themselves never have it, so they are naturally excluded. */
export async function driveListBackups(): Promise<DriveBackupInfo[]> {
  const rootId = await ensureBackupRoot();
  const toInfo = (f: {
    id: string;
    name: string;
    modifiedTime: string;
    parents?: string[];
    appProperties?: { notebookId?: string; updatedAt?: string; fingerprint?: string };
  }): DriveBackupInfo => ({
    fileId: f.id,
    name: f.name,
    updatedAt: f.appProperties?.updatedAt ? Number(f.appProperties.updatedAt) : Date.parse(f.modifiedTime),
    notebookId: f.appProperties?.notebookId ?? '',
    fingerprint: f.appProperties?.fingerprint,
    parentFolderId: f.parents?.[0],
  });
  // 1. root children
  const q = encodeURIComponent(`'${rootId}' in parents and trashed = false`);
  const res = await api(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime,appProperties,parents,mimeType)&pageSize=100`);
  const data = (await res.json()) as {
    files: Array<{ id: string; name: string; modifiedTime: string; parents?: string[]; mimeType?: string; appProperties?: { notebookId?: string; updatedAt?: string; fingerprint?: string } }>;
  };
  const backups: DriveBackupInfo[] = [];
  const subFolders: string[] = [];
  for (const f of data.files) {
    if (f.mimeType === 'application/vnd.google-apps.folder') {
      subFolders.push(f.id);
      continue;
    }
    if (f.appProperties?.notebookId) backups.push(toInfo(f));
  }
  // 2. each subfolder's children (the mirrored library folders — usually none)
  for (const folderId of subFolders) {
    const subQ = encodeURIComponent(`'${folderId}' in parents and trashed = false`);
    const subRes = await api(`https://www.googleapis.com/drive/v3/files?q=${subQ}&fields=files(id,name,modifiedTime,appProperties,parents)&pageSize=100`);
    const subData = (await subRes.json()) as {
      files: Array<{ id: string; name: string; modifiedTime: string; parents?: string[]; appProperties?: { notebookId?: string; updatedAt?: string; fingerprint?: string } }>;
    };
    for (const f of subData.files) {
      if (f.appProperties?.notebookId) backups.push(toInfo(f));
    }
  }
  return backups;
}

/** Upload a backup bundle for a notebook (multipart). Returns the fileId.
 * Files are named after the NOTE (matching is by appProperties.notebookId,
 * so friendly names never break sync); the content fingerprint rides along
 * for duplicate detection across ids. `parentFolderId` places NEW files in
 * a mirrored library subfolder (updates cannot change parents — use
 * moveBackupFile). */
export async function drivePush(
  bundle: Blob,
  notebookId: string,
  notebookName: string,
  updatedAt: number,
  existingFileId?: string,
  fingerprint?: string,
  parentFolderId?: string,
): Promise<string> {
  // `parents` is only writable at CREATION — including it on an update is a
  // 403 ("The parents field is not directly writable"). Updates keep the
  // file's folder as-is, so skip both the field and the folder lookup.
  const folderId = existingFileId ? null : (parentFolderId ?? (await ensureBackupRoot()));
  const safeName = notebookName.replace(/[\\/:*?"<>|]+/g, '-').trim() || 'note';
  const name = `${safeName}.notes.zip`;
  const boundary = `notes${Date.now()}`;
  const meta = JSON.stringify({
    name,
    ...(existingFileId ? {} : { parents: [folderId] }),
    appProperties: { notebookId, updatedAt: String(updatedAt), ...(fingerprint ? { fingerprint } : {}) },
  });
  const metaBytes = new TextEncoder().encode(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: application/zip\r\n\r\n`,
  );
  const tailBytes = new TextEncoder().encode(`\r\n--${boundary}--`);
  const blobBytes = new Uint8Array(await bundle.arrayBuffer());
  const body = new Uint8Array(metaBytes.length + blobBytes.length + tailBytes.length);
  body.set(metaBytes, 0);
  body.set(blobBytes, metaBytes.length);
  body.set(tailBytes, metaBytes.length + blobBytes.length);

  const url = existingFileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=multipart`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart';
  const res = await api(url, {
    method: existingFileId ? 'PATCH' : 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body,
  });
  const out = (await res.json()) as { id: string };
  return out.id;
}

/** Download a backup bundle. */
export async function drivePull(fileId: string): Promise<Blob> {
  const res = await api(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`);
  return res.blob();
}

async function driveDeleteFile(fileId: string): Promise<void> {
  await api(`https://www.googleapis.com/drive/v3/files/${fileId}`, { method: 'DELETE' });
}

/** Pure (smoke-tested): fileIds to delete so Drive holds at most one backup
 * per notebookId and at most one per content fingerprint. Two duplicate
 * classes: the same id created twice (list→create race, e.g. two tabs), and
 * identical content under different ids (a restored copy mints a fresh
 * notebookId). Newest updatedAt wins; files with neither key (untracked /
 * pre-fingerprint legacy) are never touched. */
export function pickDuplicateExtras(backups: DriveBackupInfo[]): string[] {
  const extras = new Set<string>();
  const keepNewest = (keyOf: (b: DriveBackupInfo) => string): void => {
    const groups = new Map<string, DriveBackupInfo[]>();
    for (const b of backups) {
      const key = keyOf(b);
      if (!key) continue;
      const group = groups.get(key);
      if (group) group.push(b);
      else groups.set(key, [b]);
    }
    for (const group of groups.values()) {
      if (group.length < 2) continue;
      const newest = [...group].sort((a, z) => z.updatedAt - a.updatedAt);
      for (const b of newest.slice(1)) extras.add(b.fileId);
    }
  };
  keepNewest((b) => b.notebookId);
  keepNewest((b) => b.fingerprint ?? '');
  return [...extras];
}

/** Self-heal duplicates: delete the extras pickDuplicateExtras finds, then
 * return the surviving list. Concurrent-tab deletes that 404 are ignored —
 * the other tab already did the work. */
export async function removeDuplicateBackups(backups: DriveBackupInfo[]): Promise<DriveBackupInfo[]> {
  const extras = pickDuplicateExtras(backups);
  if (extras.length === 0) return backups;
  const extraSet = new Set(extras);
  await Promise.all(extras.map((id) => driveDeleteFile(id).catch(() => {})));
  return backups.filter((b) => !extraSet.has(b.fileId));
}

/** Manual-provider convenience: save a bundle via the download picker
 * (on iPadOS the destination includes iCloud Drive / Files). */
export function saveBackupLocally(bundle: Blob, name: string): void {
  saveBlob(bundle, name);
}

export type { ParsedBackup };
