import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { VARIANT, STEAM_WRITES_ENABLED } from '../../desktop/variant.mjs';
import { connectSteam } from '../../desktop/steam-client.mjs';

test('Next has its own native identity, distinct from main and Playtest', async () => {
  assert.equal(VARIANT.profileName, 'MusiCo-3-Next');
  assert.equal(VARIANT.appUserModelId, 'io.github.lolizei.musico3.next');
  assert.equal(VARIANT.desktopName, 'musico-3-next.desktop');
  assert.match(VARIANT.windowTitle, /Next/);
  const main = await readFile('desktop/main.mjs', 'utf8');
  // No literal main/Playtest identity may remain in the desktop entry point.
  for (const literal of ["'MusiCo-3')", "'io.github.lolizei.musico3'", "'musico-3.desktop'", 'MusiCo-3-Playtest']) assert.ok(!main.includes(literal), literal);
  assert.match(main, /process\.env\.BEAT_TEST_USER_DATA \?\? path\.join\(app\.getPath\('appData'\), VARIANT\.profileName\)/);
});

test('Steam writes are off by default: the SDK is never initialised and nothing is submitted', () => {
  assert.equal(STEAM_WRITES_ENABLED, false);
  let initialised = 0, writes = 0;
  const steam = connectSteam({ load: () => ({ init: () => { initialised++; return { utils: { getAppId: () => 5067350 }, localplayer: { getSteamId: () => ({ steamId64: 76561198000000001n }) }, cloud: { isEnabledForAccount: () => true, isEnabledForApp: () => true }, achievement: { isActivated: () => false, activate: () => { writes++; return true; } }, stats: { getInt: () => 0, setInt: () => { writes++; return true; }, store: () => { writes++; return true; } } }; } }) });
  assert.equal(initialised, 0);
  assert.equal(steam.account, null);
  assert.deepEqual({ available: steam.status().available, enabled: steam.status().enabled }, { available: false, enabled: false });
  assert.match(steam.status().error ?? '', /switched off in MusiCo:3 Next/);
  assert.throws(() => steam.submitAchievements(['HELLO_MUSIC'], {}), /switched off/);
  assert.equal(writes, 0);
});

test('Next dev and preview servers avoid the original ports', async () => {
  const config = await readFile('vite.config.ts', 'utf8');
  assert.match(config, /server: \{ port: 5183 \}/);
  assert.match(config, /preview: \{ port: 4183 \}/);
});
