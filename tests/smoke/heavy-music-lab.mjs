// Heavy Music Lab in a real browser with the real Strudel engine, offline:
// off by default, switched on with the keyboard, nothing plays until the user
// presses Preview/RUN, complete examples open in a separate tab (unsaved work
// kept), single layers insert in place, every example and every layer of it
// is audible with headroom (no clipping, finite output, small DC, quiet start,
// silence after STOP, no growth with delay/reverb), repeated on/off, saved
// choice, Classic CMD and narrow windows. Needs `node --import tsx` and a
// fresh build. Usage: node --import tsx tests/smoke/heavy-music-lab.mjs [shots dir]
// Automated measurement is not listening: authenticity, fatigue, clicks and
// exported sound stay with the owner's listening checklist.
import { chromium } from '@playwright/test';
import { preview } from 'vite';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { installHeavyMeter, summarize } from './heavy-audio-meter.mjs';
import heavy, { HEAVY_PACKS } from '../../src/plugins/installed/experimental-heavy-music-lab/index.ts';

const PORT = Number(process.env.HEAVY_LAB_PORT ?? 4232);
const shots = process.argv[2] ?? 'tests/smoke/artifacts/heavy-music-lab';
const only = process.env.HEAVY_LAB_ONLY; // e.g. "hardstyle" to measure one collection
await mkdir(shots, { recursive: true });
const server = await preview({ preview: { host: '127.0.0.1', port: PORT, strictPort: true } });
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 850 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error' && !/net::ERR_FAILED|Failed to load resource|Failed to fetch/.test(m.text())) errors.push(m.text()); });
let passed = 0;
const check = (name, ok, detail = '') => { assert.ok(ok, `${name} ${detail}`); console.log(`PASS heavy-music-lab: ${name}${detail ? ` (${detail})` : ''}`); passed++; };
const ID = heavy.manifest.id;
const packs = HEAVY_PACKS.filter(p => !only || p.id.includes(only));
const snippets = HEAVY_PACKS.flatMap(p => p.snippets);
const lessons = HEAVY_PACKS.flatMap(p => p.lessons ?? []);
const state = page.getByTestId('engine-state');
const content = page.locator('.cm-content');
const lessonSelect = () => page.getByLabel('Choose a lesson', { exact: true });
const ready = () => state.filter({ hasText: 'ready' }).waitFor({ timeout: 60000 });
const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const snippetButton = s => page.getByRole('button', { name: new RegExp(`^${escape(s.category)} ${escape(s.label)}`) });
const openSettings = async term => {
  await content.click();
  await page.keyboard.press('Control+,');
  const search = page.getByPlaceholder('Theme, audio, shortcuts, saves…');
  await search.waitFor();
  await search.fill(term);
};
const setLab = async on => {
  await openSettings('plugins');
  const row = page.locator('.plugin-manager').getByTestId(`plugin-${ID}`);
  if ((await row.locator('.plugin-state').innerText()).includes('ON') !== on) await row.locator('.plugin-switch').click();
  await page.keyboard.press('Escape');
};
const replaceCode = async text => { await content.click(); await content.press('Control+a'); await page.keyboard.insertText(text); };
const stopAll = async () => { await content.press('Control+.'); await page.waitForTimeout(500); };
const reset = () => page.evaluate(() => window.__heavyReset());
const read = async () => summarize(await page.evaluate(() => window.__heavy));
const firstPeak = () => page.evaluate(() => window.__heavy.firstPeak);
const terminalError = async () => /ERROR DETECTED|ERROR WHILE PLAYING/.test(await page.getByTestId('terminal-log').innerText());
const levels = [];
// Peak limit for any example at the app's default volume: about −4.4 dBFS.
const PEAK = 0.6;
const run = async code => { await replaceCode(code); await reset(); await page.getByTestId('btn-run').click(); await state.filter({ hasText: 'playing' }).waitFor({ timeout: 15000 }); };
const measureProgram = async (label, code) => {
  await stopAll();
  await run(code);
  await page.waitForTimeout(450);
  const start = await firstPeak();
  await page.waitForTimeout(2000);
  await reset();
  // Arrangements switch parts per bar: measure all 8 bars (13.7 s at 140 BPM).
  await page.waitForTimeout(code.includes('.mask(') ? 14500 : 3500);
  const m = await read();
  levels.push({ label, ...m, startPeak: +start.toFixed(4) });
  check(`${label}: audible, finite, no clipping, headroom, small DC`,
    m.nonzero > 100 && m.nonfinite === 0 && m.clipped === 0 && m.peak <= PEAK && start <= PEAK && Math.abs(m.dc) < 0.02 && !(await terminalError()),
    `peak ${m.peakDb} dBFS, rms ${m.rmsDb} dB, dc ${m.dc}, start ${start.toFixed(3)}`);
  return m;
};
// Header (comments, constants, tempo) + one $: layer at a time.
const layersOf = code => {
  const head = [], blocks = [];
  let current = null;
  for (const line of code.split('\n')) {
    if (line.startsWith('$:')) blocks.push(current = [line]);
    else if (current && /^\s+\./.test(line)) current.push(line);
    else { current = null; if (!blocks.length) head.push(line); }
  }
  // Per-bar masks are removed here so every part can be heard at once; the full run keeps them.
  return blocks.map(b => `${head.join('\n')}\n${b.join('\n').replace(/\.mask\([^)]*\)/g, '')}`);
};

try {
  await page.addInitScript(installHeavyMeter);
  await page.route('https://**/*', r => r.abort());
  await page.goto(`http://127.0.0.1:${PORT}/`);
  await ready();
  // Offline on purpose: hide the remote-sample notice so screenshots show the panels.
  const dismissNotice = async () => { const notice = page.getByRole('button', { name: '[Dismiss sound notice]' }); await notice.waitFor({ timeout: 8000 }).then(() => notice.click(), () => {}); };
  await dismissNotice();

  await page.getByRole('tab', { name: 'snippets', exact: true }).click();
  await page.getByLabel('Find a snippet').fill('heavy ·');
  check('off by default: no Heavy Music Lab snippets', await page.locator('.snippet-list .snippet').count() === 0);

  // Keyboard only: find it in the manager, read the details, switch it on.
  await openSettings('plugins');
  const manager = page.locator('.plugin-manager');
  await manager.getByPlaceholder('name, kind or capability').focus();
  await page.keyboard.type('heavy');
  check('manager search finds the lab', await manager.locator('.plugin-row').count() === 1);
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  const row = manager.getByTestId(`plugin-${ID}`);
  const details = await row.locator('.plugin-details').innerText();
  check('details say it is data only, offline and off until switched on', details.includes('none — loaded as data only') && /offline/i.test(details) && (await row.locator('.plugin-state').innerText()).includes('OFF'));
  await page.keyboard.press('Tab');
  check('Tab reaches the on/off switch', await page.evaluate(() => document.activeElement?.classList.contains('plugin-switch')));
  await page.keyboard.press('Enter');
  await row.screenshot({ path: path.join(shots, 'heavy-lab-plugin-details-cmd.png') });
  check('switched on without reload', (await row.locator('.plugin-state').innerText()).includes('ON'));
  await page.keyboard.press('Escape');
  check('switching on runs no music', (await state.innerText()).includes('ready'));

  // Requirements are visible before preview or insertion.
  await page.getByRole('tab', { name: 'snippets', exact: true }).click();
  await page.getByLabel('Find a snippet').fill('heavy ·');
  check('every lab snippet is listed', await page.locator('.snippet-list .snippet').count() === snippets.length, `${snippets.length}`);
  const availability = await page.locator('.snippet-list [data-testid=snippet-availability]').allInnerTexts();
  check('each one shows "Offline · bundled sound" before use', availability.length === snippets.length && availability.every(t => t === 'Offline · bundled sound'));
  await page.setViewportSize({ width: 1280, height: 1400 });
  await page.locator('.side-panel').screenshot({ path: path.join(shots, 'heavy-lab-snippets-panel-cmd.png') });
  await page.setViewportSize({ width: 1280, height: 850 });

  // A complete example opens in a separate tab; the unsaved song stays; nothing plays.
  await replaceCode('// my unsaved song\n$: note("c3").s("triangle").gain(0.05)');
  const tabsBefore = await page.locator('.project-tablist [role=tab]').count();
  const full = snippets.find(s => s.code.includes('setcpm('));
  await snippetButton(full).click();
  await page.waitForTimeout(300);
  check('a complete example opens in a new project tab', await page.locator('.project-tablist [role=tab]').count() === tabsBefore + 1 && (await content.textContent()).includes(full.code.split('\n')[0].slice(3, 30)));
  check('opening an example does not start playback', (await state.innerText()).includes('ready'));
  await page.locator('.project-tablist [role=tab]').first().click();
  check('the unsaved song is unchanged in its own tab', (await content.textContent()).includes('my unsaved song'));

  // A single layer inserts into the song in place and can be undone.
  const layer = snippets.find(s => !s.code.includes('setcpm('));
  await replaceCode('setcpm(150/4)\n$: note("f1*4").s("sine").decay(.2).sustain(0).gain(.2)');
  await snippetButton(layer).click();
  const inserted = await content.textContent();
  check('a single layer is added to the open song', inserted.includes('note("f1*4")') && inserted.includes(layer.code.slice(3, 40)));
  check('adding a layer does not start playback', (await state.innerText()).includes('ready'));
  await content.press('Control+z');
  check('Ctrl+Z removes the added layer', !(await content.textContent()).includes(layer.code.slice(3, 40)));

  // Preview needs a click, plays the example and leaves the editor alone.
  const before = await content.textContent();
  await page.getByRole('button', { name: `Preview ${full.label}`, exact: true }).click();
  await state.filter({ hasText: 'playing' }).waitFor({ timeout: 15000 });
  check('preview plays only after the click and keeps the editor text', (await content.textContent()) === before);
  await stopAll();

  // Lessons: one group per collection, after the built-ins.
  await page.getByRole('tab', { name: 'guide', exact: true }).click();
  const groups = await lessonSelect().locator('optgroup').evaluateAll(g => g.map(x => ({ label: x.label, count: x.children.length })));
  for (const pack of HEAVY_PACKS) if (pack.lessons?.length) check(`lesson group "${pack.title}"`, groups.some(g => g.label === pack.title && g.count === pack.lessons.length));
  const firstLesson = (await lessonSelect().locator('option').count()) - lessons.length;
  await lessonSelect().selectOption(String(firstLesson));
  await page.locator('.side-panel').screenshot({ path: path.join(shots, 'heavy-lab-lesson-panel-cmd.png') });

  // Audio: every complete example and single layer through the real engine.
  for (const pack of packs) {
    for (const s of pack.snippets) {
      const code = s.code.includes('setcpm(') ? s.code : `setcpm(150/4)\n${s.code}`;
      const m = await measureProgram(s.label, code);
      if (s === pack.snippets[0]) await page.screenshot({ path: path.join(shots, `${pack.id}-playing-cmd-1280.png`) });
      void m;
    }
    for (const l of pack.lessons ?? []) if (l.code) await measureProgram(`lesson "${l.title}"`, l.code);
    // Every layer of a complete example makes sound on its own: nothing silently unsupported.
    for (const s of pack.snippets.filter(x => x.code.includes('setcpm('))) {
      const parts = layersOf(s.code);
      for (const [i, part] of parts.entries()) {
        await stopAll(); await run(part); await page.waitForTimeout(600); await reset(); await page.waitForTimeout(1800);
        const m = await read();
        check(`${s.label}: layer ${i + 1}/${parts.length} audible on its own`, m.nonzero > 100 && m.nonfinite === 0 && m.clipped === 0 && !(await terminalError()), `peak ${m.peakDb} dBFS`);
      }
    }
    // Delay/reverb do not build up, and STOP leaves silence (no runaway feedback).
    for (const s of pack.snippets.filter(x => /\.delay\(|\.room\(/.test(x.code))) {
      await stopAll(); await run(s.code.includes('setcpm(') ? s.code : `setcpm(150/4)\n${s.code}`);
      await page.waitForTimeout(2500); await reset(); await page.waitForTimeout(4000); const early = await read();
      await page.waitForTimeout(4000); await reset(); await page.waitForTimeout(4000); const late = await read();
      check(`${s.label}: level stable over 14 s`, late.peak <= early.peak * 1.3 + 0.01 && late.clipped === 0, `${early.peakDb} → ${late.peakDb} dBFS`);
    }
  }
  // Techniques do what the lessons claim (A/B against the same code without the technique).
  const ab = async (code, ms = 4000) => { await stopAll(); await run(code); await page.waitForTimeout(800); await reset(); await page.waitForTimeout(ms); return read(); };
  const pick = label => snippets.find(s => s.label === label)?.code;
  const wobble = pick('heavy · dubstep: wobble layer');
  if (wobble && (!only || 'dubstep'.includes(only))) {
    const head = 'setcpm(140/4)\n';
    const withLfo = await ab(head + wobble), without = await ab(head + wobble.replace(/\.lpsync\([^)]*\)\.lpdepth\([^)]*\)/, ''));
    check('wobble: the synced filter LFO moves the brightness of a held note', withLfo.brightnessMovement >= 0.08 && withLfo.brightnessMovement > without.brightnessMovement * 1.3,
      `brightness movement ${withLfo.brightnessMovement} vs ${without.brightnessMovement} without lpsync`);
  }
  const tail = pick('heavy · hardstyle: kick tail layer');
  if (tail && (!only || 'hardstyle'.includes(only))) {
    const head = 'setcpm(150/4)\n';
    // Claim in the lesson: from DRIVE 4 up the peak stays where LEVEL puts it and the tone gets brighter.
    const soft = await ab(head + tail), hard = await ab(head + tail.replace('.distort(4)', '.distort(10)'));
    check('kick tail: DRIVE 4 → 10 is much brighter while the peak stays within 1.5 dB', hard.brightness > soft.brightness * 1.5 && Math.abs(hard.peakDb - soft.peakDb) <= 1.5,
      `DRIVE 4: peak ${soft.peakDb} dBFS, rms ${soft.rmsDb} dB, ${soft.brightness} Hz · DRIVE 10: peak ${hard.peakDb} dBFS, rms ${hard.rmsDb} dB, ${hard.brightness} Hz`);
    const euphoric = pick('heavy · hardstyle: euphoric foundation');
    const pad = layersOf(euphoric).find(l => l.includes('supersaw'));
    const pumped = await ab(pad), steady = await ab(pad.replace(/\.tremolosync\(4\)\.tremolodepth\(\.8\)/, ''));
    check('euphoric pad: tremolosync makes the level pump on the beat', pumped.movement > steady.movement * 1.3, `level movement ${pumped.movement} vs ${steady.movement} without`);
  }

  // Reverb and echo tails may ring briefly after STOP; they must fade, not sustain.
  const tails = [];
  await stopAll();
  for (let i = 0; i < 6; i++) { await reset(); await page.waitForTimeout(1000); tails.push((await read()).peak); }
  check('after STOP the tails are silent from 4 s on (no runaway feedback)', tails.slice(-3).every(p => p < 0.001), tails.map(p => p.toFixed(4)).join(' → '));

  // Repeated off/on: one copy of everything; a playing song keeps playing.
  await run('$: note("c3 e3").s("triangle").gain(0.05)');
  for (let i = 0; i < 3; i++) { await setLab(false); await setLab(true); }
  check('3 off/on cycles do not stop unrelated playback', (await state.innerText()).includes('playing'));
  await stopAll();
  await page.getByRole('tab', { name: 'snippets', exact: true }).click();
  await page.getByLabel('Find a snippet').fill('heavy ·');
  check('3 off/on cycles leave one copy of each snippet', await page.locator('.snippet-list .snippet').count() === snippets.length);

  // A favorite and the on state survive a reload.
  await page.getByRole('button', { name: `Add ${full.label} to favorites`, exact: true }).click();
  await page.reload();
  await ready();
  const recover = page.getByRole('dialog').filter({ hasText: 'recover work?' });
  if (await recover.isVisible()) await recover.getByRole('button', { name: 'discard' }).click();
  await dismissNotice();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('beatexe.settings.v1')).plugins);
  check('on state and favorite are saved in the existing settings record', saved.enabled[ID] === true && saved.favorites.snippets.includes(full.label));
  check('nothing plays after reload', (await state.innerText()).includes('ready'));

  // Switching off: snippets disappear, the favorite is kept for later, no errors.
  await setLab(false);
  await page.getByRole('tab', { name: 'snippets', exact: true }).click();
  await page.getByLabel('Find a snippet').fill('heavy ·');
  check('switching off removes every lab snippet', await page.locator('.snippet-list .snippet').count() === 0);
  check('the saved favorite id is kept while off', (await page.evaluate(() => JSON.parse(localStorage.getItem('beatexe.settings.v1')).plugins.favorites.snippets)).includes(full.label));
  await setLab(true);

  // Classic CMD (default) at narrow widths, then a light theme.
  await page.getByLabel('Find a snippet').fill('heavy · hardstyle');
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await page.waitForTimeout(300);
    const narrow = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, inner: innerWidth, list: document.querySelector('.snippet-list')?.scrollWidth ?? 0, box: document.querySelector('.snippet-list')?.clientWidth ?? 0 }));
    check(`${width}px Classic CMD: no horizontal overflow`, narrow.scroll <= narrow.inner && narrow.list <= narrow.box, JSON.stringify(narrow));
    await page.locator('.snippet-list .snippet').first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(shots, `heavy-lab-snippets-cmd-${width}.png`) });
  }
  await page.setViewportSize({ width: 1280, height: 850 });
  await openSettings('theme');
  await page.getByRole('radio', { name: 'Amber CRT', exact: true }).click();
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 1280, height: 1400 });
  await page.locator('.side-panel').screenshot({ path: path.join(shots, 'heavy-lab-snippets-panel-amber.png') });

  check('no page errors', errors.length === 0, errors.join(' | '));
  await writeFile(path.join(shots, 'levels.json'), JSON.stringify(levels, null, 2));
  console.log(`PASS heavy-music-lab: ${passed} checks`);
} catch (error) {
  await page.screenshot({ path: path.join(shots, 'failure.png') }).catch(() => {});
  throw error;
} finally { await browser.close(); await server.close(); }
