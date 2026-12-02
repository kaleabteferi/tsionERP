// Persistence for the whole database: one JSON file in a GitHub repository,
// read and written through GitHub's REST "contents" API. Every save is a
// commit, so the repository's history doubles as a full audit trail and
// backup.
//
// Config (build-time env vars):
//   VITE_GH_TOKEN   fine-grained token with Contents: read & write on the data repo
//   VITE_GH_REPO    "owner/repo" of the data repository
//   VITE_GH_BRANCH  branch to read/write (default: main)
//   VITE_GH_PATH    file path inside the repo (default: db.json)
// Without a token/repo the app runs in "local" mode: data lives only in this
// browser's localStorage (handy for development).

import { normalizeDb, type Db } from './db';

const TOKEN = import.meta.env.VITE_GH_TOKEN as string | undefined;
const REPO = import.meta.env.VITE_GH_REPO as string | undefined;
const BRANCH = (import.meta.env.VITE_GH_BRANCH as string | undefined) || 'main';
const FILE_PATH = (import.meta.env.VITE_GH_PATH as string | undefined) || 'db.json';
const CACHE_KEY = 'tsion-erp-db-cache';

export const remoteEnabled = Boolean(TOKEN && REPO);

export type SyncStatus = 'loading' | 'synced' | 'saving' | 'offline' | 'local';

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

class ConflictError extends Error {}

// ── base64 <-> UTF-8 (Amharic text must survive the round trip) ──────────
function encodeBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function decodeBase64(b64: string): string {
  const binary = atob(b64.replace(/\s/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

// ── GitHub API ─────────────────────────────────────────────────────────
const API = 'https://api.github.com';

async function gh(path: string, init: RequestInit = {}): Promise<Response> {
  try {
    return await fetch(`${API}${path}`, {
      ...init,
      cache: 'no-store',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${TOKEN}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new HttpError(0, "Can't reach GitHub. Check your internet connection and try again.");
  }
}

async function ghError(res: Response, action: string): Promise<HttpError> {
  let detail = '';
  try { detail = (await res.json())?.message ?? ''; } catch { /* not JSON */ }
  if (res.status === 401) return new HttpError(401, `GitHub rejected the access token while ${action}. The token may have expired or been revoked.`);
  if (res.status === 403) return new HttpError(403, `GitHub refused access while ${action}${detail ? `: ${detail}` : ''}.`);
  if (res.status === 404) return new HttpError(404, `Data repository "${REPO}" not found, or the token can't access it.`);
  return new HttpError(res.status, `GitHub error while ${action}${detail ? `: ${detail}` : ` (${res.status})`}.`);
}

async function fetchRemote(): Promise<{ db: Db; sha: string | null }> {
  const res = await gh(`/repos/${REPO}/contents/${encodeURIComponent(FILE_PATH)}?ref=${encodeURIComponent(BRANCH)}`);
  if (res.status === 404) {
    // The repo exists but has no db.json yet: start empty; the first save creates it.
    const repoRes = await gh(`/repos/${REPO}`);
    if (!repoRes.ok) throw await ghError(repoRes, 'loading data');
    return { db: normalizeDb(null), sha: null };
  }
  if (!res.ok) throw await ghError(res, 'loading data');
  const meta = await res.json() as { sha: string; content?: string; encoding?: string };
  let content = meta.content ?? '';
  if (meta.encoding !== 'base64' || !content) {
    // Files over 1 MB come back without content; fetch the blob instead.
    const blobRes = await gh(`/repos/${REPO}/git/blobs/${meta.sha}`);
    if (!blobRes.ok) throw await ghError(blobRes, 'loading data');
    content = (await blobRes.json() as { content: string }).content;
  }
  return { db: normalizeDb(JSON.parse(decodeBase64(content))), sha: meta.sha };
}

async function pushRemote(db: Db, sha: string | null, message: string): Promise<string> {
  const res = await gh(`/repos/${REPO}/contents/${encodeURIComponent(FILE_PATH)}`, {
    method: 'PUT',
    body: JSON.stringify({
      message,
      content: encodeBase64(JSON.stringify(db, null, 1)),
      branch: BRANCH,
      ...(sha ? { sha } : {}),
    }),
  });
  // 409/422: someone else saved since we loaded (sha no longer current).
  if (res.status === 409 || res.status === 422) throw new ConflictError();
  if (!res.ok) throw await ghError(res, 'saving');
  return (await res.json() as { content: { sha: string } }).content.sha;
}

// ── Store ──────────────────────────────────────────────────────────────
function readCache(): Db | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? normalizeDb(JSON.parse(raw)) : null;
  } catch { return null; }
}
function writeCache(db: Db) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(db)); } catch { /* quota — cache is optional */ }
}

let current: Db | null = null;
let currentSha: string | null = null;
let loading: Promise<Db> | null = null;
let queue: Promise<unknown> = Promise.resolve();
let status: SyncStatus = remoteEnabled ? 'loading' : 'local';
const statusListeners = new Set<(s: SyncStatus) => void>();
const changeListeners = new Set<() => void>();

function setStatus(s: SyncStatus) {
  status = s;
  statusListeners.forEach((l) => l(s));
}

export function getStatus(): SyncStatus { return status; }
export function onStatus(l: (s: SyncStatus) => void): () => void {
  statusListeners.add(l);
  return () => { statusListeners.delete(l); };
}
// Fired when data changed underneath us (another device saved).
export function onRemoteChange(l: () => void): () => void {
  changeListeners.add(l);
  return () => { changeListeners.delete(l); };
}

async function load(): Promise<Db> {
  if (!remoteEnabled) {
    current = readCache() ?? normalizeDb(null);
    return current;
  }
  try {
    const { db, sha } = await fetchRemote();
    current = db;
    currentSha = sha;
    writeCache(db);
    setStatus('synced');
    return db;
  } catch (err) {
    // Offline: show the last copy we saw so the app is still readable.
    const cached = readCache();
    setStatus('offline');
    if (cached) { current = cached; return cached; }
    throw err;
  }
}

export function readDb(): Promise<Db> {
  if (current) return Promise.resolve(current);
  if (!loading) loading = load().finally(() => { loading = null; });
  return loading;
}

// Pull the latest copy (e.g. when the app regains focus) so changes made
// on another device show up. Skipped while a save is in flight.
export async function refresh(): Promise<void> {
  if (!remoteEnabled || status === 'saving') return;
  try {
    const { db, sha } = await fetchRemote();
    const changed = sha !== currentSha;
    current = db;
    currentSha = sha;
    writeCache(db);
    setStatus('synced');
    if (changed) changeListeners.forEach((l) => l());
  } catch {
    setStatus('offline');
  }
}

/**
 * Runs `fn` against a copy of the database and saves the result as one
 * commit. If `fn` throws, nothing is saved (like a rolled-back transaction).
 * If another device saved first, reloads their version and runs `fn` again
 * on top of it, so neither change is lost.
 */
export function mutate<T>(message: string, fn: (db: Db) => T): Promise<T> {
  const run = async (): Promise<T> => {
    await readDb();
    if (!remoteEnabled) {
      const draft = structuredClone(current!);
      const result = fn(draft);
      current = draft;
      writeCache(draft);
      return result;
    }

    setStatus('saving');
    try {
      for (let attempt = 0; attempt < 4; attempt++) {
        const draft = structuredClone(current!);
        const result = fn(draft); // validation errors propagate; nothing saved
        try {
          currentSha = await pushRemote(draft, currentSha, message);
          current = draft;
          writeCache(draft);
          setStatus('synced');
          return result;
        } catch (err) {
          if (!(err instanceof ConflictError)) throw err;
          const fresh = await fetchRemote();
          current = fresh.db;
          currentSha = fresh.sha;
          changeListeners.forEach((l) => l());
        }
      }
      throw new HttpError(409, 'Data is being changed on another device right now. Please try again.');
    } catch (err) {
      setStatus(err instanceof HttpError && err.status === 0 ? 'offline' : 'synced');
      throw err;
    }
  };
  // Serialize writes so two quick saves on this device never race each other.
  const next = queue.then(run, run);
  queue = next.catch(() => {});
  return next;
}
