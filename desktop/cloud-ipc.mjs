import path from 'node:path';
import { readFile, writeFile } from 'node:fs/promises';
import { ipcMain } from 'electron';
import { isAppAddress } from './paths.mjs';
import { SnapshotStore, deviceIdentity, validAccount, SYNC_KEYS, LOCAL_KEYS } from './cloud-store.mjs';

export async function setupCloud(getWindow, profile) {
  const device = await deviceIdentity(profile);
  const configFile = path.join(profile, 'cloud-profile.json');
  let account = 'local';
  try { const config = JSON.parse(await readFile(configFile, 'utf8')); if (!validAccount(config.account)) throw new Error('Invalid Cloud profile.'); account = config.account; }
  catch (e) { if (e.code !== 'ENOENT') throw e; }
  const directory = account === 'local' ? path.join(profile, 'saves', 'local') : path.join(profile, 'cloud', 'users', account);
  const synced = new SnapshotStore(directory, path.join(profile, 'save-backups', account), device);
  const local = new SnapshotStore(path.join(profile, 'local-state', account), path.join(profile, 'local-backups', account), device, LOCAL_KEYS);
  const remote = await synced.load(), localState = await local.load();
  const allowed = event => {
    const window = getWindow();
    return !!window && event.sender === window.webContents && event.senderFrame === window.webContents.mainFrame && isAppAddress(event.sender.getURL());
  };
  ipcMain.handle('saves:read', event => {
    if (!allowed(event)) throw new Error('Forbidden');
    return { values: { ...local.state.values, ...synced.state.values }, conflicts: synced.state.conflicts, errors: [...remote.errors, ...localState.errors], account, directory };
  });
  ipcMain.handle('saves:write', async (event, key, value, resolve) => {
    if (!allowed(event)) throw new Error('Forbidden');
    const store = SYNC_KEYS.includes(key) ? synced : LOCAL_KEYS.includes(key) ? local : null;
    if (!store) throw new Error('Unsupported save key.');
    return store.write(key, value, resolve === true);
  });
  ipcMain.handle('saves:profile', async (event, next, copyLocal) => {
    if (!allowed(event) || !validAccount(next)) throw new Error('Enter your 17-digit SteamID64, or use local.');
    // No automatic copy between accounts: prevents leaking someone else's songs.
    if (copyLocal === true && account === 'local' && next !== 'local') {
      const target = new SnapshotStore(path.join(profile, 'cloud', 'users', next), path.join(profile, 'save-backups', next), device);
      const existing = await target.load();
      if (existing.errors.length || Object.keys(existing.values).length) throw new Error('Cloud profile already contains data. Switch without copying, then import individual projects.');
      await synced.queue;
      for (const [key, value] of Object.entries(synced.state.values)) await target.write(key, value);
    }
    await writeFile(configFile, JSON.stringify({ account: next }), { mode: 0o600 });
    return true;
  });
  return { flush: () => Promise.all([synced.queue, local.queue]) };
}
