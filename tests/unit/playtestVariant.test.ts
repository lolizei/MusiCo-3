import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { releaseVariantFiles } from '../../scripts/release-variant.mjs';
import { playtestDesktop } from '../../scripts/prepare-playtest.mjs';

test('generated Playtest identity and default save profile are separate from main and Next', async () => {
  const names = ['desktop/main.mjs', 'desktop/variant.mjs', 'desktop/steam-client.mjs'];
  const files = Object.fromEntries(await Promise.all(names.map(async name => [name, await readFile(name, 'utf8')])));
  const main = releaseVariantFiles('main', files), child = releaseVariantFiles('playtest', files);
  assert.match(main['desktop/variant.mjs'], /"profileName": "MusiCo-3"/);
  assert.match(child['desktop/variant.mjs'], /MusiCo-3-Playtest/);
  assert.match(child['desktop/variant.mjs'], /musico3.playtest/);
  assert.match(child['desktop/main.mjs'], /getAppId: \(\) => 5399950/);
  assert.match(child['desktop/main.mjs'], /BEAT_TEST_USER_DATA/);
  assert.match(child['desktop/steam-client.mjs'], /STEAM_APP_ID = 5399950/);
  assert.throws(() => releaseVariantFiles('playtest', child));
});

test('Playtest connects only to child AppID and cannot submit main rewards or report Cloud enabled', async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), 'musico-playtest-unit-'));
  // Keep fixtures outside the source tree and all real profiles.
  const { rm } = await import('node:fs/promises');
  try {
    const file = path.join(folder, 'steam-client.mjs');
    try {
      await writeFile(file, playtestDesktop('desktop/steam-client.mjs', await readFile('desktop/steam-client.mjs','utf8')).replace("'./stat-definitions.json'", JSON.stringify(pathToFileURL(path.resolve('desktop/stat-definitions.json')).href)).replace("'./cloud-store.mjs'", JSON.stringify(pathToFileURL(path.resolve('desktop/cloud-store.mjs')).href)).replace("'./variant.mjs'", JSON.stringify(pathToFileURL(path.resolve('desktop/variant.mjs')).href)));
      const { connectSteam } = await import(pathToFileURL(file).href);
      let writes = 0, id = 0;
      const steam = connectSteam({ writesEnabled: true, load: () => ({ init: (appId: number) => {
        id = appId;
        return { utils: { getAppId: () => appId }, localplayer: { getSteamId: () => ({ steamId64: 76561198000000001n }) }, cloud: { isEnabledForAccount: () => true, isEnabledForApp: () => true }, achievement: { activate: () => { writes++; } }, stats: { setInt: () => { writes++; } } };
      } }) });
      assert.equal(id,5399950);
      assert.equal(steam.status().available,true);
      assert.equal(steam.status().enabled,false);
      assert.match(steam.status().error,/Playtest Cloud/);
      assert.throws(() => steam.submitAchievements(['HELLO_MUSIC'],{}),/not enabled for this Playtest/);
      assert.equal(writes,0);
      const wrong = connectSteam({ writesEnabled: true, load: () => ({init: () => ({ utils: {getAppId: () => 5067350} })}) });
      assert.equal(wrong.account,null);
      assert.equal(wrong.status().available,false);
    } finally { await rm(file,{force:true}); }
  } finally { await rm(folder,{recursive:true,force:true}); }
});
