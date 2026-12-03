/** Format 1 sketches (one octave, one bar). Read for migration only; see sketch.ts for the current format. */
export const PIANO_KEY = 'beatexe.piano.v1';
export const SOUNDS = ['triangle', 'sine', 'sawtooth', 'square', 'piano'] as const;
export const DRUMS = ['bd', 'sd', 'hh', 'cp'] as const;
export interface RollNote { pitch: number; start: number; length: number }
export interface Roll { version: 1; bpm: number; octave: number; sound: typeof SOUNDS[number]; notes: RollNote[]; drums: Record<typeof DRUMS[number], number[]> }
export function emptyRoll(): Roll { return { version: 1, bpm: 90, octave: 4, sound: 'triangle', notes: [], drums: { bd: [], sd: [], hh: [], cp: [] } }; }
const integer = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
export function validateRoll(value: unknown): Roll {
  if (!value || typeof value !== 'object') throw new Error('Invalid piano sketch');
  const v = value as Record<string, unknown>;
  if (v.version !== 1 || !integer(v.bpm, 40, 200) || !integer(v.octave, 2, 6) || !SOUNDS.includes(v.sound as Roll['sound']) || !Array.isArray(v.notes) || v.notes.length > 208) throw new Error('Invalid piano sketch');
  const notes: RollNote[] = v.notes.map((n: unknown) => {
    if (!n || typeof n !== 'object') throw new Error('Invalid note');
    const r = n as Record<string, unknown>;
    if (!integer(r.pitch, 0, 12) || !integer(r.start, 0, 15) || !integer(r.length, 1, 16 - r.start)) throw new Error('Invalid note');
    return { pitch: r.pitch, start: r.start, length: r.length };
  });
  for (const n of notes) if (notes.some(other => other !== n && other.pitch === n.pitch && other.start < n.start + n.length && n.start < other.start + other.length)) throw new Error('Overlapping notes');
  if (!v.drums || typeof v.drums !== 'object') throw new Error('Invalid drums');
  const raw = v.drums as Record<string, unknown>;
  const drums = emptyRoll().drums;
  for (const id of DRUMS) {
    const steps = raw[id];
    if (!Array.isArray(steps) || steps.length > 16 || !steps.every(s => integer(s, 0, 15)) || new Set(steps).size !== steps.length) throw new Error('Invalid drum steps');
    drums[id] = [...steps].sort((a, b) => a - b);
  }
  return { version: 1, bpm: v.bpm, octave: v.octave, sound: v.sound as Roll['sound'], notes, drums };
}
