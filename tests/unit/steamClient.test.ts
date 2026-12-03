import test from 'node:test';
import assert from 'node:assert/strict';
import { connectSteam } from '../../desktop/steam-client.mjs';

test('Steam identity is obtained from native client, and account changes stop writes', () => {
  let account = 76561198000000001n;
  let appId;
  const steam = connectSteam({ writesEnabled: true, load: () => ({ init: id => {
    appId = id;
    return { utils: { getAppId: () => id }, localplayer: { getSteamId: () => ({ steamId64: account }) }, cloud: { isEnabledForAccount: () => true, isEnabledForApp: () => true } };
  } }) });
  assert.equal(appId, 5067350);
  assert.equal(steam.account, '76561198000000001');
  assert.equal(steam.status().enabled, true);
  account = 76561198000000002n;
  assert.equal(steam.status().available, false);
});

test('missing Steam, invalid identity and wrong app fail visibly without cached identity', () => {
  for (const load of [
    () => { throw new Error('missing native runtime'); },
    () => ({ init: () => ({ utils: { getAppId: () => 480 } }) }),
    () => ({ init: () => ({ utils: { getAppId: () => 5067350 }, localplayer: { getSteamId: () => ({ steamId64: 0n }) } }) }),
  ]) {
    const steam = connectSteam({ writesEnabled: true, load });
    assert.equal(steam.account, null);
    assert.equal(steam.status().available, false);
    assert.match(steam.status().error ?? "", /Local saves remain available/);
  }
});

test('disabled Cloud is distinct from missing Steam identity', () => {
  const steam = connectSteam({ writesEnabled: true, load: () => ({ init: () => ({ utils: { getAppId: () => 5067350 }, localplayer: { getSteamId: () => ({ steamId64: 76561198000000001n }) }, cloud: { isEnabledForAccount: () => false, isEnabledForApp: () => true } }) }) });
  assert.equal(steam.status().available, true);
  assert.equal(steam.status().enabled, false);
});
