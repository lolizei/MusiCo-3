/** Synth-based genre sketches and bounded, explicit math modulation. No eval. */
export const GENRES = [
  { id: 'brazilian-phonk', name: 'Brazilian phonk', bpm: 150, bass: 'c2 ~ c2 eb2 ~ c2 g1 ~', kick: '0 ~ ~ 0 ~ ~ 0 ~', snare: '~ ~ 0 ~ ~ ~ 0 ~', sound: 'square', shape: 0.25 },
  { id: 'hardstyle', name: 'Hardstyle', bpm: 150, bass: 'c2*4', kick: '0*4', snare: '~ 0 ~ 0', sound: 'sawtooth', shape: 0.35 },
  { id: 'dubstep', name: 'Dubstep', bpm: 140, bass: 'c2 ~ c2 ~ eb2 ~ g1 ~', kick: '0 ~ ~ ~ 0 ~ ~ 0', snare: '~ ~ 0 ~', sound: 'sawtooth', shape: 0.2 },
  { id: 'reggaeton', name: 'Reggaeton', bpm: 96, bass: 'c2 ~ ~ c2 ~ g1 ~ ~', kick: '0 ~ ~ ~ 0 ~ ~ ~', snare: '~ ~ ~ 0 ~ ~ 0 ~', sound: 'sine', shape: 0 },
  { id: 'gabber', name: 'Gabber', bpm: 185, bass: 'c2*4', kick: '0*4', snare: '~ 0 ~ 0', sound: 'square', shape: 0.4 },
  { id: 'darksynth', name: 'Darksynth', bpm: 110, bass: 'c2 c3 eb2 g2 c2 c3 bb1 g2', kick: '0*4', snare: '~ 0 ~ 0', sound: 'sawtooth', shape: 0.15 },
  { id: 'techno', name: 'Techno', bpm: 130, bass: 'c2 ~ c2 ~ c2 ~ eb2 ~', kick: '0*4', snare: '~ 0 ~ 0', sound: 'sawtooth', shape: 0.2 },
  { id: 'drum-and-bass', name: 'Drum & bass', bpm: 174, bass: 'c2 ~ ~ c2 ~ eb2 ~ g1', kick: '0 ~ ~ ~ ~ ~ 0 ~', snare: '~ ~ 0 ~ ~ ~ 0 ~', sound: 'sine', shape: 0.15 },
  { id: 'hard-bounce', name: 'Hard bounce', bpm: 150, bass: '~ c2 ~ c2 ~ c2 ~ eb2', kick: '0*4', snare: '~ 0 ~ 0', sound: 'square', shape: 0.25 },
  { id: 'drift-phonk', name: 'Drift phonk', bpm: 160, bass: 'c2 ~ c2 ~ eb2 ~ bb1 ~', kick: '0 ~ ~ 0 ~ ~ 0 ~', snare: '~ ~ 0 ~ ~ ~ 0 ~', sound: 'sine', shape: 0.2 },
] as const;
export type Curve = 'sine' | 'triangle' | 'saw' | 'square' | 'decay' | 'draw';
export const SOUNDS = ['sine', 'triangle', 'square', 'sawtooth'] as const;
export const DRAW_POINTS = 16;
export type Target = 'filter' | 'volume' | 'pan';
export interface SoundMath { genre: string; bpm: number; curve: Curve; rate: number; target: Target; low: number; high: number; drawn: number[]; sound: typeof SOUNDS[number]; shape: number; attack: number; decay: number; release: number; gain: number }
export const CURVES: Curve[] = ['sine', 'triangle', 'saw', 'square', 'decay', 'draw'];
export const RANGES: Record<Target, [number, number]> = { filter: [80, 4000], volume: [0, 0.2], pan: [0, 1] };
export const initialMath = (): SoundMath => ({ genre: 'dubstep', bpm: 140, curve: 'sine', rate: 2, target: 'filter', low: 150, high: 1800, drawn: Array.from({ length: DRAW_POINTS }, (_, i) => curveValue('sine', i / DRAW_POINTS)), sound: 'sawtooth', shape: 0.2, attack: 0.005, decay: 0.15, release: 0.05, gain: 0.1 });
export function validateMath(input: SoundMath): SoundMath {
  const finite = (n: number, min: number, max: number) => Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : min;
  const target: Target = input.target in RANGES && Object.hasOwn(RANGES, input.target) ? input.target : 'filter';
  const [min, max] = RANGES[target];
  const low = finite(input.low, min, max);
  return { genre: GENRES.some(g => g.id === input.genre) ? input.genre : 'dubstep', bpm: finite(input.bpm, 60, 200), curve: CURVES.includes(input.curve) ? input.curve : 'sine', rate: finite(input.rate, 0.25, 8), target, low, high: finite(input.high, low, max), drawn: normalizeDrawn(input.drawn), sound: SOUNDS.includes(input.sound) ? input.sound : 'sawtooth', shape: finite(input.shape, 0, 0.5), attack: finite(input.attack, 0.001, 0.5), decay: finite(input.decay, 0.01, 1), release: finite(input.release, 0.01, 1), gain: finite(input.gain, 0, 0.2) };
}
export function normalizeDrawn(points: readonly number[] = []): number[] {
  return Array.from({ length: DRAW_POINTS }, (_, i) => Number.isFinite(points[i]) ? Math.round(Math.max(0, Math.min(1, points[i])) * 1000) / 1000 : 0.5);
}
/** Fill skipped handles when the pointer moves quickly across the graph. */
export function drawSegment(points: readonly number[], from: number, to: number, value: number): number[] {
  const result = normalizeDrawn(points);
  const a = Math.max(0, Math.min(DRAW_POINTS - 1, Math.round(from)));
  const b = Math.max(0, Math.min(DRAW_POINTS - 1, Math.round(to)));
  if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(value)) return result;
  const end = Math.round(Math.max(0, Math.min(1, value)) * 1000) / 1000;
  const start = result[a];
  for (let i = Math.min(a, b); i <= Math.max(a, b); i++) result[i] = a === b ? end : Math.round((start + (end - start) * (i - a) / (b - a)) * 1000) / 1000;
  return result;
}
/** Identical normalized curve used by the generated Strudel signal callback. */
export function curveExpression(curve: Curve, points?: readonly number[]): string {
  switch (curve) {
    case 'sine': return '(0.5 - 0.5 * Math.cos(2 * Math.PI * x))';
    case 'triangle': return '(1 - Math.abs(2 * (x % 1) - 1))';
    case 'saw': return '(x % 1)';
    case 'square': return '((x % 1) < 0.5 ? 0 : 1)';
    case 'decay': return 'Math.exp(-8 * (x % 1))';
    case 'draw': return `(() => { const p = ${JSON.stringify(normalizeDrawn(points))}; const u = (x - Math.floor(x)) * p.length; const i = Math.floor(u); return p[i] + (p[(i + 1) % p.length] - p[i]) * (u - i); })()`;
  }
}
export function curveValue(curve: Curve, x: number, points?: readonly number[]): number {
  const phase = x - Math.floor(x);
  switch (curve) {
    case 'sine': return 0.5 - 0.5 * Math.cos(2 * Math.PI * x);
    case 'triangle': return 1 - Math.abs(2 * phase - 1);
    case 'saw': return phase;
    case 'square': return phase < 0.5 ? 0 : 1;
    case 'decay': return Math.exp(-8 * phase);
    case 'draw': { const p = normalizeDrawn(points), u = phase * p.length, i = Math.floor(u); return p[i] + (p[(i + 1) % p.length] - p[i]) * (u - i); }
  }
}
export function mathValue(config: SoundMath, cycle: number): number {
  const c = validateMath(config);
  return c.low + (c.high - c.low) * curveValue(c.curve, cycle * c.rate, c.drawn);
}
export function generateMathCode(config: SoundMath): string {
  const c = validateMath(config), g = GENRES.find(g => g.id === c.genre)!;
  const control = c.target === 'filter' ? 'lpf' : c.target === 'volume' ? 'gain' : 'pan';
  const modulation = `signal(t => { const x = Number(t) * ${c.rate}; return ${c.low} + ${c.high - c.low} * ${curveExpression(c.curve, c.drawn)}; })`;
  return `// ${g.name}: original synth-based style sketch, not a song recreation.\n// Offline: synthesized kick/snare/hat, no external samples.\n// Math controls ${c.target}; x = cycles * ${c.rate}. Values sampled per bass event.\nsetcpm(${c.bpm}/4)\n\nstack(\n  n("${g.kick}").s("sine").freq(55).attack(0.001).decay(0.12).sustain(0).release(0.03).gain(0.18),\n  n("${g.snare}").s("white").hpf(1200).attack(0.001).decay(0.08).sustain(0).release(0.02).gain(0.05),\n  s("white*8").hpf(6500).attack(0.001).decay(0.015).sustain(0).release(0.01).gain(0.018),\n  note("${g.bass}").s("${c.sound}").attack(${c.attack}).decay(${c.decay}).sustain(0.15).release(${c.release})\n    .shape(${c.shape}).lpf(1200).gain(${c.gain}).${control}(${modulation})${g.id.includes('phonk') ? ',\n  note("c5 ~ eb5 ~ g5 eb5 ~ bb4").s("triangle").attack(0.001).decay(0.07).sustain(0).release(0.08).gain(0.06)' : ''}\n)\n`;
}
