import type { PluginCapability, PluginContext, PluginContributions, PluginDefinition, PluginKind, PluginManifest, PluginSettingValue, PluginSettingsSchema } from '../plugin-api';
import { validateManifest } from './manifest';
import type { ContributionRegistry } from './registry';
import { changedValues, settingValue, settingValues, validateSettingsSchema } from './settings';

/** How one extension kind validates, registers and withdraws contributions. */
export interface KindAdapter<C = unknown, Item = unknown> {
  kind: PluginKind;
  field: keyof PluginContributions;
  registry: ContributionRegistry<Item>;
  /** Validate and convert a contribution. Throw with a message for the plugin author. */
  prepare(contribution: C, plugin: PluginRecord): Item;
  /** Capabilities this kind always needs. */
  requires?: PluginCapability[];
  /** Release live resources (e.g. stop an engine) before an item is withdrawn. */
  withdraw?(item: Item): void;
}

/** active: contributions live · disabled: switched off (by the user or by default) · failed: withdrawn after an error. */
export type PluginState = 'active' | 'disabled' | 'failed';
export interface PluginRecord {
  manifest: PluginManifest;
  builtin: boolean;
  state: PluginState;
  /** Last error message, kept after a retry fails or until a retry succeeds. */
  error?: string;
  /** How many times this plugin has failed in this session. */
  failures: number;
  /** IDs this plugin contributes, per contribution field (from its definition). */
  contributes: Partial<Record<keyof PluginContributions, string[]>>;
  settings: PluginSettingsSchema;
  /**
   * How the plugin is consumed, not just what it declares: only theme, snippet
   * pack or companion contributions, no lifecycle hooks or settings, and no
   * function anywhere in its contribution data — so installing it runs no
   * plugin code. Snippet code inside is still music code the user may run;
   * it is never executed automatically.
   */
  dataOnly: boolean;
  /** Present while active; lifecycle hooks receive it. */
  context?: PluginContext;
}
export interface PluginIssue { plugin: string; message: string }

/** What the app persists about plugins (inside settings, no new storage key). */
export interface PluginPreferences {
  /** Explicit user choice per plugin id; absent = the plugin's default (experimental → off). */
  enabled: Record<string, boolean>;
  settings: Record<string, Record<string, PluginSettingValue>>;
}

const DATA_FIELDS = new Set(['themes', 'snippets', 'companions']);
const hasFunction = (value: unknown, depth = 0): boolean => typeof value === 'function' || (depth < 6 && !!value && typeof value === 'object' && Object.values(value).some(v => hasFunction(v, depth + 1)));
/** True when a plugin is plain data: no lifecycle hooks, no settings, data kinds only, no functions. */
export const isDataOnly = (definition: PluginDefinition) =>
  !definition.init && !definition.activate && !definition.deactivate && !definition.dispose && !definition.settings
  && Object.keys(definition.contributes ?? {}).every(field => DATA_FIELDS.has(field)) && !hasFunction(definition.contributes);

const contributionIds = (contributes: PluginContributions | undefined) => Object.fromEntries(
  Object.entries(contributes ?? {}).map(([field, list]) => [field, Array.isArray(list) ? list.map((item: Record<string, unknown>) => String(item?.id ?? item?.name ?? item?.label ?? '?')) : []]),
) as PluginRecord['contributes'];

/**
 * Installs trusted, compiled-in plugins. Each plugin is isolated: a throwing
 * lifecycle hook or contribution withdraws only that plugin's contributions,
 * stops its engines and runs its cleanup. Non-built-in plugins can be switched
 * off and on again; each activation is a fresh, all-or-nothing install with a
 * new context, so nothing from a previous activation leaks into the next.
 * This is fault isolation for trusted code, not a security sandbox.
 */
export class PluginHost {
  private readonly kinds = new Map<PluginKind, KindAdapter<any, any>>();
  private readonly records = new Map<string, PluginRecord>();
  private readonly definitions = new Map<string, PluginDefinition>();
  private readonly disposers = new Map<string, (() => void)[]>();
  private readonly settingsListeners = new Map<string, Set<(values: Record<string, PluginSettingValue>) => void>>();
  private readonly values = new Map<string, Record<string, PluginSettingValue>>();
  private readonly listeners = new Set<() => void>();
  /** Bumped on every activation, so late async errors from an old activation are ignored. */
  private readonly generations = new Map<string, number>();
  private preferences: PluginPreferences = { enabled: {}, settings: {} };
  private revision = 0;
  readonly issues: PluginIssue[] = [];

  defineKind<C, Item>(adapter: KindAdapter<C, Item>): void {
    if (this.kinds.has(adapter.kind)) throw new Error(`Plugin kind "${adapter.kind}" is already defined.`);
    this.kinds.set(adapter.kind, adapter);
  }

  list(): PluginRecord[] { return [...this.records.values()]; }
  get(id: string): PluginRecord | undefined { return this.records.get(id); }
  version(): number { return this.revision; }
  subscribe(listener: () => void): () => void { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; }

  /** Preferences loaded from settings, applied to plugins installed afterwards. */
  usePreferences(preferences: PluginPreferences): void {
    this.preferences = { enabled: { ...preferences.enabled }, settings: { ...preferences.settings } };
  }
  /** Current preferences to persist (only non-default settings are kept). */
  exportPreferences(): PluginPreferences {
    const settings: PluginPreferences['settings'] = {};
    for (const [id, values] of this.values) {
      const record = this.records.get(id);
      const changed = record ? changedValues(record.settings, values) : values;
      if (Object.keys(changed).length) settings[id] = changed;
    }
    return { enabled: { ...this.preferences.enabled }, settings };
  }

  /**
   * Register a plugin and activate it unless it is switched off (by the user's
   * saved choice, or because it is experimental). Returns false if rejected.
   */
  install(definition: PluginDefinition, options: { builtin?: boolean; enabled?: boolean } = {}): boolean {
    let manifest: PluginManifest, settings: PluginSettingsSchema;
    const label = typeof definition?.manifest?.id === 'string' ? definition.manifest.id : '(unnamed plugin)';
    try {
      manifest = validateManifest(definition?.manifest);
      settings = validateSettingsSchema(definition?.settings);
      if (Object.keys(settings).length && Number(manifest.apiVersion.split('.')[1]) < 1) throw new Error('Plugin settings need "apiVersion": "1.1" in plugin.json.');
    } catch (error) { return this.reject(label, error); }
    if (this.records.has(manifest.id)) return this.reject(manifest.id, new Error('A plugin with this id is already installed.'));
    const record: PluginRecord = { manifest, builtin: options.builtin === true, state: 'disabled', failures: 0, contributes: contributionIds(definition.contributes), settings, dataOnly: isDataOnly(definition) };
    // Validate contributions now, so a broken plugin is reported even while switched off.
    try { this.prepare(definition, record); } catch (error) { return this.reject(manifest.id, error); }
    this.records.set(manifest.id, record);
    this.definitions.set(manifest.id, definition);
    this.values.set(manifest.id, settingValues(settings, this.preferences.settings[manifest.id]));
    const wanted = record.builtin || (options.enabled ?? this.preferences.enabled[manifest.id] ?? !manifest.experimental);
    if (!wanted) { this.changed(); return true; }
    return this.activate(manifest.id);
  }

  /** Switch a disabled or failed plugin on (a retry for failed ones). */
  enable(id: string): boolean {
    const record = this.records.get(id);
    if (!record || record.state === 'active') return record?.state === 'active';
    this.preferences.enabled[id] = true;
    return this.activate(id);
  }

  /** Switch a plugin off and remember it. Built-in plugins stay on. */
  disable(id: string): boolean {
    const record = this.records.get(id);
    if (!record || record.builtin) return false;
    this.preferences.enabled[id] = false;
    if (record.state === 'active') this.deactivate(id, 'disabled');
    else this.changed();
    return true;
  }

  /** Error isolation entry point: withdraw a plugin after it threw at runtime. */
  fail(id: string, error: unknown): void {
    const record = this.records.get(id);
    if (!record || record.state !== 'active') return;
    this.issues.push({ plugin: id, message: message(error) });
    record.failures++;
    this.deactivate(id, 'failed', message(error));
  }

  /** Withdraw contributions (stopping engines), then run deactivate, cleanups and dispose — once per activation. */
  deactivate(id: string, state: Exclude<PluginState, 'active'> = 'disabled', error?: string): void {
    const record = this.records.get(id), definition = this.definitions.get(id);
    if (!record || !definition || record.state !== 'active') return;
    record.state = state;
    if (error) record.error = error;
    this.withdrawAll(id);
    const context = record.context!;
    safely(() => definition.deactivate?.(context));
    this.cleanup(id, definition, context);
    record.context = undefined;
    this.changed();
  }

  // ---- settings -------------------------------------------------------------

  settingValues(id: string): Record<string, PluginSettingValue> { return { ...(this.values.get(id) ?? {}) }; }

  setSetting(id: string, key: string, value: unknown): boolean {
    const record = this.records.get(id), spec = record?.settings[key];
    if (!record || !spec) return false;
    const values = { ...(this.values.get(id) ?? {}), [key]: settingValue(spec, value) };
    this.values.set(id, values);
    this.notifySettings(id, values);
    return true;
  }

  resetSettings(id: string): void {
    const record = this.records.get(id);
    if (!record) return;
    const values = settingValues(record.settings, undefined);
    this.values.set(id, values);
    this.notifySettings(id, values);
  }

  // ---- internals ------------------------------------------------------------

  private prepare(definition: PluginDefinition, record: PluginRecord) {
    const prepared: { adapter: KindAdapter<any, any>; items: unknown[] }[] = [];
    const contributes = definition.contributes ?? {};
    const manifest = record.manifest;
    for (const field of Object.keys(contributes) as (keyof PluginContributions)[]) {
      const adapter = [...this.kinds.values()].find(a => a.field === field);
      if (!adapter) throw new Error(`"${field}" contributions are not supported by this build.`);
      if (!manifest.kinds.includes(adapter.kind)) throw new Error(`Contributes ${field} but "kinds" does not declare "${adapter.kind}".`);
      const list = contributes[field];
      if (!Array.isArray(list) || !list.length) throw new Error(`"${field}" must be a non-empty array.`);
      for (const capability of adapter.requires ?? []) if (!manifest.capabilities.includes(capability)) throw new Error(`${adapter.kind} contributions need the "${capability}" capability in plugin.json.`);
      prepared.push({ adapter, items: list.map((item: unknown, index: number) => {
        try { return adapter.prepare(item, record); }
        catch (error) { throw new Error(`${field}[${index}]: ${message(error)}`); }
      }) });
    }
    for (const kind of manifest.kinds) if (!prepared.some(p => p.adapter.kind === kind)) throw new Error(`Declares kind "${kind}" but contributes none.`);
    return prepared;
  }

  private activate(id: string): boolean {
    const record = this.records.get(id)!, definition = this.definitions.get(id)!;
    const generation = (this.generations.get(id) ?? 0) + 1;
    this.generations.set(id, generation);
    let prepared: ReturnType<PluginHost['prepare']>;
    try { prepared = this.prepare(definition, record); }
    catch (error) { return this.failInactive(id, error); }
    this.disposers.set(id, []);
    this.settingsListeners.set(id, new Set());
    const context: PluginContext = {
      pluginId: id,
      log: (level, text) => { if (level !== 'info') this.issues.push({ plugin: id, message: String(text).slice(0, 500) }); },
      onDispose: cleanup => { this.disposers.get(id)?.push(cleanup); },
      settings: {
        get: <T extends PluginSettingValue>(key: string) => this.values.get(id)?.[key] as T,
        values: () => ({ ...(this.values.get(id) ?? {}) }),
        onChange: listener => { this.settingsListeners.get(id)?.add(listener); return () => { this.settingsListeners.get(id)?.delete(listener); }; },
      },
    };
    record.context = context;
    try {
      this.watch(id, generation, definition.init?.(context));
      const registered: KindAdapter<any, any>[] = [];
      try {
        for (const { adapter, items } of prepared) { adapter.registry.add(id, items); registered.push(adapter); }
      } catch (error) {
        for (const adapter of registered) adapter.registry.remove(id);
        throw error;
      }
      record.state = 'active';
      this.watch(id, generation, definition.activate?.(context));
    } catch (error) {
      if (record.state === 'active') this.fail(id, error);
      else this.failInactive(id, error);
      return false;
    }
    record.error = undefined;
    this.changed();
    return true;
  }

  /** init or prepare threw: nothing is registered; run this activation's cleanup. */
  private failInactive(id: string, error: unknown): false {
    const record = this.records.get(id)!, definition = this.definitions.get(id)!;
    this.issues.push({ plugin: id, message: message(error) });
    record.failures++;
    record.state = 'failed';
    record.error = message(error);
    this.withdrawAll(id);
    if (record.context) this.cleanup(id, definition, record.context);
    record.context = undefined;
    this.changed();
    return false;
  }

  private withdrawAll(id: string): void {
    for (const adapter of this.kinds.values()) {
      for (const item of adapter.registry.items.filter(item => adapter.registry.owner(adapter.registry.idOf(item)) === id)) {
        try { adapter.withdraw?.(item); } catch { /* keep withdrawing the rest */ }
      }
      adapter.registry.remove(id);
    }
  }

  private cleanup(id: string, definition: PluginDefinition, context: PluginContext): void {
    for (const cleanup of this.disposers.get(id)?.splice(0) ?? []) safely(cleanup);
    this.settingsListeners.get(id)?.clear();
    safely(() => definition.dispose?.(context));
  }

  private notifySettings(id: string, values: Record<string, PluginSettingValue>): void {
    for (const listener of [...(this.settingsListeners.get(id) ?? [])]) safely(() => listener({ ...values }));
    this.changed();
  }

  /**
   * Hooks are typed as synchronous, but a plugin may still return a promise.
   * A later rejection withdraws that plugin, unless it was switched off or
   * re-activated since (stale rejections are ignored).
   */
  private watch(id: string, generation: number, result: unknown): void {
    if (result && typeof (result as PromiseLike<unknown>).then === 'function') {
      (result as PromiseLike<unknown>).then(undefined, error => { if (this.generations.get(id) === generation) this.fail(id, error); });
    }
  }

  private reject(id: string, error: unknown): false {
    this.issues.push({ plugin: id, message: message(error) });
    return false;
  }

  private changed(): void {
    this.revision++;
    for (const listener of this.listeners) listener();
  }
}

const message = (error: unknown) => error instanceof Error ? error.message : String(error);
const safely = (fn: () => unknown) => {
  try {
    const result = fn();
    // An async cleanup that rejects must not surface as an unhandled rejection.
    if (result && typeof (result as PromiseLike<unknown>).then === 'function') (result as PromiseLike<unknown>).then(undefined, () => {});
  } catch { /* cleanup must not stop other cleanup */ }
};

/** The application's host. Kind modules define their kinds on it at import. */
export const pluginHost = new PluginHost();
export const PLUGIN_ISSUES = pluginHost.issues;
