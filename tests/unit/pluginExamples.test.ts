import test from 'node:test';
import assert from 'node:assert/strict';
import '../../src/plugins/kinds';
import '../../src/tutorials/content';
import { pluginHost } from '../../src/plugins/host';
import { THEMES, getTheme } from '../../src/themes/themes';
import { contrastRatio } from '../../src/themes/themeFiles';
import { SNIPPETS, TUTORIAL } from '../../src/tutorials/content';
import { PLAYBACK_VIEWS, PLAYBACK_VIEW_ITEMS, sanitizePlaybackView } from '../../src/audio/playbackViews';
import { TERMINAL_ANIMATIONS, isTerminalAnimation } from '../../src/terminal/animations';
import { COMMANDS, executeCommand, type CommandContext } from '../../src/terminal/commands';
import { ENGINES, EXTENSION_ENGINE_IDS, getEngineDescriptor, getEngineInstance } from '../../src/engines/registry';
import type { MusicEngine } from '../../src/plugin-api';
import themePlugin from '../../examples/plugins/example-theme';
import snippetPlugin from '../../examples/plugins/example-snippets';
import viewPlugin, { renderBars } from '../../examples/plugins/example-view';
import companionPlugin from '../../examples/plugins/example-companion';
import commandPlugin, { describeTempo } from '../../examples/plugins/example-command';
import enginePlugin, { ToneEngine } from '../../examples/plugins/example-engine';

const builtinIds = {
  themes: THEMES.map(t => t.id),
  views: [...PLAYBACK_VIEWS],
  companions: TERMINAL_ANIMATIONS.map(c => c.id),
  commands: COMMANDS.map(c => c.name),
  engines: ENGINES.map(e => e.id),
  snippets: SNIPPETS.length,
  lessons: TUTORIAL.length,
};

test('built-in content arrives through the six core plugins, unchanged', () => {
  assert.deepEqual(pluginHost.list().filter(p => p.builtin).map(p => p.manifest.id).sort(), ['musico.core-commands', 'musico.core-companions', 'musico.core-engines', 'musico.core-snippets', 'musico.core-themes', 'musico.core-views']);
  assert.deepEqual(builtinIds.themes, ['vaporwave', 'sakura', 'cyberpunk', 'cmd', 'midnight', 'matrix', 'amber']);
  assert.deepEqual(builtinIds.views, ['spectrum', 'scope', 'hacker', 'rain', 'pulse', 'orbit', 'stars', 'tunnel', 'city', 'donut', 'fire', 'notes', 'piano']);
  assert.deepEqual(builtinIds.companions, ['off', 'musico', 'cat', 'garden', 'quiet', 'bunny', 'robot', 'stars']);
  assert.deepEqual(builtinIds.engines, ['strudel', 'sonic-pi']);
  assert.equal(builtinIds.snippets, 118);
  assert.ok(builtinIds.commands.includes('help') && builtinIds.commands.includes('quit'));
  assert.equal(getTheme('nope').id, 'cmd');
});

test('every example plugin installs through the host', () => {
  for (const plugin of [themePlugin, snippetPlugin, viewPlugin, companionPlugin, commandPlugin, enginePlugin]) {
    assert.equal(pluginHost.install(plugin), true, `${plugin.manifest.id}: ${pluginHost.issues.at(-1)?.message}`);
  }
});

test('example theme is data and meets WCAG AA for every text color', () => {
  const theme = THEMES.at(-1)!;
  assert.equal(theme.id, 'phosphor-blue');
  for (const key of ['fg', 'fgMuted', 'accent', 'highlight', 'error', 'warn'] as const) {
    for (const background of ['bg', 'bgRaised'] as const) assert.ok(contrastRatio(theme.colors[key], theme.colors[background]) >= 4.5, `${key} on ${background}`);
  }
});

test('example snippets append after the built-in pack with unique labels', () => {
  assert.equal(SNIPPETS.length, builtinIds.snippets + 2);
  assert.equal(SNIPPETS.at(-1)!.label, 'lofi: lazy bass');
  assert.equal(TUTORIAL.length, builtinIds.lessons + 1);
  assert.equal(new Set(SNIPPETS.map(s => s.label)).size, SNIPPETS.length);
});

test('example view is selectable, persisted by id and renders a bounded grid', () => {
  assert.equal(PLAYBACK_VIEWS.at(-1), 'ascii-bars');
  assert.equal(sanitizePlaybackView('ascii-bars'), 'ascii-bars');
  assert.equal(PLAYBACK_VIEW_ITEMS.at(-1)!.renderer, 'plugin');
  const frequency = new Uint8Array(1024).fill(255);
  const text = renderBars({ frequency, waveform: new Uint8Array(2048).fill(128), columns: 20, rows: 6, time: 0, playing: true });
  const lines = text.split('\n');
  assert.equal(lines.length, 6);
  assert.ok(lines.every(line => line.length === 20));
  assert.match(lines[0], /^#+$/);
  const silent = renderBars({ frequency, waveform: new Uint8Array(2048), columns: 4, rows: 2, time: 0, playing: false });
  assert.equal(silent, '    \n____');
});

test('example companion is selectable', () => {
  assert.equal(isTerminalAnimation('ghost'), true);
  assert.equal(TERMINAL_ANIMATIONS.at(-1)!.frames.length, 4);
});

test('example command reads the editor only through its capability', () => {
  assert.match(describeTempo('setcpm(120/4)\n$: s("bd")'), /120 BPM/);
  assert.match(describeTempo('note("c")'), /no setcpm/);
  const printed: string[] = [];
  const ctx = { print: (text: string) => printed.push(text), editorText: () => 'setcpm(84/4)' } as unknown as CommandContext;
  executeCommand('bpm', ctx);
  assert.deepEqual(printed, ['> bpm', '21 cycles per minute ≈ 84 BPM at 4 beats per cycle']);
  assert.equal(COMMANDS.at(-1)!.plugin, 'io.github.lolizei.example-command');
});

test('example engine is registered behind the guard and follows the adapter contract', async () => {
  assert.ok(getEngineDescriptor('tone-demo')?.available);
  assert.ok(EXTENSION_ENGINE_IDS.has('tone-demo'));
  let started = 0, stopped = 0;
  const node = { gain: { value: 1 }, connect() {} };
  const context = { destination: {}, resume: async () => {}, createGain: () => node, createOscillator: () => ({ frequency: { value: 0 }, connect() {}, disconnect() {}, start() { started++; }, stop() { stopped++; } }) };
  const engine = new ToneEngine(async () => context as unknown as AudioContext);
  const states: string[] = [];
  engine.setListener({ state: s => states.push(s), log() {}, runtimeError() {} });
  assert.deepEqual(await engine.run('9000'), { ok: false, error: { message: 'Enter a frequency between 40 and 2000 Hz.' } });
  assert.deepEqual(await engine.run('220'), { ok: true });
  assert.equal(engine.isPlaying(), true);
  await engine.run('330');
  assert.equal(started, 2);
  assert.equal(stopped, 1, 'a second RUN replaces the voice instead of doubling it');
  engine.stop();
  assert.equal(engine.isPlaying(), false);
  assert.equal(stopped, 2);
  assert.equal(states.at(-1), 'ready');
});

test('a view that throws is withdrawn alone and saved selections fall back', () => {
  const ok = pluginHost.install({
    manifest: { id: 'io.example.broken-view', name: 'Broken', version: '1.0.0', apiVersion: '1.0', kinds: ['view'], capabilities: ['audio-analysis'], author: 't', license: 'MIT' },
    contributes: { views: [{ id: 'broken', label: 'Broken', render: () => { throw new Error('bad frame'); } }] },
  });
  assert.equal(ok, true);
  const view = PLAYBACK_VIEW_ITEMS.find(v => v.id === 'broken')!;
  try { view.render!({ frequency: new Uint8Array(), waveform: new Uint8Array(), columns: 1, rows: 1, time: 0, playing: true }); }
  catch (error) { pluginHost.fail(view.plugin!, error); }
  assert.equal(pluginHost.get('io.example.broken-view')?.state, 'failed');
  assert.equal(sanitizePlaybackView('broken'), 'spectrum');
  assert.ok(PLAYBACK_VIEWS.includes('ascii-bars'), 'other plugins keep their views');
});

test('uninstalling an example withdraws exactly its contributions', () => {
  pluginHost.deactivate('io.github.lolizei.example-theme');
  assert.deepEqual(THEMES.map(t => t.id), builtinIds.themes);
  pluginHost.deactivate('io.github.lolizei.example-command');
  assert.deepEqual(COMMANDS.map(c => c.name), builtinIds.commands);
});

test('a plugin that fails while its engine is playing is silenced, then withdrawn', async () => {
  let playing = false, stops = 0;
  const loud: MusicEngine = {
    id: 'loud', setListener() {}, init: async () => {}, getState: () => (playing ? 'playing' : 'ready'), isPlaying: () => playing,
    run: async () => { playing = true; return { ok: true }; }, stop: () => { stops++; playing = false; },
  };
  assert.ok(pluginHost.install({
    manifest: { id: 'io.example.loud', name: 'Loud', version: '1.0.0', apiVersion: '1.0', kinds: ['engine'], capabilities: ['audio-output'], author: 't', license: 'MIT' },
    contributes: { engines: [{ id: 'loud', name: 'Loud', description: 'test', language: 'javascript', available: true, capabilities: { run: true, stop: true, liveUpdate: false, visualization: false }, create: () => loud }] },
  }));
  const engine = getEngineInstance(getEngineDescriptor('loud')!)!;
  assert.deepEqual(await engine.run('x'), { ok: true });
  assert.equal(engine.isPlaying(), true);
  pluginHost.fail('io.example.loud', new Error('crashed mid-song'));
  assert.equal(stops >= 1, true, 'STOP reached the adapter');
  assert.equal(engine.isPlaying(), false);
  assert.equal(getEngineDescriptor('loud'), undefined);
});

test('snippet packs have resource limits and are never executed on install', async () => {
  const { validateSnippetPack, MAX_PACK_SNIPPETS } = await import('../../src/tutorials/snippetPacks');
  const snippet = (i: number) => ({ label: `limit ${i}`, category: 'melody', availability: 'offline', info: 'i', code: 'globalThis.__ran = true' });
  assert.throws(() => validateSnippetPack({ id: 'big', title: 'Big', engine: 'strudel', snippets: Array.from({ length: MAX_PACK_SNIPPETS + 1 }, (_, i) => snippet(i)) }), /at most 500 snippets/);
  assert.throws(() => validateSnippetPack({ id: 'huge', title: 'Huge', engine: 'strudel', snippets: Array.from({ length: 30 }, (_, i) => ({ ...snippet(i), code: 'x'.repeat(90_000) })) }), /characters in total/);
  const ok = validateSnippetPack({ id: 'small', title: 'Small', engine: 'strudel', snippets: [snippet(1)] });
  assert.equal(ok.snippets[0].code, 'globalThis.__ran = true');
  assert.equal((globalThis as Record<string, unknown>).__ran, undefined, 'validation stores snippet code as text; nothing runs it');
});
