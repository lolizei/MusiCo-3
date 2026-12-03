import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { SYNC_KEYS, LOCAL_KEYS, SKETCH_KEYS, SnapshotStore, mergeSnapshots, parseSnapshot, validAccount, deviceIdentity, type Snapshot } from '../../desktop/cloud-store.mjs';
const key = 'beatexe.projects.v1';
const snap = (device: string, value: string | null, clock: Record<string, number>, time = 1): Snapshot => ({ version: 1, device, entries: { [key]: { value, time, clock } } });
test('causal later edits beat old files even with a backwards clock', () => {
  const result = mergeSnapshots([snap('a', 'old', { a: 1 }, 900), snap('b', 'new', { a: 1, b: 1 }, 100)], SYNC_KEYS);
  assert.equal(result.values[key], 'new'); assert.equal(result.conflicts.length, 0);
});
test('independent edits and edit/delete conflicts preserve both choices', () => {
  for (const value of ['different song', null]) {
    const a = snap('a', 'song', { a: 1 }), b = snap('b', value, { b: 1 });
    const result = mergeSnapshots([a, b], SYNC_KEYS);
    assert.equal(result.conflicts[0].choices.length, 2);
    assert.deepEqual(result, mergeSnapshots([b, a], SYNC_KEYS));
  }
});
test('converged equal values need no conflict and tombstones prevent resurrection', () => {
  assert.equal(mergeSnapshots([snap('a', 'same', { a: 1 }), snap('b', 'same', { b: 1 })], SYNC_KEYS).conflicts.length, 0);
  const result = mergeSnapshots([snap('a', 'old', { a: 1 }), snap('b', null, { a: 1, b: 1 })], SYNC_KEYS);
  assert.equal(result.values[key], null); assert.equal(result.conflicts.length, 0);
});
test('Cloud allowlist excludes workspace, recordings, paths and arbitrary filenames', () => {
  assert.ok(!SYNC_KEYS.some(s => LOCAL_KEYS.includes(s)));
  for (const bad of ['../../x', 'cloud-profile', 'audio.wav', 'sonic-pi.path']) {
    assert.throws(() => parseSnapshot(JSON.stringify({ version: 1, device: 'a', entries: { [bad]: { value: 'x', time: 1, clock: { a: 1 } } } }), SYNC_KEYS));
  }
  assert.equal(validAccount('76561198000000001'), true);
  for (const bad of ['../local', 'password', '123', '76561198000000001/../../']) assert.equal(validAccount(bad), false);
});
test('malformed revisions and oversized values are rejected', () => {
  const invalidClocks: Record<string, number>[] = [{}, { a: -1 }, { a: 1.5 }, { '../bad': 1 }];
  for (const clock of invalidClocks) assert.throws(() => parseSnapshot(JSON.stringify(snap('a', 'x', clock)), SYNC_KEYS));
  assert.throws(() => parseSnapshot(JSON.stringify(snap('a', 'x'.repeat(2 * 1024 * 1024 + 1), { a: 1 })), SYNC_KEYS));
  assert.throws(() => parseSnapshot('{broken', SYNC_KEYS));
});
test('two device files reconcile, explicit resolution persists, backups stay outside sync', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'musico-cloud-'));
  try {
    const dir = path.join(root, 'cloud'), backup = path.join(root, 'backups');
    const a = new SnapshotStore(dir, backup, 'a'), b = new SnapshotStore(dir, backup, 'b');
    await a.load(); await b.load();
    await a.write(key, 'song A'); await b.write(key, 'song B');
    const loaded = await a.load(); assert.equal(loaded.conflicts.length, 1);
    await assert.rejects(a.write(key, 'unreviewed'), /Resolve/);
    await a.write(key, 'both songs', true);
    assert.equal((await b.load()).conflicts.length, 0);
    assert.equal((await b.load()).values[key], 'both songs');
    assert.ok((await readFile(path.join(backup, 'sync-a.previous.json'), 'utf8')).includes('song A'));
    await a.write(key, null);
    assert.equal((await b.load()).values[key], null);
  } finally { await rm(root, { recursive: true, force: true }); }
});
test('damaged file stays untouched and blocks overwriting until repaired', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'musico-cloud-'));
  try {
    await writeFile(path.join(root, 'sync-a.json'), '{broken');
    const a = new SnapshotStore(root, path.join(root, 'backups'), 'a');
    assert.equal((await a.load()).errors.length, 1);
    await assert.rejects(a.write(key, 'replacement'), /damaged/);
    assert.equal(await readFile(path.join(root, 'sync-a.json'), 'utf8'), '{broken');
    assert.equal(await deviceIdentity(root), await deviceIdentity(root));
  } finally { await rm(root, { recursive: true, force: true }); }
});
test('queued rapid saves finish at the newest revision and reject unsupported keys', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'musico-cloud-'));
  try {
    const a = new SnapshotStore(root, path.join(root, 'backups'), 'a'); await a.load();
    await Promise.all(Array.from({ length: 15 }, (_, i) => a.write(key, String(i))));
    assert.equal((await a.load()).values[key], '14');
    await assert.rejects(a.write('beatexe.draft.v1', 'draft'), /Invalid/);
  } finally { await rm(root, { recursive: true, force: true }); }
});
test('device limit is enforced before creating an unreadable extra save file', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'musico-cloud-'));
  try {
    await Promise.all(Array.from({ length: 64 }, (_, i) => writeFile(path.join(root, `sync-pc-${i}.json`), JSON.stringify(snap(`pc-${i}`, 'same', { [`pc-${i}`]: 1 })))));
    const next = new SnapshotStore(root, path.join(root, 'backups'), 'new-device'); await next.load();
    await assert.rejects(next.write(key, 'change'), /Device save limit/);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('v2 Piano Roll drafts survive native restart without changing legacy Cloud snapshots', async () => {
  const { SAVE_KEYS } = await import('../../src/projects/desktopStorage');
  const { emptySketch, serializeSketch, loadSketch, SKETCH_KEY } = await import('../../src/editor/piano/sketch');
  assert.ok(SAVE_KEYS.includes(SKETCH_KEY));
  assert.ok(SKETCH_KEYS.includes(SKETCH_KEY));
  assert.ok(!LOCAL_KEYS.includes(SKETCH_KEY));
  assert.ok(!SYNC_KEYS.includes(SKETCH_KEY));
  const root = await mkdtemp(path.join(os.tmpdir(), 'piano-native-save-'));
  try {
    const legacy = JSON.stringify({ version: 1, device: 'legacy', entries: {} });
    const sketch = emptySketch(); sketch.bars = 8;
    sketch.notes = [{ id: 1, midi: 84, start: 124, length: 4 }];
    const first = new SnapshotStore(path.join(root, 'local'), path.join(root, 'backups'), 'device', SKETCH_KEYS);
    await first.load(); await first.write(SKETCH_KEY, serializeSketch(sketch));
    const second = new SnapshotStore(path.join(root, 'local'), path.join(root, 'backups'), 'device', SKETCH_KEYS);
    const saved = await second.load();
    const loaded = loadSketch({ getItem: k => saved.values[k] ?? null, setItem: () => {}, removeItem: () => {} });
    assert.deepEqual(loaded.sketch, sketch);
    assert.equal(loaded.blocked, false);
    assert.equal(parseSnapshot(legacy, SYNC_KEYS).device, 'legacy');
  } finally { await rm(root, { recursive: true, force: true }); }
});
