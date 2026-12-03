import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import '../../src/plugins/kinds';
import '../../src/tutorials/content';
import { pluginHost } from '../../src/plugins/host';
import { lessonGroups, SNIPPETS, TUTORIAL, validateSnippetPack } from '../../src/tutorials/content';
import { GENRE_SNIPPETS } from '../../src/tutorials/genres';
import { STRUDEL_NAMES } from '../../src/engines/strudel/functions';
import heavy, { HEAVY_PACKS } from '../../src/plugins/installed/experimental-heavy-music-lab';
import toolkit from '../../src/plugins/installed/experimental-beginner-toolkit';
import practice from '../../src/plugins/installed/experimental-practice-lab';

const ID = heavy.manifest.id;
const snippets = HEAVY_PACKS.flatMap(p => p.snippets);
const lessons = HEAVY_PACKS.flatMap(p => p.lessons ?? []);
const programs = [...snippets.map(s => ({ name: s.label, code: s.code })), ...lessons.filter(l => l.code).map(l => ({ name: l.title, code: l.code! }))];
const complete = programs.filter(p => p.code.includes('setcpm('));
const BUNDLE = readFileSync(new URL('../../node_modules/@strudel/web/dist/index.mjs', import.meta.url), 'utf8');
const STRUDEL_DIR = new URL('../../node_modules/@strudel/', import.meta.url);
const STRUDEL_SOURCES = ['core', 'tonal', 'webaudio'].flatMap(pkg => readdirSync(new URL(`${pkg}/`, STRUDEL_DIR))
  .filter(f => f.endsWith('.mjs')).map(f => readFileSync(new URL(`${pkg}/${f}`, STRUDEL_DIR), 'utf8')));
// Built-in oscillators and noise of the installed superdough (synth.mjs, noise.mjs).
const BUILT_IN_SOUNDS = new Set(['sine', 'sawtooth', 'square', 'triangle', 'white', 'pink', 'brown', 'crackle', 'supersaw', 'sbd']);
const numbers = (code: string, fn: string) => [...code.matchAll(new RegExp(`\\.${fn}\\(\\s*(-?[\\d.]+)\\s*[,)]`, 'g'))].map(m => Number(m[1]));

test('installs switched off, data only, adds nothing until switched on', () => {
  const before = SNIPPETS.length;
  assert.ok(pluginHost.install(heavy));
  assert.equal(pluginHost.get(ID)?.state, 'disabled');
  assert.equal(pluginHost.get(ID)?.dataOnly, true, 'installing it runs no plugin code');
  assert.equal(SNIPPETS.length, before);
  assert.equal(heavy.manifest.experimental, true);
  assert.deepEqual(heavy.manifest.capabilities, [], 'no network or other capability');
});

test('every pack passes the host validator and every label is unique and prefixed', () => {
  for (const pack of HEAVY_PACKS) assert.doesNotThrow(() => validateSnippetPack(pack), pack.id);
  assert.ok(snippets.every(s => s.label.startsWith('heavy · ')));
  assert.equal(new Set(snippets.map(s => s.label)).size, snippets.length);
  assert.ok(snippets.every(s => s.availability === 'offline' && s.info.startsWith('Offline')), 'requirements shown before use');
});

test('offline only: built-in sounds, no samples, network, timers or app access', () => {
  for (const { name, code } of programs) {
    assert.doesNotMatch(code, /samples\(|https?:|fetch\(|await |import\(|setTimeout|setInterval|window\.|document\.|localStorage|desktopApp/, name);
    for (const m of code.matchAll(/\bs\("([^"]+)"\)/g)) assert.ok(BUILT_IN_SOUNDS.has(m[1]), `${name}: sound ${m[1]}`);
  }
});

test('only functions that exist in the installed Strudel bundle', () => {
  const used = new Set<string>();
  for (const { code } of programs) {
    const stripped = code.replace(/\/\/.*$/gm, '').replace(/"[^"]*"|'[^']*'/g, '""');
    for (const [, fn] of stripped.matchAll(/\.?\b([a-z][A-Za-z0-9]*)\(/g)) used.add(fn);
  }
  for (const fn of used) assert.match(BUNDLE, new RegExp(`\\b${fn}\\b`), `${fn} is not in @strudel/web`);
  // Documented, not just present: in the app's reference list, or a JSDoc @name/@synonyms
  // in the installed Strudel sources (strudel.cc's reference is built from these), or on
  // a strudel.cc page named here.
  const STRUDEL_CC_PAGES: Record<string, string> = { mask: 'https://strudel.cc/learn/conditional-modifiers/' };
  for (const fn of used) {
    if (STRUDEL_NAMES.includes(fn) || STRUDEL_CC_PAGES[fn]) continue;
    assert.ok(STRUDEL_SOURCES.some(src => new RegExp(`@(name|synonyms)[^\\n]*\\b${fn}\\b`).test(src)), `${fn} has no documentation`);
  }
});

test('quiet by construction: bounded gains, distortion levels and feedback', () => {
  for (const { name, code } of programs) {
    // crush quantises the level it receives, so it may get gain(1) when distortion sets the output level.
    for (const line of code.split('\n').filter(l => l.includes('.gain(1).crush('))) assert.match(line, /\.distortvol\(/, `${name}: crush input without an output level`);
    assert.ok(numbers(code.replaceAll('.gain(1).crush(', '.crush('), 'gain').every(g => g > 0 && g <= 0.8), `${name}: gain`);
    assert.ok(numbers(code, 'distortvol').every(v => v > 0 && v <= 0.3), `${name}: distortvol`);
    assert.ok(numbers(code, 'delayfeedback').every(v => v < 0.6), `${name}: delay feedback`);
    // Distortion is set with an explicit output level, never the old shape().
    if (code.includes('.distort(')) assert.ok(code.includes('distortvol') || /const LEVEL/.test(code), `${name}: distort without a level`);
    assert.doesNotMatch(code, /\.shape\(|postgain|setGain|masterGain|destinationGain/, name);
  }
});

test('complete examples explain themselves and expose tempo as editable code', () => {
  assert.ok(complete.length >= 4);
  for (const { name, code } of complete) {
    assert.match(code, /^\/\/ .+/, `${name}: opens with a comment`);
    assert.match(code, /const BPM\s*=\s*\d+/, `${name}: BPM constant`);
    assert.match(code, /setcpm\(BPM \/ 4\)/, `${name}: tempo comes from BPM`);
    assert.ok(code.split('\n').filter(l => l.startsWith('$:')).length >= 2, `${name}: more than one layer`);
  }
  assert.equal(new Set(complete.map(p => p.code)).size, complete.length, 'no duplicate examples');
  for (const g of GENRE_SNIPPETS) assert.ok(!programs.some(p => p.code === g.code), `duplicates built-in ${g.label}`);
});

test('switching on adds snippets after the built-ins and lessons grouped under each pack title', () => {
  const before = SNIPPETS.length, lessonsBefore = TUTORIAL.length;
  assert.ok(pluginHost.enable(ID));
  assert.equal(SNIPPETS.length, before + snippets.length);
  assert.equal(TUTORIAL.length, lessonsBefore + lessons.length);
  for (const pack of HEAVY_PACKS) if (pack.lessons?.length) assert.ok(lessonGroups().some(g => g.pack === pack.title && g.lessons.length === pack.lessons!.length), pack.title);
  pluginHost.disable(ID);
  assert.equal(SNIPPETS.length, before);
  assert.equal(TUTORIAL.length, lessonsBefore);
});

test('repeated on/off leaves no duplicates and coexists with the starter kit and Practice Lab', () => {
  assert.ok(pluginHost.install(toolkit) && pluginHost.install(practice));
  assert.ok(pluginHost.enable(toolkit.manifest.id) && pluginHost.enable(practice.manifest.id));
  const base = SNIPPETS.length, baseLessons = TUTORIAL.length;
  for (let i = 0; i < 5; i++) {
    assert.ok(pluginHost.enable(ID));
    assert.equal(SNIPPETS.length, base + snippets.length);
    assert.equal(new Set(SNIPPETS.map(s => s.label)).size, SNIPPETS.length);
    pluginHost.disable(ID);
    assert.equal(SNIPPETS.length, base);
    assert.equal(TUTORIAL.length, baseLessons);
  }
  assert.equal(pluginHost.get(toolkit.manifest.id)?.state, 'active', 'unrelated plugins untouched');
  assert.equal(pluginHost.get(practice.manifest.id)?.state, 'active');
});
