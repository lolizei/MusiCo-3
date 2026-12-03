import { AppSelect } from '../ui/AppSelect';
import { useId, useMemo, useState, useSyncExternalStore } from 'react';
import type { PluginContributions, PluginSettingSpec, PluginSettingValue } from '../plugin-api';
import type { Settings } from '../settings/settings';
import { pluginHost, type PluginRecord } from './host';
import { withPrefs } from './preferences';
import { autoStartPatch } from './autoStart';

const subscribe = (listener: () => void) => pluginHost.subscribe(listener);
const revision = () => pluginHost.version();

const FIELD_LABEL: Record<keyof PluginContributions, string> = {
  engines: 'music engine', themes: 'theme', snippets: 'snippet pack', views: 'Playback view', companions: 'ASCII companion', commands: 'terminal command',
};
const CAPABILITY: Record<string, string> = {
  'audio-output': 'makes sound',
  'audio-analysis': 'reads the output level/spectrum (no recording)',
  'editor-read': 'reads the code in the editor',
  network: 'may download samples or files',
};
type Filter = 'all' | 'on' | 'off' | 'errors' | 'builtin' | 'experimental';
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'all' }, { id: 'on', label: 'on' }, { id: 'off', label: 'off' }, { id: 'errors', label: 'errors' }, { id: 'builtin', label: 'built-in' }, { id: 'experimental', label: 'experimental' },
];
const STATE_TAG: Record<PluginRecord['state'], string> = { active: '[ ON ]', disabled: '[OFF ]', failed: '[ERR ]' };

const summary = (record: PluginRecord) => Object.entries(record.contributes)
  .map(([field, ids]) => `${ids!.length} ${FIELD_LABEL[field as keyof PluginContributions]}${ids!.length === 1 ? '' : 's'}`).join(' · ');

function matches(record: PluginRecord, query: string, filter: Filter): boolean {
  if (filter === 'on' && record.state !== 'active') return false;
  if (filter === 'off' && record.state !== 'disabled') return false;
  if (filter === 'errors' && record.state !== 'failed' && !record.failures) return false;
  if (filter === 'builtin' && !record.builtin) return false;
  if (filter === 'experimental' && !record.manifest.experimental) return false;
  const m = record.manifest;
  const haystack = [m.name, m.id, m.description ?? '', m.author, ...m.kinds, ...m.capabilities, ...Object.values(record.contributes).flat()].join(' ').toLowerCase();
  return query.toLowerCase().trim().split(/\s+/).filter(Boolean).every(term => haystack.includes(term));
}

/** Settings → Plugins: see, switch, configure and recover every installed plugin. */
export function PluginManager({ settings, onUpdate }: { settings: Settings; onUpdate(patch: Partial<Settings>): void }) {
  useSyncExternalStore(subscribe, revision);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const autoStart = settings.plugins?.autoStart !== false;
  const all = pluginHost.list();
  const visible = useMemo(() => all.filter(r => matches(r, query, filter)), [all, query, filter]);
  const persist = () => {
    const prefs = pluginHost.exportPreferences();
    onUpdate({ plugins: withPrefs(settings.plugins, { enabled: prefs.enabled, settings: prefs.settings }) });
  };
  const toggle = (record: PluginRecord) => {
    const id = record.manifest.id;
    if (record.state === 'active') { pluginHost.disable(id); persist(); setNotice(`${record.manifest.name} is off.`); return; }
    pluginHost.enable(id);
    const prefs = pluginHost.exportPreferences(), now = pluginHost.get(id);
    const started = autoStart && now ? autoStartPatch(now, settings) : { patch: {}, started: [] };
    // One settings update: the on/off choice and anything auto-start shows.
    onUpdate({ ...started.patch, plugins: withPrefs(settings.plugins, { enabled: prefs.enabled, settings: prefs.settings }) });
    setNotice(now?.state !== 'active' ? `${record.manifest.name} could not start; see its error below.`
      : started.started.length ? `${record.manifest.name} is on. Auto-start: ${started.started.join('; ')}.` : `${record.manifest.name} is on.${autoStart ? ' It has nothing to show right away; its additions are ready where they belong.' : ''}`);
  };
  const counts = { on: all.filter(r => r.state === 'active').length, off: all.filter(r => r.state === 'disabled').length, failed: all.filter(r => r.state === 'failed').length };

  return <div className="plugin-manager">
    <p>Plugins add themes, snippets, Playback views, companions, terminal commands and engines. They are part of this build: nothing is downloaded. Built-in plugins stay on.</p>
    <p className="plugin-safety">Looking around here changes nothing. A plugin switches on only when you press its [turn on] button; choose its name to see details and settings.</p>
    <p role="status" className="plugin-counts">{all.length} installed · {counts.on} on · {counts.off} off{counts.failed ? ` · ${counts.failed} with errors` : ''}</p>
    <label className="plugin-autostart"><input type="checkbox" checked={autoStart} onChange={e => onUpdate({ plugins: withPrefs(settings.plugins, { autoStart: e.target.checked ? undefined : false }) })} /> Auto-start when I turn a plugin on <small className="plugin-help">Applies its theme, shows its Playback view, selects its companion or opens the guide on its snippets. Never plays sound, never runs on app start.</small></label>
    {notice && <p role="status" className="plugin-notice">{notice}</p>}
    <div className="plugin-tools">
      <label>Find a plugin <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="name, kind or capability" /></label>
      <label>Show <AppSelect label="Plugin filter" value={filter} onValueChange={value => setFilter(value as Filter)}>{FILTERS.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}</AppSelect></label>
    </div>
    <ul className="plugin-list" aria-label="Installed plugins">
      {visible.map(record => <PluginRow key={record.manifest.id} record={record} expanded={open === record.manifest.id}
        onExpand={() => setOpen(open === record.manifest.id ? null : record.manifest.id)} onToggle={() => toggle(record)} onSettingsChange={persist} />)}
      {!visible.length && <li className="plugin-empty">No plugin matches. Clear the search or choose “all”.</li>}
    </ul>
  </div>;
}

function PluginRow({ record, expanded, onExpand, onToggle, onSettingsChange }: { record: PluginRecord; expanded: boolean; onExpand(): void; onToggle(): void; onSettingsChange(): void }) {
  const id = useId();
  const m = record.manifest;
  const on = record.state === 'active';
  const settingCount = Object.keys(record.settings).length;
  return <li className={`plugin-row plugin-${record.state}`} data-testid={`plugin-${m.id}`}>
    <div className="plugin-head">
      <span className="plugin-state" aria-hidden="true">{STATE_TAG[record.state]}</span>
      <button type="button" className="tbtn plugin-name" aria-expanded={expanded} aria-controls={id} onClick={onExpand}>
        {m.name}{m.experimental ? ' · experimental' : ''}{record.builtin ? ' · built-in' : ''}
      </button>
      <span className="plugin-summary">
        {m.description && <span className="plugin-description">{m.description}</span>}
        <span className="visually-hidden">{on ? 'on' : record.state === 'failed' ? 'error' : 'off'}</span>
        <span>{summary(record)}{settingCount ? ` · ${settingCount} setting${settingCount === 1 ? '' : 's'}` : ''}</span>
      </span>
      {record.builtin
        ? <span className="plugin-locked">always on</span>
        : <button type="button" className="tbtn plugin-switch" aria-pressed={on} aria-label={`${m.name}: ${on ? 'on' : 'off'}`} onClick={onToggle}>[{on ? 'turn off' : record.state === 'failed' ? 'retry' : 'turn on'}]</button>}
    </div>
    {record.state === 'failed' && <p className="plugin-error" role="alert">Switched off after an error: {record.error ?? 'unknown error'}. Its themes, views, commands and engines were removed and its engines stopped. {record.builtin ? '' : 'Retry turns it on again from a clean start.'}</p>}
    {expanded && <div id={id} className="plugin-details">
      <dl>
        <dt>ID</dt><dd><code>{m.id}</code></dd>
        <dt>Version</dt><dd>{m.version} (plugin API {m.apiVersion})</dd>
        <dt>Author</dt><dd>{m.author}</dd>
        <dt>License</dt><dd>{m.license}</dd>
        {m.description && <><dt>About</dt><dd>{m.description}</dd></>}
        <dt>State</dt><dd>{on ? 'on' : record.state === 'failed' ? 'error' : 'off'}{record.failures ? ` · failed ${record.failures}× this session` : ''}</dd>
        <dt>Declares</dt><dd>{m.capabilities.length ? m.capabilities.map(c => CAPABILITY[c] ?? c).join('; ') : 'no capabilities'} <small className="plugin-help">A description checked when it installs, not a sandbox.</small></dd>
        <dt>Plugin code</dt><dd>{record.dataOnly
          ? <>none — loaded as data only{record.contributes.snippets ? <>. Its snippets are music code: they play only when you preview or RUN them, so read them first.</> : null}</>
          : 'yes — trusted code compiled into this build, running with the app’s full access'}</dd>
        <dt>Adds</dt><dd><ul className="plugin-adds">{Object.entries(record.contributes).map(([field, ids]) => <li key={field}>{FIELD_LABEL[field as keyof PluginContributions]}: {ids!.join(', ')}</li>)}</ul></dd>
      </dl>
      <PluginSettingsForm record={record} onChange={onSettingsChange} />
    </div>}
  </li>;
}

function PluginSettingsForm({ record, onChange }: { record: PluginRecord; onChange(): void }) {
  const entries = Object.entries(record.settings);
  if (!entries.length) return null;
  const values = pluginHost.settingValues(record.manifest.id);
  const set = (key: string, value: PluginSettingValue) => { pluginHost.setSetting(record.manifest.id, key, value); onChange(); };
  return <fieldset className="settings-group plugin-settings"><legend>Plugin settings</legend>
    {entries.map(([key, spec]) => <SettingControl key={key} name={key} spec={spec} value={values[key]} onChange={value => set(key, value)} />)}
    <button type="button" className="tbtn" onClick={() => { pluginHost.resetSettings(record.manifest.id); onChange(); }}>[ reset to defaults ]</button>
    {record.state !== 'active' && <p className="hint">Changes apply when the plugin is on.</p>}
  </fieldset>;
}

function SettingControl({ name, spec, value, onChange }: { name: string; spec: PluginSettingSpec; value: PluginSettingValue; onChange(value: PluginSettingValue): void }) {
  const help = spec.help ? <small className="plugin-help">{spec.help}</small> : null;
  if (spec.type === 'toggle') return <label data-setting={name}><input type="checkbox" checked={value === true} onChange={e => onChange(e.target.checked)} /> {spec.label}{help}</label>;
  if (spec.type === 'choice') return <label data-setting={name}>{spec.label} <AppSelect label={spec.label} value={String(value)} onValueChange={value => onChange(value)}>{spec.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</AppSelect>{help}</label>;
  return <label data-setting={name}>{spec.label} <input type="range" min={spec.min} max={spec.max} step={spec.step} value={Number(value)} onChange={e => onChange(Number(e.target.value))} /> <output>{value}</output>{help}</label>;
}
