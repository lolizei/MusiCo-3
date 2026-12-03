import definitions from './achievement-definitions.json' with { type: 'json' };

const starterSounds = new Set(['sine', 'triangle', 'square', 'sawtooth', 'piano', 'bd', 'sd', 'hh', 'cp']);
const strings = value => Array.isArray(value) ? [...new Set(value.filter(x => typeof x === 'string' && x.length > 0 && x.length <= 128))].slice(0, 256) : [];

// Revalidate persisted progress in the main process. IPC never accepts unlock IDs.
function readProgress(text) {
  if (text === null) return null;
  if (typeof text !== 'string' || Buffer.byteLength(text) > 2 * 1024 * 1024) throw new Error('Invalid discovery save.');
  const state = JSON.parse(text);
  if (!state || state.version !== 1 || !state.unlocked || typeof state.unlocked !== 'object') throw new Error('Invalid discovery save.');
  return state;
}

function valueFor(state, badge) {
  return badge.kind === 'flag' ? Number(strings(state.flags).includes(badge.flag))
    : badge.kind === 'sounds' ? strings(state.sounds).filter(s => starterSounds.has(s)).length
    : badge.kind === 'snippets' ? strings(state.snippets).length
    : Number.isFinite(state.activeMs) ? Math.max(0, Math.min(state.activeMs, 1_000_000_000)) : 0;
}

export function earnedAchievementIds(text) {
  const state = readProgress(text);
  if (!state) return [];
  return definitions.filter(badge => {
    const stamp = state.unlocked[badge.id];
    if (!Number.isFinite(stamp) || stamp <= 0) return false;
    const value = valueFor(state, badge);
    return value >= badge.goal;
  }).map(badge => badge.id);
}

export function discoveryStats(text) {
  const state = readProgress(text);
  if (!state) return {};
  return Object.fromEntries(definitions.map(badge => [badge.stat, Math.floor(valueFor(state, badge) / (badge.kind === 'activeMs' ? 1000 : 1))]));
}

export async function syncAchievements(saves, steam) {
  try {
    if (!steam.status().available) throw new Error('Steam is unavailable. Your saved progress is safe; retry after restarting through Steam.');
    const text = await saves.discoveries();
    const ids = earnedAchievementIds(text);
    steam.submitAchievements(ids, discoveryStats(text));
    return { accepted: ids, error: null };
  } catch (error) { return { accepted: [], error: error instanceof Error ? error.message : String(error) }; }
}
