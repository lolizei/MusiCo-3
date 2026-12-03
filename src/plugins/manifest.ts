import { PLUGIN_API_VERSION, PLUGIN_CAPABILITIES, PLUGIN_KINDS, type PluginManifest } from '../plugin-api';

const FIELDS = ['id', 'name', 'version', 'apiVersion', 'kinds', 'capabilities', 'author', 'license', 'description', 'experimental'] as const;
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)+$/;
const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?$/;
const API = /^(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const text = (value: unknown, max: number) => typeof value === 'string' && value.trim().length > 0 && value.length <= max && !/[\u0000-\u001f]/.test(value);

/** "1.0" plugins run on a "1.x" host with x >= 0; a different major never runs. */
export function apiCompatible(pluginApi: string, hostApi = PLUGIN_API_VERSION): boolean {
  const [pm, pn] = pluginApi.split('.').map(Number), [hm, hn] = hostApi.split('.').map(Number);
  return pm === hm && pn <= hn;
}

/**
 * Validate a plugin.json value. Returns every problem found (empty = valid),
 * worded for the developer who wrote the file.
 */
export function manifestErrors(raw: unknown, hostApi = PLUGIN_API_VERSION): string[] {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return ['plugin.json must contain one JSON object.'];
  const m = raw as Record<string, unknown>;
  const errors: string[] = [];
  for (const key of Object.keys(m)) if (!(FIELDS as readonly string[]).includes(key)) errors.push(`Unknown field "${key}". Allowed: ${FIELDS.join(', ')}.`);
  if (typeof m.id !== 'string' || m.id.length > 64 || !ID.test(m.id)) errors.push('"id" must be lowercase reverse-DNS style with at least one dot, e.g. "io.github.you.my-plugin" (max 64 characters).');
  if (!text(m.name, 60)) errors.push('"name" must be 1–60 printable characters.');
  if (typeof m.version !== 'string' || !SEMVER.test(m.version)) errors.push('"version" must be semantic, e.g. "1.0.0".');
  if (typeof m.apiVersion !== 'string' || !API.test(m.apiVersion)) errors.push(`"apiVersion" must be "MAJOR.MINOR", e.g. "${hostApi}".`);
  else if (!apiCompatible(m.apiVersion, hostApi)) errors.push(`"apiVersion" ${m.apiVersion} is not supported by this build (plugin API ${hostApi}).`);
  if (!Array.isArray(m.kinds) || !m.kinds.length) errors.push(`"kinds" must list at least one of: ${PLUGIN_KINDS.join(', ')}.`);
  else {
    for (const kind of m.kinds) if (!(PLUGIN_KINDS as readonly unknown[]).includes(kind)) errors.push(`Unknown kind "${String(kind)}". Use: ${PLUGIN_KINDS.join(', ')}.`);
    if (new Set(m.kinds).size !== m.kinds.length) errors.push('"kinds" lists a kind twice.');
  }
  if (!Array.isArray(m.capabilities)) errors.push(`"capabilities" must be an array (may be empty) of: ${PLUGIN_CAPABILITIES.join(', ')}.`);
  else for (const capability of m.capabilities) if (!(PLUGIN_CAPABILITIES as readonly unknown[]).includes(capability)) errors.push(`Unknown capability "${String(capability)}". Use: ${PLUGIN_CAPABILITIES.join(', ')}.`);
  if (!text(m.author, 120)) errors.push('"author" is required.');
  if (!text(m.license, 120)) errors.push('"license" is required (an SPDX expression such as "AGPL-3.0-or-later" or "MIT").');
  if (m.description !== undefined && !text(m.description, 500)) errors.push('"description" must be 1–500 printable characters when present.');
  if (m.experimental !== undefined && typeof m.experimental !== 'boolean') errors.push('"experimental" must be true or false when present.');
  if (m.experimental !== undefined && typeof m.apiVersion === 'string' && API.test(m.apiVersion) && apiCompatible(m.apiVersion, hostApi) && Number(m.apiVersion.split('.')[1]) < 1) errors.push('"experimental" needs "apiVersion": "1.1".');
  return errors;
}

export function validateManifest(raw: unknown, hostApi = PLUGIN_API_VERSION): PluginManifest {
  const errors = manifestErrors(raw, hostApi);
  if (errors.length) throw new Error(errors.join(' '));
  const m = raw as PluginManifest;
  return { ...m, kinds: [...m.kinds], capabilities: [...m.capabilities] };
}
