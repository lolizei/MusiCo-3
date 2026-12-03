import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activeElapsed, BADGES, discover, emptyDiscoveries, loadDiscoveries, REWARDS_KEY, saveDiscoveries, STARTER_SOUNDS } from '../../src/achievements/model';
import { starterSound } from '../../src/achievements/sounds';
import { createMemoryStore } from '../../src/projects/store';

test('one-time badges keep their first timestamp without mutating input', () => {
  const initial = emptyDiscoveries();
  const first = discover(initial, { type: 'theme' }, 100);
  assert.deepEqual(first.earned, ['NEW_LOOK']);
  assert.deepEqual(initial.flags, []);
  const again = discover(first.state, { type: 'theme' }, 200);
  assert.deepEqual(again.earned, []);
  assert.equal(again.state.unlocked.NEW_LOOK, 100);
});
test('distinct snippets reward discovery rather than repeated previews', () => {
  let state = emptyDiscoveries();
  for (let i = 0; i < 10; i++) state = discover(state, { type: 'snippet', id: 'same' }, 100).state;
  assert.equal(state.snippets.length, 1);
  assert.equal(state.unlocked.SNIPPETS_5, undefined);
  for (let i = 0; i < 4; i++) state = discover(state, { type: 'snippet', id: `snippet-${i}` }, 100).state;
  assert.equal(state.unlocked.SNIPPETS_5, 100);
});
test('starter collection is finite and unknown imports do not count', () => {
  let state = discover(emptyDiscoveries(), { type: 'sound', id: 'imported' }, 100).state;
  assert.equal(state.sounds.length, 0);
  for (const id of STARTER_SOUNDS) state = discover(state, { type: 'sound', id }, 100).state;
  assert.equal(state.sounds.length, 9);
  assert.equal(state.unlocked.SOUNDS_9, 100);
});
test('sound tracking needs a genuine non-muted scheduled starter event', () => {
  assert.equal(starterSound({ value: { s: 'piano', gain: 0.2 } }), 'piano');
  assert.equal(starterSound({ value: { s: 'bd' } }), 'bd');
  for (const value of [null, 's("piano")', { value: { s: 'piano', gain: 0 } }, { value: { s: 'missing' } }, { value: {} }]) assert.equal(starterSound(value), null);
});
test('active clock rejects idle, unfocused, background, sleep and invalid intervals', () => {
  assert.equal(activeElapsed(15_000, 20_000, true, true), 15_000);
  for (const [elapsed, idle, visible, focused] of [[15_000, 120_000, true, true], [15_000, 0, false, true], [15_000, 0, true, false], [60_000, 0, true, true], [-1, 0, true, true], [NaN, 0, true, true]] as const) assert.equal(activeElapsed(elapsed, idle, visible, focused), 0);
});
test('time progression is bounded and unlocks after active work', () => {
  let state = emptyDiscoveries();
  for (let i = 0; i < 240; i++) state = discover(state, { type: 'active', ms: 15_000 }, 100).state;
  assert.equal(state.activeMs, 3_600_000);
  assert.equal(state.unlocked.HOURS_1, 100);
  assert.equal(discover(state, { type: 'active', ms: Infinity }, 100).state.activeMs, state.activeMs);
});
test('corrupt/unknown stored data does not crash or manufacture badges', () => {
  const kv = createMemoryStore();
  kv.setItem(REWARDS_KEY, '{broken');
  assert.deepEqual(loadDiscoveries(kv), emptyDiscoveries());
  kv.setItem(REWARDS_KEY, JSON.stringify({ version: 1, flags: ['theme', 'unknown'], sounds: ['piano', 'piano', 'bad'], activeMs: -10, unlocked: { NEW_LOOK: 100, FIRST_SONG: 100, UNKNOWN: 100 } }));
  const state = loadDiscoveries(kv);
  assert.deepEqual(state.sounds, ['piano']);
  assert.deepEqual(state.unlocked, { NEW_LOOK: 100 });
  assert.equal(state.activeMs, 0);
});
test('progress and opt-out persist; blocked storage degrades safely', () => {
  const kv = createMemoryStore();
  const state = { ...discover(emptyDiscoveries(), { type: 'guide' }, 123).state, celebrations: false };
  assert.equal(saveDiscoveries(kv, state), true);
  assert.deepEqual(loadDiscoveries(kv), state);
  const blocked = { getItem() { throw Error('blocked'); }, setItem() { throw Error('full'); }, removeItem() {} };
  assert.equal(saveDiscoveries(blocked, state), false);
  assert.deepEqual(loadDiscoveries(blocked), emptyDiscoveries());
});
test('catalogue has stable unique IDs and all flags can be earned independently', () => {
  assert.equal(new Set(BADGES.map(b => b.id)).size, BADGES.length);
  for (const type of ['theme', 'companion', 'guide', 'song', 'recording', 'export', 'piano', 'math'] as const) assert.equal(discover(emptyDiscoveries(), { type }, 123).earned.length, 1);
});
