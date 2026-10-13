import type { KeyValueStore } from '../projects/store';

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
export type DiscoveryEvent = { type: 'theme' | 'companion' | 'guide' | 'song' | 'recording' | 'export' | 'piano' | 'math' }
  | { type: 'sound' | 'snippet'; id: string }
  | { type: 'active'; ms: number };
const flag = (name: string) => (s: Discoveries) => Number(s.flags.includes(name));
export const BADGES = [
  { id: 'NEW_LOOK', title: 'A studio of your own', icon: '✧', description: 'Change your theme.', goal: 1, value: flag('theme'), encouragement: 'Your studio, your colours.' },
  { id: 'TERMINAL_FRIEND', title: 'New studio buddy', icon: '♡', description: 'Change your terminal ASCII companion.', goal: 1, value: flag('companion'), encouragement: 'A little company for your next experiment.' },
  { id: 'GUIDE', title: 'Curious cat', icon: '?', description: 'Open HELP or choose a guide lesson.', goal: 1, value: flag('guide'), encouragement: 'Every question is a good place to start.' },
  { id: 'FIRST_SONG', title: 'Hello, music!', icon: '♪', description: 'Save a nonempty project and successfully RUN that same code.', goal: 1, value: flag('song'), encouragement: 'You made something worth coming back to.' },
  { id: 'FIRST_RECORDING', title: 'Caught on tape', icon: '●', description: 'Finish a recording containing audio frames.', goal: 1, value: flag('recording'), encouragement: 'A moment of music, kept.' },
  { id: 'FIRST_EXPORT', title: 'Take it with you', icon: '↗', description: 'Export a recording as WAV or FLAC.', goal: 1, value: flag('export'), encouragement: 'Your music is ready to travel.' },
  { id: 'PIANO', title: 'Draw a melody', icon: '♬', description: 'Create a nonempty piano-roll sketch and successfully RUN it.', goal: 1, value: flag('piano'), encouragement: 'A few notes can become a whole idea.' },
  { id: 'MATH', title: 'Shape explorer', icon: '~', description: 'Successfully preview a Sound Math style.', goal: 1, value: flag('math'), encouragement: 'Keep bending those curves.' },
  ...[3, 5, 9].map(goal => ({ id: `SOUNDS_${goal}`, title: goal === 9 ? 'Starter sound safari' : `${goal} new voices`, icon: '♫', description: `Trigger ${goal} different starter sounds in Strudel.`, goal, value: (s: Discoveries) => s.sounds.length, encouragement: 'Same notes, a whole new character.' })),
  ...[5, 20].map(goal => ({ id: `SNIPPETS_${goal}`, title: `${goal} little experiments`, icon: '+', description: `Preview ${goal} different built-in snippets for at least two seconds.`, goal, value: (s: Discoveries) => s.snippets.length, encouragement: 'Borrow an idea. Make it your own.' })),
  ...[1, 10, 50].map(hours => ({ id: `HOURS_${hours}`, title: hours === 1 ? 'Finding your rhythm' : `${hours} hours of curiosity`, icon: '◷', description: `Spend ${hours} active hours exploring. No deadline.`, goal: hours * 3_600_000, value: (s: Discoveries) => s.activeMs, encouragement: 'Every experiment counts—even the strange ones.' })),
];
const flagNames = ['theme', 'companion', 'guide', 'song', 'recording', 'export', 'piano', 'math'];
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
