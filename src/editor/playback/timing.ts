export type SoundFamily = 'kick' | 'snare' | 'hat' | 'bass' | 'synth';
export interface PlaybackToken { from: number; to: number; start: number; end: number; intensity?: number; family?: SoundFamily }
export interface PlaybackFrame { time: number; revision: number; source: string; tokens: readonly PlaybackToken[] }
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object';

/** Cycle positions are not AudioContext seconds. The scheduler supplies the
 * absolute onset; translate the whole arc's duration using the current cps. */
export function hapTokens(hap: unknown, cps: number, target: number, length: number): PlaybackToken[] {
  if (!object(hap) || !object(hap.context) || !object(hap.whole) || !Array.isArray(hap.context.locations) || !Number.isFinite(target) || !Number.isFinite(cps) || cps <= 0) return [];
  const duration = (Number(hap.whole.end) - Number(hap.whole.begin)) / cps;
  if (!Number.isFinite(duration) || duration <= 0) return [];
  const result: PlaybackToken[] = [];
  const value = object(hap.value) ? hap.value : null;
  const sound = typeof value?.s === 'string' ? value.s.toLowerCase() : '';
  const namedOctave=typeof value?.note==='string' ? /^[a-g](?:#|b)?(-?\d+)$/i.exec(value.note)?.[1] : undefined;
  const lowNote=Number(value?.freq)<180 || Number(value?.note)<48 || (namedOctave!==undefined && Number(namedOctave)<3);
  const family: SoundFamily = /^(bd|kick)/.test(sound) ? 'kick' : /^(sd|sn|cp|clap)/.test(sound) ? 'snare' : /^(hh|oh|hat)/.test(sound) ? 'hat' : lowNote ? 'bass' : 'synth';
  const gain = Number(value?.gain ?? 1) * Number(value?.velocity ?? 1);
  const metadata = value ? { family, intensity: Number.isFinite(gain) ? Math.max(0, Math.min(1, gain)) : 1 } : {};
  for (const loc of hap.context.locations.slice(0, 64)) {
    const [from, to] = Array.isArray(loc) ? loc : object(loc) ? [loc.start, loc.end] : [];
    if (typeof from !== 'number' || typeof to !== 'number') continue;
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to <= from || to > length) continue;
    result.push({ from, to, start: target, end: target + duration, ...metadata });
  }
  return result;
}
