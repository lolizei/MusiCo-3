import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
import { releaseVariantFiles } from '../../scripts/release-variant.mjs';

for (const kind of ['next', 'main', 'playtest']) {
  test(`generated ${kind} identity and Steam policy`, async () => {
    const names = ['desktop/variant.mjs', 'desktop/main.mjs', 'desktop/steam-client.mjs'];
    const original = Object.fromEntries(await Promise.all(names.map(async name => [name, await readFile(name, 'utf8')])));
    const changed = releaseVariantFiles(kind, original);
    if (kind === 'next') assert.deepEqual(changed, original);
    const dir = await mkdtemp(path.join(os.tmpdir(), 'release-variant-'));
    try {
      await writeFile(path.join(dir, 'variant.mjs'), changed['desktop/variant.mjs']);
      await writeFile(path.join(dir, 'steam-client.mjs'), changed['desktop/steam-client.mjs']
        .replace("'./stat-definitions.json'", JSON.stringify(pathToFileURL(path.resolve('desktop/stat-definitions.json')).href))
        .replace("'./cloud-store.mjs'", JSON.stringify(pathToFileURL(path.resolve('desktop/cloud-store.mjs')).href)));
      const identity = await import(pathToFileURL(path.join(dir, 'variant.mjs')).href);
      assert.equal(identity.VARIANT.profileName, kind === 'main' ? 'MusiCo-3' : kind === 'next' ? 'MusiCo-3-Next' : 'MusiCo-3-Playtest');
      assert.equal(identity.STEAM_WRITES_ENABLED, kind !== 'next');
      const { connectSteam } = await import(pathToFileURL(path.join(dir, 'steam-client.mjs')).href);
      const expectedId = kind === 'playtest' ? 5399950 : 5067350;
      let init = 0, writes = 0;
      const client = connectSteam({ load: () => ({ init: (appId: number) => {
        init++; assert.equal(appId, expectedId);
        return { utils: { getAppId: () => appId }, localplayer: { getSteamId: () => ({ steamId64: 76561198000000001n }) }, cloud: { isEnabledForAccount: () => true, isEnabledForApp: () => true }, achievement: { isActivated: () => false, activate: () => { writes++; return true; } }, stats: { store: () => { writes++; return true; } } };
      } }) });
      assert.equal(init, kind === 'next' ? 0 : 1);
      assert.equal(client.status().available, kind !== 'next');
      assert.equal(client.status().enabled, kind === 'main');
      if (kind === 'main') { client.submitAchievements(['HELLO_MUSIC']); assert.equal(writes, 2); }
      else { assert.throws(() => client.submitAchievements(['HELLO_MUSIC'])); assert.equal(writes, 0); }
      const wrong = connectSteam({ load: () => ({ init: () => ({ utils: { getAppId: () => expectedId === 5067350 ? 5399950 : 5067350 } }) }) });
      assert.equal(wrong.account, null);
    } finally { await rm(dir, { recursive: true, force: true }); }
  });
}
