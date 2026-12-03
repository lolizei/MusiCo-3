import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyRoll, validateRoll } from '../../src/editor/piano/model';
import {
  addNote, deleteNotes, duplicateNotes, emptySketch, fromV1, generateSketchCode, loadSketch, lostByBars, midiName, moveNotes, resizeNotes, serializeSketch, setBars,
  sketchFromSnapshot, SKETCH_KEY, toggleDrum, validateSketch, HIGHEST, LOWEST, type Sketch,
} from '../../src/editor/piano/sketch';

const kv = (items: Record<string, string>) => ({
  data: { ...items } as Record<string, string>,
  getItem(k: string) { return this.data[k] ?? null; },
  setItem(k: string, v: string) { this.data[k] = v; },
  removeItem(k: string) { delete this.data[k]; },
});
const notes = (s: Sketch) => s.notes.map(({ midi, start, length }) => ({ midi, start, length }));

test('format 1 drafts migrate losslessly and the v1 key is left untouched', () => {
  const v1 = { ...emptyRoll(), bpm: 120, octave: 3, sound: 'sine' as const, notes: [{ pitch: 0, start: 0, length: 4 }, { pitch: 12, start: 8, length: 8 }], drums: { ...emptyRoll().drums, bd: [0, 8] } };
  const store = kv({ 'beatexe.piano.v1': JSON.stringify(v1) });
  const loaded = loadSketch(store);
  assert.equal(loaded.migrated, true); assert.equal(loaded.blocked, false);
  assert.deepEqual(notes(loaded.sketch), [{ midi: 48, start: 0, length: 4 }, { midi: 60, start: 8, length: 8 }]);
  assert.deepEqual(loaded.sketch.drums.bd, [0, 8]); assert.equal(loaded.sketch.bpm, 120); assert.equal(loaded.sketch.bars, 1);
  assert.equal(store.data['beatexe.piano.v1'], JSON.stringify(v1));
  // The migrated sketch plays the same pitches as the old generator (c3 / c4).
  const code = generateSketchCode(loaded.sketch);
  assert.match(code, /c3@4/); assert.match(code, /c4@8/); assert.match(code, /setcps\(120 \/ 60 \/ 4\)/);
});

test('format 2 wins over format 1; unreadable drafts are kept and the sketch is temporary', () => {
  const v2 = addNote(emptySketch(), 72, 2, 2).sketch;
  assert.deepEqual(notes(loadSketch(kv({ [SKETCH_KEY]: serializeSketch(v2), 'beatexe.piano.v1': JSON.stringify(emptyRoll()) })).sketch), [{ midi: 72, start: 2, length: 2 }]);
  const broken = kv({ [SKETCH_KEY]: '{broken' });
  assert.equal(loadSketch(broken).blocked, true); assert.equal(broken.data[SKETCH_KEY], '{broken');
  assert.equal(loadSketch(kv({ 'beatexe.piano.v1': '{"version":9}' })).blocked, true);
});

test('validation rejects injection, bad ranges, overlaps and duplicate drum steps', () => {
  const base = JSON.parse(serializeSketch(emptySketch()));
  for (const patch of [
    { sound: 'triangle"; hush()' }, { bpm: NaN }, { bars: 3 }, { version: 1 },
    { notes: [{ midi: LOWEST - 1, start: 0, length: 1 }] }, { notes: [{ midi: HIGHEST + 1, start: 0, length: 1 }] },
    { notes: [{ midi: 60, start: 15, length: 2 }] },
    { notes: [{ midi: 60, start: 0, length: 4 }, { midi: 60, start: 2, length: 1 }] },
    { drums: { ...base.drums, bd: [0, 0] } }, { drums: { ...base.drums, bd: [16] } },
  ]) assert.throws(() => validateSketch({ ...base, ...patch }), JSON.stringify(patch));
  assert.doesNotThrow(() => validateSketch({ ...base, bars: 2, notes: [{ midi: 60, start: 16, length: 16 }] }));
  assert.equal(validateRoll(JSON.parse(JSON.stringify(emptyRoll()))).version, 1);
  assert.equal(fromV1(emptyRoll()).version, 2);
});

test('adding a note trims or replaces overlapped notes on its pitch and keeps chords', () => {
  let s = addNote(emptySketch(), 60, 0, 8).sketch;
  s = addNote(s, 64, 0, 8).sketch;
  s = addNote(s, 60, 4, 4).sketch;
  assert.deepEqual(notes(s).sort((a, b) => a.midi - b.midi || a.start - b.start), [{ midi: 60, start: 0, length: 4 }, { midi: 60, start: 4, length: 4 }, { midi: 64, start: 0, length: 8 }]);
  assert.equal(addNote(emptySketch(), 60, 14, 8).sketch.notes[0].length, 2, 'truncated at the end');
  assert.equal(addNote(emptySketch(), 200, 0, 1).id, null);
});

test('move, resize, duplicate and delete keep notes on the grid', () => {
  const a = addNote(emptySketch(), 60, 0, 4), b = addNote(a.sketch, 64, 4, 4);
  let s = moveNotes(b.sketch, [a.id!, b.id!], -5, 0);
  assert.deepEqual(notes(s), [{ midi: 60, start: 0, length: 4 }, { midi: 64, start: 4, length: 4 }], 'cannot move before step 0');
  s = moveNotes(s, [a.id!, b.id!], 2, 12);
  assert.deepEqual(notes(s), [{ midi: 72, start: 2, length: 4 }, { midi: 76, start: 6, length: 4 }]);
  assert.equal(moveNotes(s, [a.id!], 0, 100).notes[0].midi, HIGHEST);
  s = resizeNotes(s, [b.id!], 100);
  assert.equal(s.notes.find(n => n.id === b.id)!.length, 10);
  assert.equal(resizeNotes(s, [a.id!], -50).notes.find(n => n.id === a.id)!.length, 1);
  const copy = duplicateNotes(addNote(emptySketch(), 60, 0, 4).sketch, [1]);
  assert.deepEqual(notes(copy.sketch), [{ midi: 60, start: 0, length: 4 }, { midi: 60, start: 4, length: 4 }]);
  assert.equal(copy.ids.length, 1);
  assert.equal(deleteNotes(copy.sketch, copy.ids).notes.length, 1);
  // A moved note replaces what it lands on.
  const c = addNote(addNote(emptySketch(), 60, 0, 2).sketch, 62, 0, 2);
  const landed = moveNotes(c.sketch, [c.id!], 0, -2);
  assert.deepEqual(landed.notes.map(n => n.id), [c.id]); assert.deepEqual(notes(landed), [{ midi: 60, start: 0, length: 2 }]);
});

test('bar changes keep what fits and report what would be lost', () => {
  let s = setBars(emptySketch(), 4);
  s = addNote(s, 60, 40, 8).sketch; s = addNote(s, 62, 4, 4).sketch; s = toggleDrum(s, 'bd', 50);
  assert.equal(lostByBars(s, 2), 2); assert.equal(lostByBars(s, 4), 0);
  const short = setBars(s, 2);
  assert.deepEqual(notes(short), [{ midi: 62, start: 4, length: 4 }]); assert.deepEqual(short.drums.bd, []);
});

test('code packs chords and voices, spans every bar and slows multi-bar sketches', () => {
  let s = emptySketch();
  for (const midi of [60, 64, 67]) s = addNote(s, midi, 0, 4).sketch;
  s = addNote(s, 72, 8, 8).sketch;
  s = toggleDrum(s, 'bd', 0); s = toggleDrum(s, 'bd', 8);
  const code = generateSketchCode(s);
  assert.match(code, /note\("\[c4,e4,g4\]@4 ~@4 c5@8"\)\.s\("triangle"\)/);
  assert.match(code, /s\("bd ~ ~ ~ ~ ~ ~ ~ bd ~ ~ ~ ~ ~ ~ ~"\)\.gain\(0\.16\)/);
  assert.match(code, /1 bar, 4 beats, 16 steps/);
  assert.equal(generateSketchCode(emptySketch()), '');
  let two = setBars(emptySketch(), 2);
  two = addNote(two, 61, 0, 2).sketch; two = addNote(two, 61, 30, 2).sketch; two = addNote(two, 63, 1, 2).sketch;
  const twoCode = generateSketchCode(two);
  assert.match(twoCode, /note\("c#4@2 ~@28 c#4@2"\)\.slow\(2\)/);
  assert.match(twoCode, /note\("~@1 d#4@2 ~@29"\)\.slow\(2\)/);
  assert.match(twoCode, /2 bars, 8 beats, 32 steps/);
  assert.equal(midiName(60), 'c4'); assert.equal(midiName(61), 'c#4'); assert.equal(midiName(24), 'c1');
});

test('playback snapshots import as quantized notes and detect a repeating bar', () => {
  const bar = [{ midi: 60, start: 0, end: 0.25, sound: 'tri' }, { midi: 67.2, start: 0.5, end: 0.76, sound: 'tri' }];
  const snapshot = { truncated: false, notes: [0, 1, 2, 3].flatMap(c => bar.map(n => ({ ...n, start: n.start + c, end: n.end + c }))) };
  const result = sketchFromSnapshot(snapshot, emptySketch())!;
  assert.equal(result.sketch.bars, 1);
  assert.deepEqual(notes(result.sketch), [{ midi: 60, start: 0, length: 4 }, { midi: 67, start: 8, length: 4 }]);
  const varied = sketchFromSnapshot({ truncated: false, notes: [{ midi: 60, start: 0, end: 1, sound: '' }, { midi: 10, start: 2, end: 3, sound: '' }] }, emptySketch())!;
  assert.equal(varied.sketch.bars, 4); assert.equal(varied.skipped, 1);
  assert.equal(sketchFromSnapshot({ truncated: false, notes: [] }, emptySketch()), null);
});
