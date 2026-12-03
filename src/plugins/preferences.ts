import type { PluginSettingValue } from '../plugin-api';

/**
 * What the app remembers about plugins, stored as an optional `plugins` field
 * of the existing `beatexe.settings.v1` record (no new storage key, no change
 * to the native snapshot format). Absent when empty, so settings written by
 * Next stay identical to the original's until the user changes a plugin choice.
 */
export interface PluginPrefs {
  /** Explicit on/off choice per plugin id. */
  enabled: Record<string, boolean>;
  /** Non-default setting values per plugin id. */
  settings: Record<string, Record<string, PluginSettingValue>>;
  /** Favorite contributions, in the order they were starred. */
  favorites: { views: string[]; snippets: string[] };
  /** false turns off plugin auto-start (showing what a plugin adds when it is turned on). Absent = on. */
  autoStart?: false;
}

const ID = /^[a-z0-9][a-z0-9.-]{0,63}$/;
const MAX = 200;
const isValue = (v: unknown): v is PluginSettingValue => typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v)) || (typeof v === 'string' && v.length <= 40);
const list = (value: unknown, max: number) => Array.isArray(value) ? [...new Set(value.filter((v): v is string => typeof v === 'string' && v.length > 0 && v.length <= 80))].slice(0, max) : [];

export const EMPTY_PLUGIN_PREFS: PluginPrefs = { enabled: {}, settings: {}, favorites: { views: [], snippets: [] } };

/** Untrusted stored value → valid preferences (setting values are re-checked per plugin schema later). */
export function sanitizePluginPrefs(raw: unknown): PluginPrefs | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const r = raw as Partial<Record<keyof PluginPrefs, unknown>>;
  const enabled: PluginPrefs['enabled'] = {};
  if (r.enabled && typeof r.enabled === 'object') for (const [id, on] of Object.entries(r.enabled).slice(0, MAX)) if (ID.test(id) && typeof on === 'boolean') enabled[id] = on;
  const settings: PluginPrefs['settings'] = {};
  if (r.settings && typeof r.settings === 'object') for (const [id, values] of Object.entries(r.settings).slice(0, MAX)) {
    if (!ID.test(id) || !values || typeof values !== 'object') continue;
    const clean = Object.fromEntries(Object.entries(values).slice(0, 12).filter(([key, v]) => /^[a-zA-Z][a-zA-Z0-9]{0,31}$/.test(key) && isValue(v))) as Record<string, PluginSettingValue>;
    if (Object.keys(clean).length) settings[id] = clean;
  }
  const f = (r.favorites && typeof r.favorites === 'object' ? r.favorites : {}) as Record<string, unknown>;
  const prefs: PluginPrefs = { enabled, settings, favorites: { views: list(f.views, 40), snippets: list(f.snippets, MAX) } };
  if (r.autoStart === false) prefs.autoStart = false;
  return isEmpty(prefs) ? undefined : prefs;
}

export const isEmpty = (p: PluginPrefs) => p.autoStart !== false && !Object.keys(p.enabled).length && !Object.keys(p.settings).length && !p.favorites.views.length && !p.favorites.snippets.length;
export const withPrefs = (current: PluginPrefs | undefined, patch: Partial<PluginPrefs>): PluginPrefs | undefined => {
  const next = { ...(current ?? EMPTY_PLUGIN_PREFS), ...patch };
  if (next.autoStart !== false) delete next.autoStart;
  return isEmpty(next) ? undefined : next;
};
