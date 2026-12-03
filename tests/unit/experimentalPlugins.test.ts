import test from 'node:test';
import assert from 'node:assert/strict';
import '../../src/plugins/kinds';
import '../../src/tutorials/content';
import { pluginHost } from '../../src/plugins/host';
import { lessonGroups, SNIPPETS, TUTORIAL, validateSnippetPack } from '../../src/tutorials/content';
import { PLAYBACK_VIEWS, sanitizePlaybackView } from '../../src/audio/playbackViews';
import retro, { renderRetro } from '../../src/plugins/installed/experimental-retro-visualizer';
import toolkit from '../../src/plugins/installed/experimental-beginner-toolkit';
import { STARTER_CODE, STARTER_LESSONS, STARTER_SNIPPETS } from '../../src/plugins/installed/experimental-beginner-toolkit/starters';
import { STRUDEL_NAMES } from '../../src/engines/strudel/functions';
import practice from '../../src/plugins/installed/experimental-practice-lab';
import { EditorState } from '@codemirror/state';
import { snippetInsertion } from '../../src/editor/snippetInsertion';

const frame = (level: number, playing = true) => ({ frequency: new Uint8Array(1024).fill(level), waveform: new Uint8Array(2048).fill(128), columns: 24, rows: 8, time: 0, playing });

test('experimental plugins install switched off and add nothing until turned on', () => {
  const snippetsBefore = SNIPPETS.length, viewsBefore = PLAYBACK_VIEWS.length;
  assert.ok(pluginHost.install(retro));
  assert.ok(pluginHost.install(toolkit));
  for (const id of [retro.manifest.id, toolkit.manifest.id]) assert.equal(pluginHost.get(id)?.state, 'disabled');
  assert.equal(SNIPPETS.length, snippetsBefore);
  assert.equal(PLAYBACK_VIEWS.length, viewsBefore);
  assert.equal(pluginHost.get(toolkit.manifest.id)?.dataOnly, true, 'the toolkit is pure data');
  assert.equal(pluginHost.get(retro.manifest.id)?.dataOnly, false, 'a view runs code');
});

test('song starter kit: the 8 original toolkit snippets plus starters, after the built-ins, removable again', () => {
  const before = SNIPPETS.length, lessons = TUTORIAL.length;
  const added = STARTER_SNIPPETS.length + 8, addedLessons = STARTER_LESSONS.length + 1;
  assert.ok(pluginHost.enable(toolkit.manifest.id));
  assert.equal(SNIPPETS.length, before + added);
  assert.equal(TUTORIAL.length, lessons + addedLessons);
  const mine = SNIPPETS.slice(-added);
  // Ids that favorites and discoveries already refer to stay unchanged.
  assert.equal(toolkit.manifest.id, 'io.github.lolizei.experimental.beginner-toolkit');
  assert.deepEqual(mine.slice(0, 8).map(s => s.label), ['toolkit: synth kick on every beat', 'toolkit: soft hi-hats', 'toolkit: two-note bassline', 'toolkit: four-note melody', 'toolkit: one chord', 'toolkit: chord change', 'toolkit: add an echo', 'toolkit: set the tempo']);
  assert.ok(mine.every(s => /^(toolkit|starter): /.test(s.label) && s.availability !== 'download'));
  assert.equal(new Set(SNIPPETS.map(s => s.label)).size, SNIPPETS.length);
  // Lessons are grouped under the pack title after the built-in lessons.
  const groups = lessonGroups();
  assert.equal(groups.at(-1)!.pack, 'Song starter kit');
  assert.equal(groups.at(-1)!.lessons.length, addedLessons);
  assert.equal(groups.at(-1)!.lessons[0].index, lessons);
  pluginHost.disable(toolkit.manifest.id);
  assert.equal(SNIPPETS.length, before);
  assert.equal(TUTORIAL.length, lessons);
  assert.equal(lessonGroups().length, 1, 'only the built-in group is left');
});

test('song starters: five complete offline loops with tempo, four labelled blocks and one change to try', () => {
  assert.deepEqual(Object.keys(STARTER_CODE), ['ambient', 'house', 'hip-hop', 'dnb', 'sketch']);
  for (const [name, code] of Object.entries(STARTER_CODE)) {
    assert.match(code, /^setcpm\(\d+\/4\)$/m, `${name} sets a tempo`);
    for (const block of ['DRUMS', 'BASS', 'CHORDS', 'MELODY']) assert.match(code, new RegExp(`^// ${block}`, 'm'), `${name} has a ${block} block`);
    assert.ok(!/\bs\("(bd|sd|hh|cp|oh)/.test(code) && !/samples\(/.test(code), `${name} needs no download`);
    for (const gain of code.matchAll(/\.gain\((\d*\.?\d+)\)/g)) assert.ok(Number(gain[1]) <= 0.12, `${name}: quiet layers (${gain[1]})`);
  }
  const starters = STARTER_LESSONS.filter(l => l.code);
  assert.equal(starters.length, 5);
  for (const lesson of starters) {
    assert.match(lesson.title, /\(\d+ BPM\)$/, 'the tempo is in the title');
    assert.ok(lesson.text.some(line => line.startsWith('Change one idea:')), `${lesson.title} suggests one change`);
    assert.ok(lesson.text.some(line => line.includes('search “starter:')), `${lesson.title} points to its blocks`);
  }
  // Every block a lesson points to exists.
  for (const term of ['ambient', 'house', 'hip-hop', 'dnb', 'sketch']) {
    const blocks = STARTER_SNIPPETS.filter(s => s.label.startsWith(`starter: ${term} `));
    assert.ok(blocks.length >= 5, `${term} has blocks and variations`);
    for (const category of ['drums', 'bass', 'chords', 'melody']) assert.ok(blocks.some(s => s.category === category), `${term} has a ${category} block`);
  }
});

test('song starter code is valid JavaScript, uses documented Strudel functions and inserts as one layer', () => {
  const names = (code: string) => [...code.replace(/\/\/.*$/gm, '').replace(/"[^"]*"/g, '""').matchAll(/([A-Za-z_]\w*)\s*\(/g)].map(m => m[1]);
  for (const code of Object.values(STARTER_CODE)) {
    assert.doesNotThrow(() => new Function(code));
    for (const fn of names(code)) assert.ok(STRUDEL_NAMES.includes(fn), `uses undocumented "${fn}"`);
  }
  for (const snippet of STARTER_SNIPPETS) {
    const code = snippet.code.startsWith('.') ? `note("c4").s("sine")${snippet.code}` : snippet.code;
    assert.doesNotThrow(() => new Function(code), snippet.label);
    for (const fn of names(snippet.code)) assert.ok(STRUDEL_NAMES.includes(fn), `${snippet.label} uses "${fn}"`);
    // A single statement is added to the song in place; several would open a separate tab.
    if (!snippet.code.startsWith('.')) assert.equal(snippet.code.match(/^\$:/gm)?.length, 1, snippet.label);
  }
});

test('retro visualizer: bounded grid, reacts to level, settings change the output, clean after re-enable', () => {
  assert.ok(pluginHost.enable(retro.manifest.id));
  assert.equal(sanitizePlaybackView('retro-bars'), 'retro-bars');
  const quiet = renderRetro(frame(0, false), { intensity: 1, fall: 'fast', charset: 'ascii' });
  assert.deepEqual(quiet.split('\n').map(l => l.length), new Array(8).fill(24));
  assert.match(quiet.split('\n').at(-1)!, /^_+$/);
  let loud = '';
  for (let i = 0; i < 5; i++) loud = renderRetro(frame(255), { intensity: 1, fall: 'normal', charset: 'blocks' });
  assert.match(loud.split('\n')[0], /█/);
  const half = renderRetro(frame(110), { intensity: 0.5, fall: 'fast', charset: 'dots' });
  assert.ok(!half.includes('█') && half.includes(':'), 'charset and intensity apply');
  pluginHost.setSetting(retro.manifest.id, 'charset', 'ascii');
  assert.equal(pluginHost.settingValues(retro.manifest.id).charset, 'ascii');
  pluginHost.disable(retro.manifest.id);
  assert.equal(sanitizePlaybackView('retro-bars'), 'spectrum', 'a saved selection falls back while off');
  assert.ok(pluginHost.enable(retro.manifest.id));
  assert.equal(PLAYBACK_VIEWS.filter(v => v === 'retro-bars').length, 1);
  pluginHost.resetSettings(retro.manifest.id);
  assert.equal(pluginHost.settingValues(retro.manifest.id).charset, 'blocks');
});

test('practice lab: off by default, data only, four exercises each followed by its answer, removable again', () => {
  assert.ok(pluginHost.install(practice));
  assert.equal(pluginHost.get(practice.manifest.id)?.state, 'disabled');
  assert.equal(pluginHost.get(practice.manifest.id)?.dataOnly, true);
  const pack = practice.contributes.snippets![0];
  const before = SNIPPETS.length, lessons = TUTORIAL.length;
  assert.ok(pluginHost.enable(practice.manifest.id));
  assert.equal(SNIPPETS.length, before + pack.snippets.length);
  assert.equal(TUTORIAL.length, lessons + pack.lessons!.length);
  const exercises = pack.lessons!.filter(l => /^Practice \d: (?!answer)/.test(l.title));
  assert.equal(exercises.length, 4);
  for (const exercise of exercises) {
    const at = pack.lessons!.indexOf(exercise), answer = pack.lessons![at + 1];
    assert.ok(exercise.code && exercise.text.some(t => t.startsWith('Task: ')) && exercise.text.some(t => t.startsWith('Hint: ')), exercise.title);
    assert.ok(answer.title.startsWith(exercise.title.slice(0, 11)) && answer.title.endsWith('answer and listening check'), `${exercise.title} is followed by its answer`);
    assert.ok(answer.code && answer.text[0].startsWith('Answer: ') && answer.text.some(t => t.startsWith('Self-check: ')), answer.title);
  }
  // Every answer snippet is the exact line used in its answer lesson, so Preview compares like with like.
  for (const snippet of pack.snippets) {
    assert.ok(snippet.label.startsWith('practice answer: ') && snippet.availability === 'offline');
    assert.ok(pack.lessons!.some(l => l.title.endsWith('answer and listening check') && l.code!.includes(snippet.code.slice(3))), snippet.label);
  }
  const names = (code: string) => [...code.replace(/\/\/.*$/gm, '').replace(/"[^"]*"/g, '""').matchAll(/([A-Za-z_]\w*)\s*\(/g)].map(m => m[1]);
  for (const code of [...pack.lessons!.flatMap(l => l.code ?? []), ...pack.snippets.map(s => s.code)]) {
    assert.doesNotThrow(() => new Function(code));
    for (const fn of names(code)) assert.ok(STRUDEL_NAMES.includes(fn), `uses undocumented "${fn}"`);
    for (const gain of code.matchAll(/\.gain\((\d*\.?\d+)\)/g)) assert.ok(Number(gain[1]) <= 0.1, 'quiet by default');
  }
  assert.equal(lessonGroups().at(-1)!.pack, 'Practice Lab');
  pluginHost.disable(practice.manifest.id);
  assert.equal(SNIPPETS.length, before);
  assert.equal(TUTORIAL.length, lessons);
});

test('both example packs together: labels unique, groups in install order, off/on cycles leave one copy', () => {
  const before = SNIPPETS.length, lessons = TUTORIAL.length;
  for (let i = 0; i < 3; i++) {
    assert.ok(pluginHost.enable(toolkit.manifest.id)); assert.ok(pluginHost.enable(practice.manifest.id));
    pluginHost.disable(toolkit.manifest.id); pluginHost.disable(practice.manifest.id);
  }
  assert.ok(pluginHost.enable(toolkit.manifest.id)); assert.ok(pluginHost.enable(practice.manifest.id));
  assert.equal(new Set(SNIPPETS.map(s => s.label)).size, SNIPPETS.length);
  assert.deepEqual(lessonGroups().slice(1).map(g => g.pack), ['Song starter kit', 'Practice Lab']);
  assert.equal(lessonGroups().reduce((n, g) => n + g.lessons.length, 0), TUTORIAL.length);
  pluginHost.disable(toolkit.manifest.id); pluginHost.disable(practice.manifest.id);
  assert.equal(SNIPPETS.length, before);
  assert.equal(TUTORIAL.length, lessons);
});

test('every starter block is added to an open song in place, as one layer', () => {
  const state = EditorState.create({ doc: 'setcpm(124/4)\n$: note("c3").s("triangle").gain(0.05)', selection: { anchor: 0 } });
  for (const snippet of STARTER_SNIPPETS.filter(s => !s.code.startsWith('.'))) {
    const change = snippetInsertion(state, snippet.code);
    assert.ok(change, `${snippet.label} inserts in place`);
  }
});

test('the beginner guide’s "make your own lesson pack" example is a valid pack that plays offline sounds', async () => {
  const { readFile } = await import('node:fs/promises');
  const guide = await readFile(new URL('../../docs/next/PLUGINS_BEGINNER.md', import.meta.url), 'utf8');
  const section = guide.slice(guide.indexOf('## Example: make your own lesson pack'));
  const source = section.match(/```ts\n([\s\S]*?)```/)![1];
  const pack = new Function(`return (${source})`)();
  const valid = validateSnippetPack(pack);
  assert.equal(valid.lessons!.length, 1);
  const names = (code: string) => [...code.replace(/"[^"]*"/g, '""').matchAll(/([A-Za-z_]\w*)\s*\(/g)].map(m => m[1]);
  for (const code of [valid.snippets[0].code, valid.lessons![0].code!]) for (const fn of names(code)) assert.ok(STRUDEL_NAMES.includes(fn), fn);
  assert.equal(valid.snippets[0].code.match(/^\$:/gm)?.length, 1, 'one layer, so it inserts in place');
});
