import path from 'node:path';
import { readFile, writeFile } from 'node:fs/promises';
import { ipcMain } from 'electron';
import { isAppAddress } from './paths.mjs';
import { SnapshotStore, deviceIdentity, SYNC_KEYS, LOCAL_KEYS, SKETCH_KEYS } from './cloud-store.mjs';

export async function setupCloud(getWindow, profile, steam) {
  const device = await deviceIdentity(profile);
  const configFile = path.join(profile, 'cloud-profile.json');
  let mode = 'steam';
  try { const config = JSON.parse(await readFile(configFile, 'utf8')); if (config.mode === 'local' || config.account === 'local') mode = 'local'; }
  catch (e) { if (e.code !== 'ENOENT') throw e; }
  const account = mode === 'steam' && steam.account ? steam.account : 'local';
  const directory = account === 'local' ? path.join(profile, 'saves', 'local') : path.join(profile, 'cloud', 'users', account);
  const synced = new SnapshotStore(directory, path.join(profile, 'save-backups', account), device);
  const local = new SnapshotStore(path.join(profile, 'local-state', account), path.join(profile, 'local-backups', account), device, LOCAL_KEYS);
  const sketches = new SnapshotStore(path.join(profile, 'piano-sketches', account), path.join(profile, 'piano-backups', account), device, SKETCH_KEYS);
  const remote = await synced.load(), localState = await local.load(), sketchState = await sketches.load();
  const allowed = event => {
    const window = getWindow();
    return !!window && event.sender === window.webContents && event.senderFrame === window.webContents.mainFrame && isAppAddress(event.sender.getURL());
  };
  ipcMain.handle('saves:read', event => {
    if (!allowed(event)) throw new Error('Forbidden');
    return { values: { ...local.state.values, ...sketches.state.values, ...synced.state.values }, conflicts: synced.state.conflicts, errors: [...remote.errors, ...localState.errors, ...sketchState.errors], account: account === 'local' ? 'local' : 'steam', steam: steam.status() };
  });
  ipcMain.handle('saves:write', async (event, key, value, resolve) => {
    if (!allowed(event)) throw new Error('Forbidden');
    const store = SYNC_KEYS.includes(key) ? synced : LOCAL_KEYS.includes(key) ? local : SKETCH_KEYS.includes(key) ? sketches : null;
    if (!store) throw new Error('Unsupported save key.');
    if (account !== 'local' && !steam.status().available) throw new Error('Steam connection or account changed. Export your work and restart through Steam.');
    return store.write(key, value, resolve === true);
  });
  ipcMain.handle('saves:profile', async (event, next, copyLocal) => {
    if (!allowed(event) || !['steam', 'local'].includes(next)) throw new Error('Unsupported save profile.');
    if (next === 'steam' && !steam.status().available) throw new Error('Launch MusiCo through Steam to use Steam saves.');
    // No automatic copy between accounts: prevents leaking someone else's songs.
    if (copyLocal === true && next === 'steam') {
      const target = new SnapshotStore(path.join(profile, 'cloud', 'users', steam.account), path.join(profile, 'save-backups', steam.account), device);
      const existing = await target.load();
      if (existing.errors.length || Object.keys(existing.values).length) throw new Error('Cloud profile already contains data. Switch without copying, then import individual projects.');
      await synced.queue;
      const source = account === 'local' ? synced : new SnapshotStore(path.join(profile, 'saves', 'local'), path.join(profile, 'save-backups', 'local'), device);
      if (source !== synced) await source.load();
      if (source.errors.length) throw new Error('Local saves need repair. Export and back up before importing.');
      for (const [key, value] of Object.entries(source.state.values)) await target.write(key, value);
    }
    await writeFile(configFile, JSON.stringify({ mode: next }), { mode: 0o600 });
    return true;
  });
  return {
    flush: () => Promise.all([synced.queue, local.queue, sketches.queue]),
    discoveries: async () => {
      await synced.queue;
      if (account === 'local') throw new Error('Steam achievements require your Steam save profile. Switch profiles to submit progress.');
      if (synced.errors.length || synced.state.conflicts.length) throw new Error('Resolve save errors or conflicts before sending Steam achievements.');
      return synced.state.values['beatexe.discoveries.v1'] ?? null;
    },
  };
}
