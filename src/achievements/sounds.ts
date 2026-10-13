import { STARTER_SOUNDS } from './model';

/** Count scheduled starter sounds, never code text, rests, or zero-gain events. */
export function starterSound(hap: unknown): string | null {
  if (!hap || typeof hap !== 'object' || !('value' in hap) || !hap.value || typeof hap.value !== 'object') return null;
  const value = hap.value;
  if ('gain' in value && typeof value.gain === 'number' && value.gain <= 0) return null;
  if (!('s' in value) || typeof value.s !== 'string') return null;
  return STARTER_SOUNDS.some(s => s === value.s) ? value.s : null;
}
