import test from 'node:test';
import assert from 'node:assert/strict';
import '../../src/plugins/kinds';
import { sanitizePluginPrefs, withPrefs, EMPTY_PLUGIN_PREFS } from '../../src/plugins/preferences';
import { sanitizeSettings, DEFAULT_SETTINGS } from '../../src/settings/settings';
import { PluginHost } from '../../src/plugins/host';
import { ContributionRegistry } from '../../src/plugins/registry';
import type { PluginDefinition } from '../../src/plugin-api';

test('malformed plugin preferences are dropped or cleaned, never thrown', () => {
  for (const raw of [null, 7, 'x', [], { enabled: 'yes' }, { favorites: 3 }, {}]) assert.equal(sanitizePluginPrefs(raw), undefined, JSON.stringify(raw));
  const cleaned = sanitizePluginPrefs({
    enabled: { 'ok.plugin': true, 'BAD ID': true, 'also.ok': 'yes', ['x'.repeat(80)]: true },
    settings: { 'ok.plugin': { speed: 'fast', '1bad': 1, nested: { a: 1 }, big: 'y'.repeat(100), n: Infinity }, 'ok.empty': {} },
    favorites: { views: ['retro-bars', 'retro-bars', 5, ''], snippets: new Array(500).fill(0).map((_, i) => `s${i}`) },
    extra: 'ignored',
  })!;
  assert.deepEqual(cleaned.enabled, { 'ok.plugin': true });
  assert.deepEqual(cleaned.settings, { 'ok.plugin': { speed: 'fast' } });
  assert.deepEqual(cleaned.favorites.views, ['retro-bars']);
  assert.equal(cleaned.favorites.snippets.length, 200, 'favorites are capped');
});

test('settings without plugin choices are unchanged; unrelated settings survive bad plugin data', () => {
  const base = { ...DEFAULT_SETTINGS, themeId: 'amber', fontSize: 18 };
  const clean = sanitizeSettings(base);
  assert.equal('plugins' in clean, false, 'no plugins field when there are no choices');
  assert.deepEqual(sanitizeSettings({ ...base, plugins: { enabled: 'garbage' } }), clean, 'bad plugin data is ignored, the rest is kept');
  assert.equal(sanitizeSettings({ ...base, plugins: { enabled: { 'a.b': false } } }).themeId, 'amber');
  assert.equal(withPrefs(undefined, { favorites: { views: [], snippets: [] } }), undefined, 'emptied preferences disappear again');
  assert.deepEqual(withPrefs(undefined, { enabled: { 'a.b': true } }), { ...EMPTY_PLUGIN_PREFS, enabled: { 'a.b': true } });
});

test('preferences for removed plugins and unknown settings are harmless', () => {
  const host = new PluginHost();
  const themes = new ContributionRegistry<{ id: string }>('theme', t => t.id);
  host.defineKind<{ id: string }, { id: string }>({ kind: 'theme', field: 'themes', registry: themes, prepare: v => ({ ...v }) });
  host.usePreferences({ enabled: { 'gone.plugin': true, 'a.kept': false }, settings: { 'gone.plugin': { x: 1 }, 'a.kept': { nope: true } } });
  const def = { manifest: { id: 'a.kept', name: 'Kept', version: '1.0.0', apiVersion: '1.0', kinds: ['theme'], capabilities: [], author: 't', license: 'MIT' }, contributes: { themes: [{ id: 't' }] } } as unknown as PluginDefinition;
  assert.equal(host.install(def), true, 'an API 1.0 plugin installs on the 1.1 host');
  assert.equal(host.get('a.kept')?.state, 'disabled', 'the saved choice applies');
  assert.equal(host.get('gone.plugin'), undefined);
  assert.deepEqual(host.exportPreferences().enabled, { 'gone.plugin': true, 'a.kept': false }, 'choices for absent plugins are kept (they apply if the plugin returns)');
  assert.deepEqual(host.exportPreferences().settings, {}, 'unknown setting keys are not carried forward');
});

test('plugin auto-start defaults on, is stored only when switched off, and only shows appearance and panels', async () => {
  const { sanitizePluginPrefs, withPrefs } = await import('../../src/plugins/preferences');
  const { autoStartPatch } = await import('../../src/plugins/autoStart');
  const { DEFAULT_SETTINGS } = await import('../../src/settings/settings');
  assert.equal(withPrefs(undefined, { autoStart: undefined }), undefined);
  assert.deepEqual(withPrefs(undefined, { autoStart: false })?.autoStart, false);
  assert.equal(sanitizePluginPrefs({ autoStart: false })?.autoStart, false);
  assert.equal(sanitizePluginPrefs({ autoStart: 'yes' }), undefined);
  const record = (contributes: Record<string, string[]>, state = 'active') => ({ state, contributes } as never);
  const view = autoStartPatch(record({ views: ['fire'], engines: ['x'], commands: ['y'] }), DEFAULT_SETTINGS);
  assert.deepEqual(Object.keys(view.patch).sort(), ['audioVisualizer', 'playbackView', 'workspace']);
  assert.equal(view.patch.playbackView, 'fire');
  const editorOnly = autoStartPatch(record({ views: ['fire'] }), { ...DEFAULT_SETTINGS, editorOnly: true });
  assert.equal(editorOnly.patch.editorOnlyExtras?.view, 'fire'); assert.equal(editorOnly.patch.playbackView, undefined);
  assert.deepEqual(autoStartPatch(record({ views: ['fire'] }, 'failed'), DEFAULT_SETTINGS).patch, {});
  assert.deepEqual(autoStartPatch(record({ themes: ['no-such-theme'], views: ['nope'] }), DEFAULT_SETTINGS).patch, {});
  assert.equal(autoStartPatch(record({ snippets: ['a'] }), DEFAULT_SETTINGS).patch.guideOpen, true);
});
