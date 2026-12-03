import type { KeyValueStore } from './store';

export interface SaveChoice { value: string | null; time: number; device: string; clock: Record<string, number> }
export interface SaveSnapshot {
  values: Record<string, string | null>;
  conflicts: { key: string; choices: SaveChoice[] }[];
  errors: string[];
  account: string;
  steam: { available: boolean; enabled: boolean; error: string | null };
}
export interface DesktopSaves {
  read(): Promise<SaveSnapshot>;
  write(key: string, value: string | null, resolve?: boolean): Promise<boolean>;
  profile(account: string, copyLocal?: boolean): Promise<boolean>;
}
export const SAVE_KEYS = ['beatexe.projects.v1', 'beatexe.settings.v1', 'beatexe.library.v1', 'beatexe.samples.v1', 'beatexe.discoveries.v1', 'beatexe.piano.v1', 'beatexe.piano.v2', 'beatexe.workspace.v1', 'beatexe.workspace.v1.corrupt-backup', 'beatexe.draft.v1'];
export interface SaveStatus { pending: number; error: string | null; snapshot: SaveSnapshot | null }
let status: SaveStatus = { pending: 0, error: null, snapshot: null };
let store: { kv: KeyValueStore; persistent: boolean } | null = null;
export const desktopStorage = () => store;
export const saveStatus = () => status;
function notify(patch: Partial<SaveStatus>) {
  status = { ...status, ...patch };
  window.dispatchEvent(new Event('desktop-save-status'));
}

export async function initializeDesktopStorage(snapshot: SaveSnapshot): Promise<void> {
  const api = window.desktopApp?.saves;
  if (!api) return;
  const values = new Map(Object.entries(snapshot.values));
  // Migrate only the original local profile. Never import another account's
  // Chromium cache over Steam-downloaded files or deletion tombstones.
  if (snapshot.account === 'local' && !snapshot.errors.length) for (const key of SAVE_KEYS) {
    if (values.has(key)) continue;
    let legacy: string | null = null;
    try { legacy = localStorage.getItem(key); } catch { /* native files still work */ }
    if (legacy !== null) { await api.write(key, legacy); values.set(key, legacy); }
  }
  notify({ snapshot, error: snapshot.errors.join('\n') || null });
  const failures = new Map<string, string>();
  const commit = (key: string, value: string | null) => {
    if (!SAVE_KEYS.includes(key)) throw new Error('Unsupported desktop save key.');
    if (value !== null && new TextEncoder().encode(value).length > 2 * 1024 * 1024) throw new Error('Save exceeds 2 MiB. Export large projects separately.');
    if (values.has(key) && values.get(key) === value && !failures.has(key)) return;
    values.set(key, value);
    notify({ pending: status.pending + 1 });
    // Dispatch immediately; the main process serialises writes and waits for
    // its queue on exit. A renderer-side queue would lose unsent work on close.
    void api.write(key, value).then(() => { failures.delete(key); }, e => {
      failures.set(key, e instanceof Error ? e.message : String(e));
    }).finally(() => notify({ pending: status.pending - 1, error: [...snapshot.errors, ...failures.values()].join('\n') || null }));
  };
  store = { persistent: !snapshot.errors.length, kv: {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => commit(key, value),
    removeItem: key => commit(key, null),
  } };
}
