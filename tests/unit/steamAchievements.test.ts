import test from 'node:test';
import assert from 'node:assert/strict';
import { earnedAchievementIds, syncAchievements } from '../../desktop/achievement-sync.mjs';
import { emptyDiscoveries, discover, BADGES } from '../../src/achievements/model';
import { connectSteam } from '../../desktop/steam-client.mjs';

test('main-process validation requires earned criteria, not merely an unlock name', () => {
  const state = discover(emptyDiscoveries(), { type: 'theme' }, 10).state;
  assert.deepEqual(earnedAchievementIds(JSON.stringify(state)), ['NEW_LOOK']);
  state.unlocked.FIRST_EXPORT = 10; state.unlocked.UNKNOWN = 10;
  assert.deepEqual(earnedAchievementIds(JSON.stringify(state)), ['NEW_LOOK']);
  state.unlocked.SOUNDS_3 = 10; state.sounds = ['sine', 'sine', 'invalid'];
  assert.deepEqual(earnedAchievementIds(JSON.stringify(state)), ['NEW_LOOK']);
  assert.equal(BADGES.length, 19);
});

test('Cloud-transferred legitimate badges are backfilled from saved progress', async () => {
  const state = discover(emptyDiscoveries(), { type: 'guide' }, 10).state;
  let sent: string[] = [];
  const steam = { account: '76561198000000001', status: () => ({ available: true, enabled: false, error: null }), submitAchievements: (ids: string[]) => { sent = ids; } };
  const result = await syncAchievements({ discoveries: async () => JSON.stringify(state) }, steam);
  assert.deepEqual(sent, ['GUIDE']);
  assert.deepEqual(result.accepted, ['GUIDE']);
  assert.equal(result.error, null);
});

test('save conflict and native errors remain visible without deleting badges', async () => {
  const state = discover(emptyDiscoveries(), { type: 'theme' }, 10).state;
  const steam = { account: '76561198000000001', status: () => ({ available: true, enabled: true, error: null }), submitAchievements: () => { throw new Error('unpublished definition'); } };
  const result = await syncAchievements({ discoveries: async () => JSON.stringify(state) }, steam);
  assert.match(result.error ?? '', /unpublished definition/);
  assert.deepEqual(result.accepted, []);
  assert.equal(state.unlocked.NEW_LOOK, 10);
  const conflict = await syncAchievements({ discoveries: async () => { throw new Error('conflict'); } }, steam);
  assert.match(conflict.error ?? '', /conflict/);
});

test('Steam StoreStats is retried for a locally activated but uncommitted unlock', () => {
  let stores = 0;
  const steam = connectSteam({ writesEnabled: true, load: () => ({ init: () => ({ utils: { getAppId: () => 5067350 }, localplayer: { getSteamId: () => ({ steamId64: 76561198000000001n }) }, cloud: { isEnabledForAccount: () => true, isEnabledForApp: () => true }, achievement: { isActivated: () => true, activate: () => { throw new Error('already set'); } }, stats: { store: () => ++stores > 1 } }) }) });
  assert.throws(() => steam.submitAchievements(['NEW_LOOK']), /could not store/);
  assert.doesNotThrow(() => steam.submitAchievements(['NEW_LOOK']));
  assert.equal(stores, 2);
});

test('native submission calls SetAchievement/StoreStats and rejects account changes', () => {
  let account = 76561198000000001n;
  const calls: string[] = [];
  const steam = connectSteam({ writesEnabled: true, load: () => ({ init: () => ({ utils: { getAppId: () => 5067350 }, localplayer: { getSteamId: () => ({ steamId64: account }) }, achievement: { isActivated: () => false, activate: (id: string) => { calls.push(id); return true; } }, stats: { store: () => true } }) }) });
  steam.submitAchievements(['GUIDE']); assert.deepEqual(calls, ['GUIDE']);
  account = 76561198000000002n;
  assert.throws(() => steam.submitAchievements(['NEW_LOOK']), /account changed/);
  assert.deepEqual(calls, ['GUIDE']);
});

test('progress reports partial criteria in whole seconds with bounded deduplicated counts', async () => {
  const { discoveryStats } = await import('../../desktop/achievement-sync.mjs');
  const state = emptyDiscoveries(); state.activeMs = 61500;
  state.sounds = ['sine', 'sine', 'unknown', 'bd']; state.snippets = ['a', 'a', 'b'];
  const progress = discoveryStats(JSON.stringify(state));
  assert.equal(progress.DISCOVERY_ACTIVE_SECONDS, 61);
  assert.equal(progress.DISCOVERY_SOUNDS, 2); assert.equal(progress.DISCOVERY_SNIPPETS, 2);
  assert.equal(progress.DISCOVERY_EXPORT, 0);
  assert.deepEqual(discoveryStats(null), {});
});

test('native stats never decrease, retry StoreStats and reject arbitrary stats', () => {
  const written: [string, number][] = []; let stores = 0;
  const steam = connectSteam({ writesEnabled: true, load: () => ({ init: () => ({ utils: { getAppId: () => 5067350 }, localplayer: { getSteamId: () => ({ steamId64: 76561198000000001n }) }, stats: { getInt: () => 4, setInt: (id: string, value: number) => { written.push([id, value]); return true; }, store: () => ++stores > 1 } }) }) });
  assert.throws(() => steam.submitAchievements([], { DISCOVERY_SOUNDS: 2 }), /could not store/);
  steam.submitAchievements([], { DISCOVERY_SOUNDS: 2 });
  assert.deepEqual(written, [['DISCOVERY_SOUNDS', 4], ['DISCOVERY_SOUNDS', 4]]);
  assert.throws(() => steam.submitAchievements([], { UNKNOWN: 1 }), /Invalid Steam/);
  assert.throws(() => steam.submitAchievements([], { DISCOVERY_SOUNDS: 10 }), /Invalid Steam/);
});
