import test from 'node:test';
import assert from 'node:assert/strict';
import type { PluginDefinition } from '../../src/plugin-api';
import { PluginHost } from '../../src/plugins/host';
import { ContributionRegistry } from '../../src/plugins/registry';

interface Item { id: string; stopped?: boolean }
function setup() {
  const host = new PluginHost();
  const themes = new ContributionRegistry<Item>('theme', item => item.id);
  const engines = new ContributionRegistry<Item>('engine', item => item.id);
  const stopped: string[] = [];
  host.defineKind<Item, Item>({ kind: 'theme', field: 'themes', registry: themes, prepare: value => { if (!value.id) throw new Error('needs id'); return { ...value }; } });
  host.defineKind<Item, Item>({ kind: 'engine', field: 'engines', registry: engines, requires: ['audio-output'], prepare: value => ({ ...value }), withdraw: item => { stopped.push(item.id); } });
  return { host, themes, engines, stopped };
}
const manifest = (id: string, kinds: string[], capabilities: string[] = []) => ({ id, name: id, version: '1.0.0', apiVersion: '1.0', kinds, capabilities, author: 'test', license: 'MIT' }) as PluginDefinition['manifest'];
const plugin = (id: string, contributes: object, hooks: Partial<PluginDefinition> = {}, kinds = ['theme'], capabilities: string[] = []) => ({ manifest: manifest(id, kinds, capabilities), contributes, ...hooks }) as PluginDefinition;

test('lifecycle runs init → register → activate, then deactivate → cleanup → dispose', () => {
  const { host, themes } = setup();
  const calls: string[] = [];
  const ok = host.install(plugin('a.one', { themes: [{ id: 'x' }] }, {
    init: ctx => { calls.push(`init:${themes.ids().join()}`); ctx.onDispose(() => calls.push('cleanup')); },
    activate: () => calls.push(`activate:${themes.ids().join()}`),
    deactivate: () => calls.push(`deactivate:${themes.ids().join()}`),
    dispose: () => calls.push('dispose'),
  }));
  assert.equal(ok, true);
  assert.equal(host.get('a.one')?.state, 'active');
  host.deactivate('a.one');
  assert.deepEqual(calls, ['init:', 'activate:x', 'deactivate:', 'cleanup', 'dispose']);
  assert.deepEqual(themes.ids(), []);
  assert.equal(host.get('a.one')?.state, 'disabled');
});

test('installation is all-or-nothing and rejections are reported, not thrown', () => {
  const { host, themes } = setup();
  assert.equal(host.install(plugin('a.bad', { themes: [{ id: 'ok' }, { id: '' }] })), false);
  assert.deepEqual(themes.ids(), []);
  assert.match(host.issues.at(-1)!.message, /themes\[1\]: needs id/);
  assert.equal(host.install(plugin('a.mismatch', { themes: [{ id: 'y' }] }, {}, ['theme', 'view'])), false);
  assert.match(host.issues.at(-1)!.message, /Declares kind "view" but contributes none/);
  assert.equal(host.install(plugin('a.undeclared', { engines: [{ id: 'e' }] }, {}, ['theme'])), false);
  assert.match(host.issues.at(-1)!.message, /does not declare "engine"/);
  assert.equal(host.install({ manifest: { id: 'BAD' }, contributes: {} } as unknown as PluginDefinition), false);
  assert.match(host.issues.at(-1)!.message, /reverse-DNS/);
});

test('duplicate ids never replace existing contributions or plugins', () => {
  const { host, themes } = setup();
  assert.ok(host.install(plugin('a.first', { themes: [{ id: 'shared' }] })));
  assert.equal(host.install(plugin('a.second', { themes: [{ id: 'other' }, { id: 'shared' }] })), false);
  assert.deepEqual(themes.ids(), ['shared']);
  assert.equal(themes.owner('shared'), 'a.first');
  assert.equal(host.install(plugin('a.first', { themes: [{ id: 'third' }] })), false);
  assert.match(host.issues.at(-1)!.message, /already installed/);
});

test('capabilities are enforced per kind', () => {
  const { host, engines } = setup();
  assert.equal(host.install(plugin('a.noaudio', { engines: [{ id: 'e' }] }, {}, ['engine'])), false);
  assert.match(host.issues.at(-1)!.message, /"audio-output" capability/);
  assert.ok(host.install(plugin('a.audio', { engines: [{ id: 'e' }] }, {}, ['engine'], ['audio-output'])));
  assert.deepEqual(engines.ids(), ['e']);
});

test('a throwing activate withdraws only that plugin and still runs its cleanup', () => {
  const { host, themes } = setup();
  host.install(plugin('a.good', { themes: [{ id: 'good' }] }));
  const cleaned: string[] = [];
  const ok = host.install(plugin('a.boom', { themes: [{ id: 'boom' }] }, {
    init: ctx => ctx.onDispose(() => cleaned.push('cleanup')),
    activate: () => { throw new Error('kaboom'); },
    dispose: () => { cleaned.push('dispose'); throw new Error('dispose errors are contained'); },
  }));
  assert.equal(ok, false);
  assert.equal(host.get('a.boom')?.state, 'failed');
  assert.equal(host.get('a.boom')?.error, 'kaboom');
  assert.deepEqual(themes.ids(), ['good']);
  assert.deepEqual(cleaned, ['cleanup', 'dispose']);
  assert.equal(host.get('a.good')?.state, 'active');
});

test('a runtime failure stops contributed engines before withdrawing them', () => {
  const { host, engines, stopped } = setup();
  host.install(plugin('a.synth', { engines: [{ id: 'buzz' }] }, {}, ['engine'], ['audio-output']));
  host.install(plugin('a.other', { engines: [{ id: 'calm' }] }, {}, ['engine'], ['audio-output']));
  let notified = 0;
  host.subscribe(() => notified++);
  host.fail('a.synth', new Error('render loop threw'));
  assert.deepEqual(stopped, ['buzz']);
  assert.deepEqual(engines.ids(), ['calm']);
  assert.equal(host.get('a.synth')?.state, 'failed');
  assert.ok(notified > 0);
  host.fail('a.synth', new Error('again'));
  assert.equal(host.issues.filter(i => i.plugin === 'a.synth').length, 1, 'a failed plugin is reported once');
});

test('a throwing init registers nothing', () => {
  const { host, themes } = setup();
  assert.equal(host.install(plugin('a.init', { themes: [{ id: 'never' }] }, { init: () => { throw new Error('no'); } })), false);
  assert.deepEqual(themes.ids(), []);
});

test('an async activate that rejects later withdraws the plugin (no unhandled rejection)', async () => {
  const { host, themes } = setup();
  const cleaned: string[] = [];
  const ok = host.install(plugin('a.async', { themes: [{ id: 'later' }] }, {
    init: ctx => ctx.onDispose(() => cleaned.push('cleanup')),
    activate: (async () => { await Promise.resolve(); throw new Error('async boom'); }) as unknown as PluginDefinition['activate'],
    dispose: (async () => { throw new Error('async dispose'); }) as unknown as PluginDefinition['dispose'],
  }));
  assert.equal(ok, true, 'synchronously it looked fine');
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(host.get('a.async')?.state, 'failed');
  assert.equal(host.get('a.async')?.error, 'async boom');
  assert.deepEqual(themes.ids(), []);
  assert.deepEqual(cleaned, ['cleanup']);
});

test('repeated deactivate/fail runs cleanup once per activation', () => {
  const { host, themes } = setup();
  let deactivations = 0, disposals = 0;
  host.install(plugin('a.toggle', { themes: [{ id: 'once' }] }, { deactivate: () => { deactivations++; }, dispose: () => { disposals++; } }));
  host.deactivate('a.toggle'); host.deactivate('a.toggle'); host.fail('a.toggle', new Error('after deactivate'));
  assert.equal(deactivations, 1);
  assert.equal(disposals, 1);
  assert.equal(host.get('a.toggle')?.state, 'disabled', 'fail() on a plugin that is already off changes nothing');
  assert.deepEqual(themes.ids(), []);
  assert.equal(host.install(plugin('a.toggle', { themes: [{ id: 'once' }] })), false, 'a second install of the same id is still refused');
});

test('disable → enable re-runs the full lifecycle with a fresh context and no leftovers', () => {
  const { host, themes } = setup();
  const contexts: unknown[] = [], calls: string[] = [];
  host.install(plugin('a.cycle', { themes: [{ id: 'cyc' }] }, {
    init: ctx => { contexts.push(ctx); calls.push('init'); ctx.onDispose(() => calls.push('cleanup')); },
    activate: () => calls.push('activate'), deactivate: () => calls.push('deactivate'), dispose: () => calls.push('dispose'),
  }));
  for (let i = 0; i < 3; i++) {
    assert.equal(host.disable('a.cycle'), true);
    assert.deepEqual(themes.ids(), []);
    assert.equal(host.enable('a.cycle'), true);
    assert.deepEqual(themes.ids(), ['cyc'], 'exactly one copy registered after re-enable');
  }
  assert.equal(new Set(contexts).size, 4, 'every activation gets its own context');
  assert.deepEqual(calls.slice(0, 7), ['init', 'activate', 'deactivate', 'cleanup', 'dispose', 'init', 'activate']);
  assert.equal(calls.filter(c => c === 'cleanup').length, 3);
});

test('a failed plugin can be retried; a stale async rejection from an old activation is ignored', async () => {
  const { host, themes } = setup();
  let attempt = 0, rejectOld: (e: Error) => void = () => {};
  host.install(plugin('a.retry', { themes: [{ id: 'r' }] }, {
    activate: (() => { attempt++; if (attempt === 1) throw new Error('first try fails'); if (attempt === 2) return new Promise((_r, reject) => { rejectOld = reject; }); }) as unknown as PluginDefinition['activate'],
  }));
  assert.equal(host.get('a.retry')?.state, 'failed');
  assert.equal(host.get('a.retry')?.error, 'first try fails');
  assert.equal(host.enable('a.retry'), true, 'retry succeeds');
  assert.equal(host.get('a.retry')?.error, undefined);
  host.disable('a.retry'); host.enable('a.retry');
  rejectOld(new Error('late from activation 2'));
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(host.get('a.retry')?.state, 'active', 'activation 3 is not withdrawn by activation 2');
  assert.deepEqual(themes.ids(), ['r']);
  assert.equal(host.get('a.retry')?.failures, 1);
});

test('built-in plugins cannot be disabled; experimental ones start off; saved choices win', () => {
  const { host } = setup();
  host.install(plugin('a.core', { themes: [{ id: 'core' }] }), { builtin: true });
  assert.equal(host.disable('a.core'), false);
  assert.equal(host.get('a.core')?.state, 'active');
  const experimental = (id: string) => ({ manifest: { ...manifest(id, ['theme']), apiVersion: '1.1', experimental: true }, contributes: { themes: [{ id: `${id}-t` }] } }) as unknown as PluginDefinition;
  host.install(experimental('a.lab'));
  assert.equal(host.get('a.lab')?.state, 'disabled');
  host.usePreferences({ enabled: { 'a.lab2': true, 'a.plain': false }, settings: {} });
  host.install(experimental('a.lab2'));
  host.install(plugin('a.plain', { themes: [{ id: 'plain' }] }));
  assert.equal(host.get('a.lab2')?.state, 'active');
  assert.equal(host.get('a.plain')?.state, 'disabled');
  assert.deepEqual(host.exportPreferences().enabled, { 'a.lab2': true, 'a.plain': false });
});

test('settings: validated schema, sanitized values, change notifications, reset and persistence of non-defaults only', () => {
  const { host } = setup();
  const def = { manifest: { ...manifest('a.knobs', ['theme']), apiVersion: '1.1' }, contributes: { themes: [{ id: 'k' }] },
    settings: { speed: { type: 'choice', label: 'Speed', options: [{ value: 'slow', label: 'Slow' }, { value: 'fast', label: 'Fast' }], default: 'slow' },
      intensity: { type: 'range', label: 'Intensity', min: 0, max: 1, step: 0.25, default: 0.5 }, glow: { type: 'toggle', label: 'Glow', default: true } } } as unknown as PluginDefinition;
  host.usePreferences({ enabled: {}, settings: { 'a.knobs': { speed: 'warp', intensity: 0.8, glow: false } } });
  let seen: unknown = null;
  host.install({ ...def, activate: ctx => { ctx.settings.onChange(values => { seen = values; }); } });
  assert.deepEqual(host.settingValues('a.knobs'), { speed: 'slow', intensity: 0.75, glow: false }, 'invalid stored choice falls back; range snaps to step');
  host.setSetting('a.knobs', 'speed', 'fast');
  assert.deepEqual(seen, { speed: 'fast', intensity: 0.75, glow: false });
  assert.deepEqual(host.exportPreferences().settings['a.knobs'], { speed: 'fast', intensity: 0.75, glow: false });
  host.resetSettings('a.knobs');
  assert.equal(host.exportPreferences().settings['a.knobs'], undefined, 'defaults are not persisted');
  assert.equal(host.setSetting('a.knobs', 'nope', 1), false);
  const bad = { ...def, manifest: { ...def.manifest, id: 'a.bad' }, settings: { x: { type: 'range', label: 'X', min: 2, max: 1, step: 1, default: 1 } } } as unknown as PluginDefinition;
  assert.equal(host.install(bad), false);
  assert.match(host.issues.at(-1)!.message, /min < max/);
  const old = { ...def, manifest: { ...def.manifest, id: 'a.old', apiVersion: '1.0' } } as unknown as PluginDefinition;
  assert.equal(host.install(old), false);
  assert.match(host.issues.at(-1)!.message, /apiVersion": "1.1"/);
});

test('data-only detection: plain themes/snippets/companions only, no hooks or functions', async () => {
  const { isDataOnly } = await import('../../src/plugins/host');
  const base = { manifest: manifest('a.data', ['theme']) } as PluginDefinition;
  assert.equal(isDataOnly({ ...base, contributes: { themes: [{ id: 't', name: 'T', colors: {} as never }] } }), true);
  assert.equal(isDataOnly({ ...base, contributes: { themes: [] }, activate: () => {} }), false, 'hooks run code');
  assert.equal(isDataOnly({ ...base, contributes: { views: [{ id: 'v', label: 'V', render: () => '' }] } }), false, 'views run code');
  assert.equal(isDataOnly({ ...base, contributes: { snippets: [{ id: 'p', title: 'P', engine: 'strudel', snippets: [], toString: () => 'x' } as never] } }), false, 'a function hidden in data is caught');
});

test('host-enforced cleanup: settings listeners from an old activation never fire again', () => {
  const { host } = setup();
  const calls: string[] = [];
  let activation = 0;
  const def = { manifest: { ...manifest('a.listen', ['theme']), apiVersion: '1.1' }, contributes: { themes: [{ id: 'l' }] },
    settings: { glow: { type: 'toggle', label: 'Glow', default: true } },
    activate: (ctx: Parameters<NonNullable<PluginDefinition['activate']>>[0]) => { const n = ++activation; ctx.settings.onChange(() => calls.push(`activation ${n}`)); },
  } as unknown as PluginDefinition;
  host.install(def);
  host.setSetting('a.listen', 'glow', false);
  host.disable('a.listen');
  host.setSetting('a.listen', 'glow', true);
  assert.deepEqual(calls, ['activation 1'], 'no listener runs while the plugin is off');
  host.enable('a.listen'); host.disable('a.listen'); host.enable('a.listen');
  host.setSetting('a.listen', 'glow', false);
  assert.deepEqual(calls, ['activation 1', 'activation 3'], 'only the current activation hears changes');
});

test('host-enforced cleanup: onDispose callbacks run once per activation, in registration order, even if one throws', () => {
  const { host } = setup();
  const order: string[] = [];
  host.install(plugin('a.dispose', { themes: [{ id: 'd' }] }, {
    activate: ctx => { ctx.onDispose(() => order.push('timer cleared')); ctx.onDispose(() => { throw new Error('bad cleanup'); }); ctx.onDispose(() => order.push('listener removed')); },
  }));
  for (let i = 0; i < 3; i++) { host.disable('a.dispose'); host.enable('a.dispose'); }
  host.disable('a.dispose');
  assert.deepEqual(order, new Array(4).fill(['timer cleared', 'listener removed']).flat());
});

test('what the host does NOT clean up: module-level state survives a switch-off (plugin-author responsibility)', () => {
  const { host } = setup();
  let moduleCounter = 0; // stands in for a plugin's module scope
  host.install(plugin('a.leaky', { themes: [{ id: 'm' }] }, { activate: () => { moduleCounter++; } }));
  host.disable('a.leaky'); host.enable('a.leaky');
  assert.equal(moduleCounter, 2, 'the host cannot reset variables a plugin keeps outside activate()');
});
