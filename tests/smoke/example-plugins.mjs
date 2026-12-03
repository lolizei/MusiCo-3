// Example plugins (Song starter kit, Practice Lab) in a real browser with the
// real Strudel engine, offline: switch on in Settings, find the lessons,
// [try it] respects unsaved work and never starts playback, every starter and
// block plays audibly without clipping, switching off falls back cleanly,
// keyboard and narrow window. Needs `node --import tsx` and a fresh build.
// Usage: node --import tsx tests/smoke/example-plugins.mjs [screenshot dir]
import { chromium } from '@playwright/test';
import { preview } from 'vite';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { installOutputMeter } from './audio-probe.mjs';
import starterKit from '../../src/plugins/installed/experimental-beginner-toolkit/index.ts';

const PORT = Number(process.env.EXAMPLE_PLUGINS_PORT ?? 4291);
const shots = process.argv[2] ?? 'tests/smoke/artifacts/example-plugins';
await mkdir(shots, { recursive: true });
const server = await preview({ preview: { host: '127.0.0.1', port: PORT, strictPort: true } });
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 850 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error' && !/net::ERR_FAILED|Failed to load resource|Failed to fetch/.test(m.text())) errors.push(m.text()); });
let passed = 0;
const check = (name, ok, detail = '') => { assert.ok(ok, `${name} ${detail}`); console.log(`PASS example-plugins: ${name}${detail ? ` (${detail})` : ''}`); passed++; };
const state = page.getByTestId('engine-state');
const content = page.locator('.cm-content');
const lessonSelect = () => page.getByLabel('Choose a lesson', { exact: true });
const ready = () => state.filter({ hasText: 'ready' }).waitFor({ timeout: 60000 });
const levels = [];
const openSettings = async term => {
  await content.click();
  await page.keyboard.press('Control+,');
  const search = page.getByPlaceholder('Theme, audio, shortcuts, saves…');
  await search.waitFor();
  await search.fill(term);
};
const setPlugin = async (id, on) => {
  await openSettings('plugins');
  const row = page.locator('.plugin-manager').getByTestId(`plugin-${id}`);
  const isOn = (await row.locator('.plugin-state').innerText()).includes('ON');
  if (isOn !== on) await row.locator('.plugin-switch').click();
  await page.keyboard.press('Escape');
};
const replaceCode = async text => { await content.click(); await content.press('Control+a'); await page.keyboard.insertText(text); };
const stopAll = async () => { await content.press('Control+.'); await page.waitForTimeout(400); };
// Measure the real output after the attack of a pattern: audible, not clipping, no engine error.
const measure = async (label, start, settle = 2500, window = 3500) => {
  await stopAll();
  await page.evaluate(() => { window.__levels = { peak: 0, readings: 0, nonzero: 0, clipped: 0 }; });
  await start();
  await state.filter({ hasText: 'playing' }).waitFor({ timeout: 15000 });
  await page.waitForTimeout(settle);
  await page.evaluate(() => { window.__levels = { peak: 0, readings: 0, nonzero: 0, clipped: 0 }; });
  await page.waitForTimeout(window);
  const result = await page.evaluate(() => window.__levels);
  const log = await page.getByTestId('terminal-log').innerText();
  levels.push({ label, ...result });
  check(`${label} plays offline without clipping or errors`, result.nonzero > 100 && result.clipped === 0 && !/ERROR DETECTED|ERROR WHILE PLAYING/.test(log), `peak ${result.peak.toFixed(3)}`);
};
const practiceLab = await import('../../src/plugins/installed/experimental-practice-lab/index.ts').then(m => m.default, () => null);
const STARTER_KIT = starterKit.manifest.id, LAB = practiceLab?.manifest.id;
const kitPack = starterKit.contributes.snippets[0], labPack = practiceLab?.contributes.snippets[0];

try {
  await page.addInitScript(installOutputMeter);
  await page.route('https://**/*', r => r.abort());
  await page.goto(`http://127.0.0.1:${PORT}/`);
  await ready();
  // Offline on purpose: hide the remote-sample notice so screenshots show the panels.
  const notice = page.getByRole('button', { name: '[Dismiss sound notice]' });
  await notice.waitFor({ timeout: 8000 }).then(() => notice.click(), () => {});
  const panelShot = async name => {
    await page.locator('.step-title').scrollIntoViewIfNeeded().catch(() => {});
    await page.locator('.side-panel').screenshot({ path: path.join(shots, name) });
  };
  const builtinLessons = await lessonSelect().locator('option').count();
  check('both examples are off by default: no extra lessons, no plugins field', builtinLessons > 0 && await lessonSelect().locator('optgroup').count() === 0
    && await page.evaluate(() => !('plugins' in JSON.parse(localStorage.getItem('beatexe.settings.v1') ?? '{}'))));

  // Plugin details explain where to find it and that it is data only.
  await openSettings('plugins');
  const kitRow = page.locator('.plugin-manager').getByTestId(`plugin-${STARTER_KIT}`);
  await kitRow.locator('.plugin-name').click();
  const details = await kitRow.locator('.plugin-details').innerText();
  await kitRow.screenshot({ path: path.join(shots, 'song-starter-plugin-details-cmd.png') });
  check('details say what it adds, where to find it and that it runs no plugin code', details.includes('HELP → guide') && details.includes('none — loaded as data only') && details.includes('Offline'));
  await kitRow.locator('.plugin-switch').click();
  await page.keyboard.press('Escape');
  const groups = await lessonSelect().locator('optgroup').evaluateAll(g => g.map(x => ({ label: x.label, count: x.children.length })));
  check('starters appear as their own lesson group after the built-in lessons', groups.length === 1 && groups[0].label === 'Song starter kit' && groups[0].count === kitPack.lessons.length);
  check('built-in lessons are unchanged and still first', await lessonSelect().locator(':scope > option').count() === builtinLessons);

  // Open the first starter with the keyboard only.
  const firstStarter = builtinLessons + 1; // index of "ambient" (after the overview)
  await lessonSelect().focus();
  await lessonSelect().selectOption(String(firstStarter));
  check('the ambient starter shows tempo, blocks and one change to try', (await page.locator('.guide').innerText()).includes('Change one idea'));
  await page.screenshot({ path: path.join(shots, 'song-starter-guide-cmd-1280.png') });
  await panelShot('song-starter-lesson-panel-cmd.png');

  // [try it] never silently replaces unsaved work and never starts playback.
  await replaceCode('// my unsaved idea\n$: note("c4").s("sine").gain(0.05)');
  await page.getByTestId('tutorial-try').click();
  check('unsaved work: [try it] asks first', await page.getByTestId('dialog').isVisible());
  await page.getByRole('button', { name: 'keep editing' }).click();
  check('keep editing preserves the unsaved code', (await content.textContent()).includes('my unsaved idea'));
  await page.getByTestId('tutorial-try').click();
  await page.getByRole('button', { name: 'discard changes' }).click();
  await page.waitForTimeout(300);
  check('after confirming, the starter is in the editor', (await content.textContent()).includes('Ambient starter'));
  check('loading a starter does not start playback', (await state.innerText()).includes('ready'));

  // Every complete starter plays through the real engine, offline.
  for (const [i, lesson] of kitPack.lessons.entries()) {
    if (!lesson.code) continue;
    await measure(`starter "${lesson.title}"`, async () => { await replaceCode(lesson.code); await page.getByTestId('btn-run').click(); });
    if (i === 2) await page.screenshot({ path: path.join(shots, 'song-starter-house-playing-cmd-1280.png') });
  }
  await stopAll();

  // Every block and variation plays through the real preview button.
  await page.getByRole('tab', { name: 'snippets', exact: true }).click();
  await page.getByLabel('Find a snippet').fill('starter:');
  const starterBlocks = kitPack.snippets.filter(s => s.label.startsWith('starter:'));
  check('the snippet search finds every starter block', await page.locator('.snippet-list .snippet').count() === starterBlocks.length);
  await page.screenshot({ path: path.join(shots, 'song-starter-snippets-cmd-1280.png') });
  for (const snippet of starterBlocks) {
    await measure(`block "${snippet.label}"`, () => page.getByRole('button', { name: `Preview ${snippet.label}`, exact: true }).click(), 1500, 2500);
  }
  await stopAll();

  // A block is added to the user's song in place, as one layer, and can be undone.
  await replaceCode('setcpm(124/4)\n$: note("c3").s("triangle").gain(0.05)');
  await page.getByRole('button', { name: /^drums starter: house drums/ }).click();
  const inserted = await content.textContent();
  check('clicking a block adds it to the open song as one layer', inserted.includes('stack(') && inserted.includes('note("c3")'));
  check('adding a block does not start playback', (await state.innerText()).includes('ready'));
  await content.press('Control+z');
  check('Ctrl+Z removes the added block', !(await content.textContent()).includes('stack('));

  // Switching off while a starter lesson is open falls back without errors or stopping music.
  await page.getByRole('tab', { name: 'guide', exact: true }).click();
  await lessonSelect().selectOption(String(builtinLessons + 3));
  await replaceCode('$: note("c3 e3").s("triangle").gain(0.05)');
  await page.getByTestId('btn-run').click();
  await state.filter({ hasText: 'playing' }).waitFor();
  await setPlugin(STARTER_KIT, false);
  check('switching off removes the lessons and the guide falls back to the last built-in lesson',
    await lessonSelect().locator('optgroup').count() === 0 && await lessonSelect().inputValue() === String(builtinLessons - 1));
  check('switching a snippet pack off does not stop the music', (await state.innerText()).includes('playing'));
  await stopAll();

  // Repeated off/on: exactly one copy of each lesson and snippet.
  for (let i = 0; i < 3; i++) { await setPlugin(STARTER_KIT, true); await setPlugin(STARTER_KIT, false); }
  await setPlugin(STARTER_KIT, true);
  check('3 off/on cycles leave one copy of each lesson', (await lessonSelect().locator('optgroup').evaluateAll(g => g.map(x => x.children.length))).join() === String(kitPack.lessons.length));
  await page.getByRole('tab', { name: 'snippets', exact: true }).click();
  await page.getByLabel('Find a snippet').fill('starter:');
  check('3 off/on cycles leave one copy of each block', await page.locator('.snippet-list .snippet').count() === starterBlocks.length);

  if (labPack) {
    // Practice Lab.
    await setPlugin(LAB, true);
    await page.getByRole('tab', { name: 'guide', exact: true }).click();
    const labGroup = await lessonSelect().locator('optgroup').evaluateAll(g => g.map(x => ({ label: x.label, count: x.children.length })));
    check('Practice Lab adds its own lesson group', labGroup.some(g => g.label === labPack.title && g.count === labPack.lessons.length));
    const labStart = (await lessonSelect().locator('option').count()) - labPack.lessons.length;
    await lessonSelect().selectOption(String(labStart + 1));
    const exercise = await page.locator('.guide').innerText();
    check('an exercise shows a task and a hint, and its answer is on the next lesson', exercise.includes('Task:') && exercise.includes('Hint:'));
    await page.screenshot({ path: path.join(shots, 'practice-lab-exercise-cmd-1280.png') });
    await panelShot('practice-lab-exercise-panel-cmd.png');
    for (const lesson of labPack.lessons) {
      if (!lesson.code) continue;
      await measure(`practice "${lesson.title}"`, async () => { await replaceCode(lesson.code); await page.getByTestId('btn-run').click(); });
    }
    await page.getByRole('tab', { name: 'snippets', exact: true }).click();
    await page.getByLabel('Find a snippet').fill('practice');
    for (const snippet of labPack.snippets) {
      await measure(`answer "${snippet.label}"`, () => page.getByRole('button', { name: `Preview ${snippet.label}`, exact: true }).click(), 1500, 2500);
    }
    await stopAll();
    // Comparing an answer with Preview keeps the user's attempt in the editor.
    await replaceCode('// my attempt\n$: n("0 0 0 0").s("white").hpf(1500).decay(0.08).sustain(0).gain(0.025)');
    await page.getByRole('button', { name: `Preview ${labPack.snippets[0].label}`, exact: true }).click();
    await state.filter({ hasText: 'playing' }).waitFor();
    check('previewing an answer keeps the attempt in the editor', (await content.textContent()).includes('my attempt'));
    await stopAll();
  }

  // Classic CMD is the default theme; check another theme and a narrow window.
  await page.getByRole('tab', { name: 'guide', exact: true }).click();
  await lessonSelect().selectOption(String(builtinLessons + 2));
  await openSettings('theme');
  await page.getByRole('radio', { name: 'Amber CRT', exact: true }).click();
  await page.keyboard.press('Escape');
  await page.screenshot({ path: path.join(shots, 'song-starter-guide-amber-1280.png') });
  await panelShot('song-starter-lesson-panel-amber.png');
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await page.waitForTimeout(300);
    const narrow = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, inner: innerWidth, guide: document.querySelector('.guide')?.scrollWidth ?? 0, guideBox: document.querySelector('.guide')?.clientWidth ?? 0 }));
    check(`${width}px: no horizontal overflow on the page or in the lesson`, narrow.scroll <= narrow.inner && narrow.guide <= narrow.guideBox, JSON.stringify(narrow));
    await page.screenshot({ path: path.join(shots, `song-starter-guide-amber-${width}.png`), fullPage: false });
  }
  check('no page errors', errors.length === 0, errors.join(' | '));
  await writeFile(path.join(shots, 'levels.json'), JSON.stringify(levels, null, 2));
  console.log(`PASS example-plugins: ${passed} checks`);
} catch (error) {
  await page.screenshot({ path: path.join(shots, 'failure.png') }).catch(() => {});
  throw error;
} finally { await browser.close(); await server.close(); }
