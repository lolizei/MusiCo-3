import type { KeyValueStore } from '../projects/store';
import definitions from '../../desktop/achievement-definitions.json';

export const REWARDS_KEY = 'beatexe.discoveries.v1';
// A fixed collection: imported sounds never make completion a moving target.
export const STARTER_SOUNDS = ['sine', 'triangle', 'square', 'sawtooth', 'piano', 'bd', 'sd', 'hh', 'cp'] as const;
export interface Discoveries {
  version: 1;
  flags: string[];
  sounds: string[];
  snippets: string[];
  activeMs: number;
  unlocked: Record<string, number>;
  celebrations: boolean;
}
export type DiscoveryEvent = { type: 'theme' | 'companion' | 'guide' | 'song' | 'recording' | 'export' | 'piano' | 'math' | 'returnProject' | 'mathSong' | 'zdj' }
  | { type: 'sound' | 'snippet'; id: string }
  | { type: 'active'; ms: number };
export const BADGES = definitions.map(badge => ({ ...badge, value: (s: Discoveries) =>
  badge.kind === 'flag' ? Number(s.flags.includes(badge.flag ?? ''))
    : badge.kind === 'sounds' ? s.sounds.length
    : badge.kind === 'snippets' ? s.snippets.length : s.activeMs,
}));
const flagNames = ['theme', 'companion', 'guide', 'song', 'recording', 'export', 'piano', 'math', 'returnProject', 'mathSong', 'zdj'];
export const emptyDiscoveries = (): Discoveries => ({ version: 1, flags: [], sounds: [], snippets: [], activeMs: 0, unlocked: {}, celebrations: true });
const object = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const strings = (v: unknown) => Array.isArray(v) ? [...new Set(v.filter((s): s is string => typeof s === 'string' && s.length > 0 && s.length <= 128))].slice(0, 256) : [];
export function loadDiscoveries(kv: KeyValueStore): Discoveries {
  try {
    const raw: unknown = JSON.parse(kv.getItem(REWARDS_KEY) ?? 'null');
    if (!object(raw) || raw.version !== 1) return emptyDiscoveries();
    const state = emptyDiscoveries();
    state.flags = strings(raw.flags).filter(s => flagNames.includes(s));
    state.sounds = strings(raw.sounds).filter(s => STARTER_SOUNDS.some(name => name === s));
    state.snippets = strings(raw.snippets);
    state.activeMs = typeof raw.activeMs === 'number' && Number.isFinite(raw.activeMs) ? Math.max(0, Math.min(raw.activeMs, 1_000_000_000)) : 0;
    state.celebrations = raw.celebrations !== false;
    if (object(raw.unlocked)) for (const badge of BADGES) {
      const time = raw.unlocked[badge.id];
      if (typeof time === 'number' && Number.isFinite(time) && time > 0 && badge.value(state) >= badge.goal) state.unlocked[badge.id] = time;
    }
    return state;
  } catch { return emptyDiscoveries(); }
}
export function discover(state: Discoveries, event: DiscoveryEvent, now: number): { state: Discoveries; earned: string[] } {
  const next: Discoveries = { ...state, flags: [...state.flags], sounds: [...state.sounds], snippets: [...state.snippets], unlocked: { ...state.unlocked } };
  if (event.type === 'active') {
    if (Number.isFinite(event.ms) && event.ms > 0) next.activeMs = Math.min(1_000_000_000, next.activeMs + Math.min(event.ms, 20_000));
  } else if (event.type === 'sound') {
    if (STARTER_SOUNDS.some(s => s === event.id) && !next.sounds.includes(event.id)) next.sounds.push(event.id);
  } else if (event.type === 'snippet') {
    if (event.id.length > 0 && event.id.length <= 128 && !next.snippets.includes(event.id) && next.snippets.length < 256) next.snippets.push(event.id);
  } else if (!next.flags.includes(event.type)) next.flags.push(event.type);
  const earned = BADGES.filter(b => next.unlocked[b.id] === undefined && b.value(next) >= b.goal).map(b => b.id);
  for (const id of earned) next.unlocked[id] = Number.isFinite(now) && now > 0 ? now : 1;
  return { state: next, earned };
}
export function saveDiscoveries(kv: KeyValueStore, state: Discoveries): boolean {
  try { kv.setItem(REWARDS_KEY, JSON.stringify(state)); return true; } catch { return false; }
}
/** Sleep, background windows and idle sessions earn no active time. */
export function activeElapsed(elapsed: number, sinceInput: number, visible: boolean, focused: boolean): number {
  return visible && focused && sinceInput >= 0 && sinceInput < 120_000 && elapsed > 0 && elapsed <= 20_000 ? elapsed : 0;
}
