/**
 * Piano Roll sketch, format 2: several octaves, 1–8 bars, note IDs for
 * selection. Format 1 drafts (`beatexe.piano.v1`, one octave, one bar) are
 * read and converted; the v1 key itself is never rewritten.
 */
import { DRUMS, PIANO_KEY, SOUNDS, validateRoll } from './model';
import type { PianoSnapshot } from './events';
import type { KeyValueStore } from '../../projects/store';

export const SKETCH_KEY = 'beatexe.piano.v2';
/** C1–C7: the pitch rows the editor shows. */
export const LOWEST = 24, HIGHEST = 96;
export const STEPS_PER_BAR = 16;
export const BAR_CHOICES = [1, 2, 4, 8] as const;
export const MAX_NOTES = 512;
export const SNAPS = [
  { steps: 1, label: '1/16' }, { steps: 2, label: '1/8' }, { steps: 4, label: '1/4 (beat)' }, { steps: 8, label: '1/2' }, { steps: 16, label: '1 bar' },
] as const;
export type Drum = typeof DRUMS[number];
export type Sound = typeof SOUNDS[number];
export const DRUM_LABELS: Record<Drum, string> = { bd: 'Kick', sd: 'Snare', hh: 'Hi-hat', cp: 'Clap' };

export interface SketchNote { id: number; midi: number; start: number; length: number }
/** Where the sketch last wrote code, so it can update that tab only while it is unedited. */
export interface SketchLink { projectId: string; code: string }
export interface Sketch { version: 2; bpm: number; bars: number; sound: Sound; notes: SketchNote[]; drums: Record<Drum, number[]>; link?: SketchLink }

const integer = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
export const totalSteps = (sketch: Pick<Sketch, 'bars'>) => sketch.bars * STEPS_PER_BAR;
const emptyDrums = (): Record<Drum, number[]> => ({ bd: [], sd: [], hh: [], cp: [] });
export function emptySketch(): Sketch { return { version: 2, bpm: 90, bars: 1, sound: 'triangle', notes: [], drums: emptyDrums() }; }
const nextId = (notes: readonly SketchNote[]) => notes.reduce((max, n) => Math.max(max, n.id), 0) + 1;
const overlaps = (a: Pick<SketchNote, 'midi' | 'start' | 'length'>, b: Pick<SketchNote, 'midi' | 'start' | 'length'>) =>
  a.midi === b.midi && a.start < b.start + b.length && b.start < a.start + a.length;

/** Format 1 → 2: same pitches (octave + row), same steps, drums unchanged. */
export function fromV1(value: unknown): Sketch {
  const roll = validateRoll(value);
  return {
    version: 2, bpm: roll.bpm, bars: 1, sound: roll.sound, drums: { ...roll.drums },
    notes: roll.notes.map((n, i) => ({ id: i + 1, midi: (roll.octave + 1) * 12 + n.pitch, start: n.start, length: n.length })),
  };
}

export function validateSketch(value: unknown): Sketch {
  if (!value || typeof value !== 'object') throw new Error('Invalid piano sketch');
  const v = value as Record<string, unknown>;
  if (v.version !== 2 || !integer(v.bpm, 40, 200) || !BAR_CHOICES.includes(v.bars as 1) || !SOUNDS.includes(v.sound as Sound) || !Array.isArray(v.notes) || v.notes.length > MAX_NOTES) throw new Error('Invalid piano sketch');
  const steps = (v.bars as number) * STEPS_PER_BAR;
  const notes: SketchNote[] = v.notes.map((n: unknown, i) => {
    if (!n || typeof n !== 'object') throw new Error('Invalid note');
    const r = n as Record<string, unknown>;
    if (!integer(r.midi, LOWEST, HIGHEST) || !integer(r.start, 0, steps - 1) || !integer(r.length, 1, steps - (r.start as number))) throw new Error('Invalid note');
    return { id: i + 1, midi: r.midi, start: r.start, length: r.length };
  });
  for (const n of notes) if (notes.some(o => o !== n && overlaps(o, n))) throw new Error('Overlapping notes');
  if (!v.drums || typeof v.drums !== 'object') throw new Error('Invalid drums');
  const raw = v.drums as Record<string, unknown>, drums = emptyDrums();
  for (const id of DRUMS) {
    const list = raw[id];
    if (!Array.isArray(list) || list.length > steps || !list.every(s => integer(s, 0, steps - 1)) || new Set(list).size !== list.length) throw new Error('Invalid drum steps');
    drums[id] = [...list].sort((a, b) => a - b);
  }
  const sketch: Sketch = { version: 2, bpm: v.bpm as number, bars: v.bars as number, sound: v.sound as Sound, notes, drums };
  const link = v.link as Record<string, unknown> | undefined;
  if (link && typeof link.projectId === 'string' && link.projectId.length <= 200 && typeof link.code === 'string' && link.code.length <= 200_000) sketch.link = { projectId: link.projectId, code: link.code };
  return sketch;
}

/** Stored form: note IDs are positional and rebuilt on load. */
export const serializeSketch = (sketch: Sketch) => JSON.stringify({ ...sketch, notes: sketch.notes.map(({ midi, start, length }) => ({ midi, start, length })) });

export type LoadedSketch = { sketch: Sketch; blocked: boolean; migrated: boolean };
/** Reads format 2, else converts format 1. Unreadable drafts are kept untouched and the sketch is temporary. */
export function loadSketch(kv: KeyValueStore): LoadedSketch {
  try {
    const saved = kv.getItem(SKETCH_KEY);
    if (saved) return { sketch: validateSketch(JSON.parse(saved)), blocked: false, migrated: false };
    const old = kv.getItem(PIANO_KEY);
    return old ? { sketch: fromV1(JSON.parse(old)), blocked: false, migrated: true } : { sketch: emptySketch(), blocked: false, migrated: false };
  } catch {
    return { sketch: emptySketch(), blocked: true, migrated: false };
  }
}

/** Notes in `winners` keep their place; other notes they overlap on the same pitch are trimmed or removed. */
function settle(notes: SketchNote[], winners: ReadonlySet<number>): SketchNote[] {
  const fixed = notes.filter(n => winners.has(n.id));
  const result: SketchNote[] = [];
  for (const n of notes) {
    if (winners.has(n.id)) { result.push(n); continue; }
    const blocker = fixed.filter(f => overlaps(f, n)).sort((a, b) => a.start - b.start)[0];
    if (!blocker) result.push(n);
    else if (n.start < blocker.start) result.push({ ...n, length: blocker.start - n.start });
  }
  // Winners that overlap each other (e.g. a group moved onto itself): later IDs give way.
  return result.filter((n, i) => !result.some((o, j) => j < i && overlaps(o, n)));
}

export function addNote(sketch: Sketch, midi: number, start: number, length: number): { sketch: Sketch; id: number | null } {
  const steps = totalSteps(sketch);
  if (!integer(midi, LOWEST, HIGHEST) || !integer(start, 0, steps - 1) || !integer(length, 1, steps) || sketch.notes.length >= MAX_NOTES) return { sketch, id: null };
  const id = nextId(sketch.notes);
  const note = { id, midi, start, length: Math.min(length, steps - start) };
  return { sketch: { ...sketch, notes: settle([...sketch.notes, note], new Set([id])) }, id };
}

export function deleteNotes(sketch: Sketch, ids: Iterable<number>): Sketch {
  const remove = new Set(ids);
  return remove.size ? { ...sketch, notes: sketch.notes.filter(n => !remove.has(n.id)) } : sketch;
}

/** Moves a group together; the move is limited so every note stays on the grid. */
export function moveNotes(sketch: Sketch, ids: Iterable<number>, steps: number, semitones: number): Sketch {
  const group = new Set(ids), moving = sketch.notes.filter(n => group.has(n.id));
  if (!moving.length) return sketch;
  const total = totalSteps(sketch);
  const dt = Math.max(-Math.min(...moving.map(n => n.start)), Math.min(steps, total - Math.max(...moving.map(n => n.start + n.length))));
  const dp = Math.max(LOWEST - Math.min(...moving.map(n => n.midi)), Math.min(semitones, HIGHEST - Math.max(...moving.map(n => n.midi))));
  if (!dt && !dp) return sketch;
  return { ...sketch, notes: settle(sketch.notes.map(n => group.has(n.id) ? { ...n, start: n.start + dt, midi: n.midi + dp } : n), group) };
}

/** Changes length by `delta` steps (each note at least one step, never past the end). */
export function resizeNotes(sketch: Sketch, ids: Iterable<number>, delta: number): Sketch {
  const group = new Set(ids), total = totalSteps(sketch);
  if (!delta || !sketch.notes.some(n => group.has(n.id))) return sketch;
  return { ...sketch, notes: settle(sketch.notes.map(n => group.has(n.id) ? { ...n, length: Math.max(1, Math.min(total - n.start, n.length + delta)) } : n), group) };
}

/** Copies the group to right after itself; returns the copies' IDs (empty when there is no room). */
export function duplicateNotes(sketch: Sketch, ids: Iterable<number>): { sketch: Sketch; ids: number[] } {
  const group = new Set(ids), source = sketch.notes.filter(n => group.has(n.id));
  if (!source.length) return { sketch, ids: [] };
  const first = Math.min(...source.map(n => n.start)), span = Math.max(...source.map(n => n.start + n.length)) - first, total = totalSteps(sketch);
  let id = nextId(sketch.notes);
  const copies = source.filter(n => n.start + span < total).map(n => ({ ...n, id: id++, start: n.start + span, length: Math.min(n.length, total - n.start - span) }));
  if (!copies.length || sketch.notes.length + copies.length > MAX_NOTES) return { sketch, ids: [] };
  const copyIds = new Set(copies.map(c => c.id));
  return { sketch: { ...sketch, notes: settle([...sketch.notes, ...copies], copyIds) }, ids: [...copyIds] };
}

/** Changing length keeps every note and drum hit that still fits. */
export function setBars(sketch: Sketch, bars: number): Sketch {
  if (!BAR_CHOICES.includes(bars as 1)) return sketch;
  const total = bars * STEPS_PER_BAR;
  return {
    ...sketch, bars,
    notes: sketch.notes.filter(n => n.start < total).map(n => ({ ...n, length: Math.min(n.length, total - n.start) })),
    drums: Object.fromEntries(DRUMS.map(d => [d, sketch.drums[d].filter(s => s < total)])) as Record<Drum, number[]>,
  };
}
export const lostByBars = (sketch: Sketch, bars: number) => {
  const total = bars * STEPS_PER_BAR;
  return sketch.notes.filter(n => n.start >= total).length + DRUMS.reduce((sum, d) => sum + sketch.drums[d].filter(s => s >= total).length, 0);
};

export function toggleDrum(sketch: Sketch, drum: Drum, step: number): Sketch {
  if (!DRUMS.includes(drum) || !integer(step, 0, totalSteps(sketch) - 1)) return sketch;
  const on = sketch.drums[drum].includes(step);
  return { ...sketch, drums: { ...sketch.drums, [drum]: on ? sketch.drums[drum].filter(s => s !== step) : [...sketch.drums[drum], step].sort((a, b) => a - b) } };
}

export const noteAt = (sketch: Sketch, midi: number, step: number) => sketch.notes.find(n => n.midi === midi && step >= n.start && step < n.start + n.length);

/**
 * Pitched notes from the last successful playback (four cycles), rounded to
 * sixteenth steps. A pattern that repeats every 1 or 2 cycles is kept short.
 */
export function sketchFromSnapshot(snapshot: PianoSnapshot, base: Sketch): { sketch: Sketch; skipped: number } | null {
  const events = snapshot.notes.map(n => ({ midi: Math.round(n.midi), start: Math.round(n.start * STEPS_PER_BAR), end: Math.round(n.end * STEPS_PER_BAR) }))
    .map(n => ({ ...n, end: Math.max(n.start + 1, n.end) })).filter(n => n.start < 4 * STEPS_PER_BAR);
  if (!events.length) return null;
  const key = (list: typeof events) => list.map(n => `${n.midi}:${n.start}:${n.end}`).sort().join('|');
  const inBars = (from: number, bars: number) => events.filter(n => n.start >= from * STEPS_PER_BAR && n.start < (from + bars) * STEPS_PER_BAR)
    .map(n => ({ ...n, start: n.start - from * STEPS_PER_BAR, end: n.end - from * STEPS_PER_BAR }));
  let bars = 4;
  for (const candidate of [1, 2]) if ([...Array(4 / candidate).keys()].every(k => key(inBars(k * candidate, candidate)) === key(inBars(0, candidate)))) { bars = candidate; break; }
  const total = bars * STEPS_PER_BAR;
  let sketch: Sketch = { ...base, bars, notes: [], drums: emptyDrums(), link: base.link };
  let skipped = 0;
  for (const n of inBars(0, bars).sort((a, b) => a.start - b.start || a.midi - b.midi)) {
    if (n.midi < LOWEST || n.midi > HIGHEST || noteAt(sketch, n.midi, n.start)) { skipped++; continue; }
    const added = addNote(sketch, n.midi, n.start, Math.min(n.end, total) - n.start);
    if (added.id === null) skipped++; else sketch = added.sketch;
  }
  return { sketch, skipped };
}

const NAMES = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'];
export const midiName = (midi: number) => NAMES[midi % 12] + (Math.floor(midi / 12) - 1);
export const midiLabel = (midi: number) => midiName(midi).toUpperCase().replace('#', '♯');
export const isBlackKey = (midi: number) => [1, 3, 6, 8, 10].includes(midi % 12);

/**
 * Strudel code: notes that start and end together become one chord; chords
 * are packed into as few non-overlapping voices as possible. Every voice
 * spans the whole sketch, so rests keep absolute timing.
 */
export function generateSketchCode(input: Sketch): string {
  const sketch = validateSketch(JSON.parse(serializeSketch(input))), total = totalSteps(sketch), layers: string[] = [];
  const slow = sketch.bars > 1 ? `.slow(${sketch.bars})` : '';
  const chords = new Map<string, { start: number; length: number; midis: number[] }>();
  for (const n of sketch.notes) {
    const key = `${n.start}:${n.length}`;
    const chord = chords.get(key) ?? { start: n.start, length: n.length, midis: [] };
    chord.midis.push(n.midi); chords.set(key, chord);
  }
  const voices: { end: number; tokens: string[] }[] = [];
  for (const chord of [...chords.values()].sort((a, b) => a.start - b.start || b.length - a.length)) {
    let voice = voices.find(v => v.end <= chord.start);
    if (!voice) { voice = { end: 0, tokens: [] }; voices.push(voice); }
    if (chord.start > voice.end) voice.tokens.push(`~@${chord.start - voice.end}`);
    const names = chord.midis.sort((a, b) => a - b).map(midiName);
    voice.tokens.push(`${names.length > 1 ? `[${names.join(',')}]` : names[0]}@${chord.length}`);
    voice.end = chord.start + chord.length;
  }
  for (const v of voices) {
    if (v.end < total) v.tokens.push(`~@${total - v.end}`);
    layers.push(`note("${v.tokens.join(' ')}")${slow}.s("${sketch.sound}").gain(0.05).legato(0.9).attack(0.01).release(0.1)`);
  }
  for (const id of DRUMS) if (sketch.drums[id].length) layers.push(`s("${Array.from({ length: total }, (_, s) => sketch.drums[id].includes(s) ? id : '~').join(' ')}")${slow}.gain(${id === 'hh' ? '0.08' : '0.16'})`);
  if (!layers.length) return '';
  const size = sketch.bars === 1 ? '1 bar, 4 beats, 16 steps' : `${sketch.bars} bars, ${sketch.bars * 4} beats, ${total} steps`;
  return `${sketch.sound === 'piano' ? '// Piano: Salamander Grand Piano V3 by Alexander Holm (CC BY 3.0)\n// https://creativecommons.org/licenses/by/3.0/\n// https://archive.org/details/SalamanderGrandPianoV3\n' : ''}// Piano roll: ${size}. Press RUN to play.\n${Object.values(sketch.drums).some(d => d.length) ? '// Drum samples need internet on first use.\n' : ''}setcps(${sketch.bpm} / 60 / 4)\n\n$: stack(\n  ${layers.join(',\n  ')}\n)\n`;
}
