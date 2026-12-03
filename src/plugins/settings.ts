import type { PluginSettingSpec, PluginSettingValue, PluginSettingsSchema } from '../plugin-api';

const KEY = /^[a-zA-Z][a-zA-Z0-9]{0,31}$/;
const label = (value: unknown) => typeof value === 'string' && value.trim().length > 0 && value.length <= 60;
const MAX_SETTINGS = 12;

/** Check a plugin's settings schema; throws a message for the plugin author. */
export function validateSettingsSchema(schema: unknown): PluginSettingsSchema {
  if (schema === undefined) return {};
  if (!schema || typeof schema !== 'object' || Array.isArray(schema)) throw new Error('"settings" must be an object of named settings.');
  const entries = Object.entries(schema as Record<string, unknown>);
  if (entries.length > MAX_SETTINGS) throw new Error(`At most ${MAX_SETTINGS} settings per plugin.`);
  const out: PluginSettingsSchema = {};
  for (const [key, raw] of entries) {
    const spec = raw as Partial<PluginSettingSpec> & Record<string, unknown>;
    const where = `setting "${key}"`;
    if (!KEY.test(key)) throw new Error(`${where}: names are letters and digits, starting with a letter (max 32).`);
    if (!spec || typeof spec !== 'object' || !label(spec.label)) throw new Error(`${where}: needs a label (1–60 characters).`);
    if (spec.help !== undefined && (typeof spec.help !== 'string' || spec.help.length > 200)) throw new Error(`${where}: help must be text up to 200 characters.`);
    if (spec.type === 'toggle') {
      if (typeof spec.default !== 'boolean') throw new Error(`${where}: a toggle's default must be true or false.`);
    } else if (spec.type === 'choice') {
      const options = spec.options as unknown;
      if (!Array.isArray(options) || options.length < 2 || options.length > 12 || !options.every(o => o && typeof o === 'object' && typeof o.value === 'string' && o.value.length <= 40 && label(o.label))) throw new Error(`${where}: a choice needs 2–12 options of { value, label }.`);
      if (new Set(options.map(o => o.value)).size !== options.length) throw new Error(`${where}: option values must be unique.`);
      if (!options.some(o => o.value === spec.default)) throw new Error(`${where}: the default must be one of the option values.`);
    } else if (spec.type === 'range') {
      const { min, max, step } = spec as { min: unknown; max: unknown; step: unknown };
      if (![min, max, step, spec.default].every(n => typeof n === 'number' && Number.isFinite(n)) || (min as number) >= (max as number) || (step as number) <= 0) throw new Error(`${where}: a range needs finite min < max, a positive step and a numeric default.`);
      if ((spec.default as number) < (min as number) || (spec.default as number) > (max as number)) throw new Error(`${where}: the default must be between min and max.`);
    } else throw new Error(`${where}: type must be "toggle", "choice" or "range".`);
    out[key] = JSON.parse(JSON.stringify(spec)) as PluginSettingSpec;
  }
  return out;
}

/** One value checked against its spec; invalid input falls back to the default. */
export function settingValue(spec: PluginSettingSpec, value: unknown): PluginSettingValue {
  if (spec.type === 'toggle') return typeof value === 'boolean' ? value : spec.default;
  if (spec.type === 'choice') return typeof value === 'string' && spec.options.some(o => o.value === value) ? value : spec.default;
  if (typeof value !== 'number' || !Number.isFinite(value)) return spec.default;
  const stepped = spec.min + Math.round((value - spec.min) / spec.step) * spec.step;
  return Math.min(spec.max, Math.max(spec.min, Number(stepped.toFixed(6))));
}

/** Stored values (untrusted) → a complete, valid set for this schema. */
export function settingValues(schema: PluginSettingsSchema, stored: unknown): Record<string, PluginSettingValue> {
  const raw = stored && typeof stored === 'object' ? stored as Record<string, unknown> : {};
  return Object.fromEntries(Object.entries(schema).map(([key, spec]) => [key, settingValue(spec, raw[key])]));
}

/** Only values that differ from the default are worth persisting. */
export function changedValues(schema: PluginSettingsSchema, values: Record<string, PluginSettingValue>): Record<string, PluginSettingValue> {
  return Object.fromEntries(Object.entries(values).filter(([key, value]) => schema[key] && schema[key].default !== value));
}
