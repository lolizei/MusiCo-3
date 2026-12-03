import {selectControl} from './select-control.mjs';
import { chromium, _electron as electron } from '@playwright/test';
import { preview } from 'vite';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { requireSteamDisabledPackage } from './native-test-package.mjs';
import { installOutputMeter } from './audio-probe.mjs';

const desktop = process.argv.includes('--desktop');
const profile = desktop ? await mkdtemp(path.join(os.tmpdir(), 'musico-piano-')) : null;
let browser, server, app, passed = 0;
const check = (name, value) => { assert.ok(value, name); passed++; console.log('PASS piano/copy: ' + name); };
try {
  let page;
  if (desktop) {
    const executablePath = path.resolve(process.argv[process.argv.indexOf('--desktop') + 1] ?? 'release/win-unpacked/MusiCo-3.exe');
    await requireSteamDisabledPackage(executablePath);
    app = await electron.launch({ executablePath, env: { ...process.env, BEAT_TEST_USER_DATA: profile } });
    // Keep the native renderer visible/composited. Isolate physical desktop
    // input while CDP sends the tested pointer and keyboard events to this window.
    await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]; w.setFocusable(false); w.setIgnoreMouseEvents(true); w.showInactive(); });
    page = await app.firstWindow();
    await page.getByTestId('engine-state').filter({ hasText: 'ready' }).waitFor({ timeout: 60000 });
  } else {
    server = await preview({ preview: { host: '127.0.0.1', port: 4185, strictPort: true } });
    browser = await chromium.launch();
    const context = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] });
    page = await context.newPage();
  }
  const errors = [];
  // Native close handling owns beforeunload in Electron. Explicitly register a
  // Playwright listener so its default dialog dismiss cannot race that handler.
  if (desktop) page.on('dialog', dialog => { void dialog.accept().catch(() => {}); });
  const clipboard = async () => (desktop ? await app.evaluate(({ clipboard }) => clipboard.readText()) : await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n');
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(installOutputMeter);
  if (desktop) await page.reload(); else await page.goto('http://127.0.0.1:4185/');
  const ready = () => page.getByTestId('engine-state').filter({ hasText: 'ready' }).waitFor({ timeout: 60000 });
  const command = async text => { const input = page.getByTestId('terminal-input'); await input.fill(text); await input.press('Enter'); };
  const button = name => page.getByRole('button', { name, exact: true });
  await ready();
  if(process.env.BEAT_PIANO_TRACE) await page.evaluate(()=>{window.__pianoTrace=[];for(const type of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'])document.addEventListener(type,e=>{if(e.target.closest?.('.piano-roll'))window.__pianoTrace.push({type,x:e.clientX,y:e.clientY,target:e.target.className,id:e.target.closest?.('[data-note-id]')?.dataset.noteId});},true);});
  const original = '// original tab\n$: note("a3").s("sine").gain(0.05)';
  await page.locator('.cm-content').press('Control+a'); await page.keyboard.insertText(original);
  await page.getByTestId('btn-copy').click();
  await page.getByTestId('terminal-log').filter({ hasText: 'editor code copied' }).waitFor();
  assert.equal(await clipboard(), original);
  check('COPY writes real editor code to clipboard', true);
  await command('cmd');
  check('cmd lists app commands', (await page.getByTestId('terminal-log').innerText()).includes('visual Strudel sketch'));
  await command('copy');
  check('terminal copy copies code', await clipboard() === original);
  check('terminal scrollbar hidden with scrolling available', await page.getByTestId('terminal-log').evaluate(el => getComputedStyle(el).scrollbarWidth === 'none' && getComputedStyle(el).overflowY === 'auto'));
  await command('pianoroll');
  const dialog = page.getByRole('dialog');
  const grid = page.getByTestId('piano-grid');
  const notes = () => page.locator('.pr-note').evaluateAll(list => list.map(n => `${n.dataset.midi}/${n.dataset.start}/${n.dataset.length}`).sort());
  const code = () => page.getByLabel('Generated Strudel code').inputValue();
  // Client point of a grid cell (scrolls its row into view first).
  const cell = async (midi, step, fraction = 0.5, keepScroll = false) => page.evaluate(([midi, step, fraction, keepScroll]) => {
    const scroll = document.querySelector('.pr-scroll'), gridEl = document.querySelector('.pr-grid');
    const rh = parseFloat(scroll.style.getPropertyValue('--row-h'));
    const sw = gridEl.getBoundingClientRect().width / Number(document.querySelectorAll('.pr-drum-row')[0].children.length);
    if (!keepScroll) { scroll.scrollTop = Math.max(0, (96 - midi) * rh - scroll.clientHeight / 2); scroll.scrollIntoView({ block: 'nearest' }); }
    const box = gridEl.getBoundingClientRect();
    return { x: box.left + (step + fraction) * sw, y: box.top + (96 - midi + 0.5) * rh, sw, rh };
  }, [midi, step, fraction, keepScroll]);
  const clickCell = async (midi, step, options) => { const p = await cell(midi, step); await page.mouse.click(p.x, p.y, options); };
  const drag = async (from, to) => { await page.mouse.move(from.x, from.y); await page.mouse.down(); await page.mouse.move(to.x, to.y, { steps: 8 }); await page.mouse.up(); };
  check('empty sketch disables creation and playback', await button('[ Create Strudel tab ]').isDisabled() && await dialog.getByRole('button', { name: '[▶ PLAY LOOP]' }).isDisabled());
  check('grid opens with keyboard focus (not on PLAY)', await grid.evaluate(el => document.activeElement === el));
  await selectControl(page,'Note length','4 steps (beat)');
  await clickCell(60, 0); await clickCell(64, 0); await clickCell(67, 4);
  check('clicks add notes across octaves with the chosen length', JSON.stringify(await notes()) === JSON.stringify(['60/0/4', '64/0/4', '67/4/4']));
  check('notes that start and end together become a chord in code', (await code()).includes('[c4,e4]@4'));
  await button('[ Undo ]').click();
  check('undo removes the last note', (await notes()).length === 2);
  await button('[ Redo ]').click();
  check('redo restores it', (await notes()).includes('67/4/4'));
  // Drag a note: right 4 steps (snap 1/16) and up one semitone.
  const g = await cell(67, 4, 0.3), target = await cell(68, 8, 0.3, true);
  await drag(g, target);
  if(process.env.BEAT_PIANO_TRACE)console.log('DRAG RESULT '+JSON.stringify({notes:await notes(),trace:await page.evaluate(()=>window.__pianoTrace)}));
  check('dragging moves a note in time and pitch: '+JSON.stringify(await notes()), (await notes()).includes('68/8/4'));
  const edge = await cell(60, 3, 0.9), longer = await cell(60, 7, 0.9, true);
  await drag(edge, longer);
  check('dragging the right edge resizes a note: ' + JSON.stringify(await notes()), (await notes()).includes('60/0/8'));
  await clickCell(68, 8); await grid.press('Delete');
  check('Delete removes the selected note', !(await notes()).includes('68/8/4'));
  await clickCell(72, 2); await grid.press('Escape');
  { const p = await cell(72, 2); await page.mouse.dblclick(p.x, p.y); }
  check('double-click deletes a note', !(await notes()).some(n => n.startsWith('72/')));
  // Keyboard: the cursor follows the last click; arrows move it, Enter adds a note.
  await grid.press('ArrowUp'); await grid.press('ArrowRight'); await grid.press('Enter');
  check('keyboard cursor and Enter add a note', (await notes()).some(n => /^\d+\/\d+\/4$/.test(n) && !['60/0/8', '64/0/4'].includes(n)));
  await grid.press('Control+a');
  check('Ctrl+A selects every note', await page.locator('.pr-note-selected').count() === await page.locator('.pr-note').count());
  await grid.press('Escape'); await grid.press('Control+z');
  const beforeArrow = await notes();
  await clickCell(64, 0); await grid.press('ArrowUp');
  check('arrow keys move the selected note by a semitone', (await notes()).includes('65/0/4') && beforeArrow.includes('64/0/4'));
  await grid.press('Control+d');
  check('Ctrl+D duplicates the selection after itself', (await notes()).includes('65/4/4'));
  await grid.press('Escape');
  await grid.press('3');
  check('number keys change snap', desktop ? (await page.getByRole('combobox',{name:'Snap',exact:true}).innerText()).includes('1/4 (beat)') : await page.getByLabel('Snap', { exact: true }).inputValue() === '2');
  await clickCell(55, 6);
  check('new notes snap to the beat', (await notes()).includes('55/4/4'));
  const widthBefore = await grid.evaluate(el => el.querySelector('.pr-grid').getBoundingClientRect().width);
  await selectControl(page,'Sketch length','4 bars');
  for (let i = 0; i < 4; i++) await grid.press('+');
  check('zoom in widens steps; longer sketches scroll', await grid.evaluate((el, w) => el.querySelector('.pr-grid').getBoundingClientRect().width > w && el.scrollWidth > el.clientWidth, widthBefore));
  check('multi-bar sketches loop with .slow()', (await code()).includes('.slow(4)'));
  await selectControl(page,'Sketch length','1 bar');
  check('shortening without losing notes needs no confirmation', !(await code()).includes('.slow('));
  await selectControl(page,'Snap','1/16');
  await button('[⬚ select]').click();
  await drag(await cell(66, 0, 0.1), await cell(63, 7, 0.9, true));
  check('select tool drags a box around notes', await page.locator('.pr-note-selected').count() >= 2);
  await button('[✎ draw]').click(); await grid.press('Escape');
  await clickCell(60, 1); await page.keyboard.down('Shift'); await clickCell(65, 1); await page.keyboard.up('Shift');
  check('Shift+click adds notes to the selection', await page.locator('.pr-note-selected').count() === 2);
  await grid.press('Escape');
  await button('[? keys]').click();
  check('shortcut list is discoverable', (await dialog.getByLabel('Piano roll shortcuts').innerText()).includes('Ctrl+D'));
  // Explicit loop playback with a moving playhead; edits reach the loop.
  await dialog.getByRole('button', { name: '[▶ PLAY LOOP]' }).click();
  await page.getByTestId('piano-playhead').waitFor({ timeout: 25000 });
  check('loop shows a playhead and bar position from the scheduler', /bar 1\.\d/.test(await page.getByTestId('piano-status').innerText()));
  await clickCell(79, 12); await page.waitForTimeout(600);
  check('editing while looping keeps one loop playing', (await page.getByTestId('engine-state').innerText()).includes('playing'));
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  await ready();
  check('closing the piano roll stops its loop', !(await dialog.isVisible()));
  await page.getByTestId('btn-pianoroll').click();
  await button('Kick step 1').click(); await button('Snare step 9').click();
  check('drum lane generates real sample patterns', (await code()).includes('s("bd') && (await code()).includes('sd'));
  await selectControl(page,'Piano tempo','120');
  const generated = await code();
  await button('[ Copy sketch code ]').click();
  await page.getByRole('status').filter({ hasText: 'Code copied' }).waitFor();
  check('sketch copy writes generated code', await clipboard() === generated);
  // Drum samples need internet; this run is offline, so the tab gets notes only.
  await button('Kick step 1').click(); await button('Snare step 9').click();
  await page.keyboard.press('Escape');
  await page.getByTestId('btn-pianoroll').click();
  const persisted = await code();
  check('sketch survives closing and reopening', persisted.includes('g5@') && persisted.includes('setcps(120 / 60 / 4)'));
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    check(`${width}px grid scrolls inside the dialog`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('.pr-scroll').scrollHeight > document.querySelector('.pr-scroll').clientHeight));
  }
  await mkdir('tests/smoke/artifacts', { recursive: true });
  await page.screenshot({ path: 'tests/smoke/artifacts/piano-mobile.png' });
  await page.setViewportSize({ width: 1280, height: 900 });
  const sketchCode = await code();
  await button('[ Create Strudel tab ]').click();
  check('new tab contains generated code without running', (await page.locator('.cm-content').innerText()).includes('setcps(120 / 60 / 4)') && !(await page.getByTestId('engine-state').innerText()).includes('playing'));
  await page.getByRole('tab').filter({ hasText: 'untitled' }).click();
  check('original editor tab is preserved', (await page.locator('.cm-content').innerText()).replace(/\n+/g, '\n') === original);
  await page.getByRole('tab').filter({ hasText: 'piano-roll' }).click();
  await page.getByTestId('btn-run').click();
  await page.waitForFunction(() => window.__levels.nonzero > 0, undefined, { timeout: 25000 });
  check('generated notes and chords produce real Strudel audio', await page.evaluate(() => window.__levels.peak > 0));
  await page.getByTestId('btn-stop').click(); await ready();
  // Sync: the roll may update the tab it created while that tab is unedited.
  await page.getByTestId('btn-pianoroll').click();
  await clickCell(48, 0);
  await button('[ Update tab “piano-roll” ]').click();
  await page.getByRole('status').filter({ hasText: 'Updated the' }).waitFor();
  check('Update tab rewrites the linked, unedited tab', (await page.locator('.cm-content').innerText()).includes('c3') && (await page.locator('.cm-content').innerText()) !== sketchCode);
  await dialog.getByRole('button', { name: '[ Done ]', exact: true }).click();
  await page.locator('.cm-content').press('Control+End'); await page.keyboard.insertText('\n// my edit');
  await page.getByTestId('btn-pianoroll').click(); await clickCell(50, 0);
  await button('[ Update tab “piano-roll” ]').click();
  check('Update tab refuses to overwrite edits made in the editor', (await dialog.getByRole('status').last().innerText()).includes('was not changed'));
  await page.keyboard.press('Escape');
  check('editor edits kept', (await page.locator('.cm-content').innerText()).includes('// my edit'));
  // Import from playback: RUN a melody, then bring its notes into the sketch.
  await page.locator('.cm-content').press('Control+a'); await page.keyboard.insertText('$: note("c4 e4 g4 c5").s("triangle").gain(0.05)');
  await page.getByTestId('btn-run').click(); await page.getByTestId('engine-state').filter({ hasText: 'playing' }).waitFor({ timeout: 25000 });
  await page.getByTestId('btn-stop').click(); await ready();
  await page.getByTestId('btn-pianoroll').click();
  const beforeImport = JSON.stringify(await notes());
  await button('[ Import last playback ]').click();
  check('Import last playback brings quantized notes into one bar', JSON.stringify(await notes()) === JSON.stringify(['60/0/4', '64/4/4', '67/8/4', '72/12/4']));
  await button('[ Undo ]').click();
  check('Undo restores the sketch from before the import', JSON.stringify(await notes()) === beforeImport);
  await dialog.getByRole('button', { name: '[ Done ]', exact: true }).click();
  await page.evaluate(() => { navigator.clipboard.writeText = async () => { throw new Error('Clipboard blocked'); }; });
  await page.getByTestId('btn-copy').click();
  check('blocked clipboard offers selectable actual code', (await page.getByLabel('Code to copy').inputValue()).includes('note('));
  await page.keyboard.press('Escape');
  await page.getByTestId('btn-pianoroll').click(); await button('[ Clear sketch… ]').click(); await button('[ Keep sketch ]').click();
  check('cancel clear keeps sketch', (await code()).includes('note('));
  if (desktop) {
    await dialog.getByRole('button', { name: '[ Done ]', exact: true }).click();
    await page.waitForFunction(async () => Boolean((await window.desktopApp.saves.read()).values['beatexe.piano.v2']));
    const savedCode = await page.evaluate(async () => (await window.desktopApp.saves.read()).values['beatexe.piano.v2']);
    // This suite intentionally has unsaved synthetic tabs. Explicitly accept
    // the native discard guard for its reload rather than leave a modal waiting
    // for the desktop user. The saved v2 sketch is the restart assertion.
    await app.evaluate(({ dialog }) => { globalThis.__pianoDialog = dialog.showMessageBoxSync; dialog.showMessageBoxSync = () => 1; });
    try { await page.reload(); } finally { await app.evaluate(({ dialog }) => { dialog.showMessageBoxSync = globalThis.__pianoDialog; delete globalThis.__pianoDialog; }); }
    await ready();await page.getByTestId('dialog-confirm').waitFor();
    check('native reload offers unsaved draft recovery',/restore|recover/i.test(await page.getByTestId('dialog').innerText()));
    await page.getByTestId('dialog-confirm').click();await page.getByTestId('dialog').waitFor({state:'detached'});
    await page.getByTestId('btn-pianoroll').click();
    check('native v2 sketch survives renderer restart', await page.evaluate(async () => (await window.desktopApp.saves.read()).values['beatexe.piano.v2']) === savedCode && (await code()).includes('note('));
  } else {
  await page.evaluate(() => { const original = Storage.prototype.setItem; Storage.prototype.setItem = function(k, v) { if (k === 'beatexe.piano.v2') throw new Error('Quota'); return original.call(this, k, v); }; });
  await clickCell(84, 15);
  await page.getByRole('alert').filter({ hasText: 'Sketch storage' }).waitFor();
  check('storage failure is explained and draft remains editable', (await notes()).includes('84/15/1') || (await notes()).some(n => n.startsWith('84/')));
  }
  if (!desktop) {
    const context = await browser.newContext();
    const corrupt = await context.newPage();
    await corrupt.addInitScript(() => localStorage.setItem('beatexe.piano.v1', '{broken'));
    await corrupt.goto('http://127.0.0.1:4185/');
    await corrupt.getByTestId('engine-state').filter({ hasText: 'ready' }).waitFor({ timeout: 60000 });
    await corrupt.getByTestId('btn-pianoroll').click();
    check('corrupt sketch is explained and preserved', await corrupt.getByRole('alert').filter({ hasText: 'original data is preserved' }).count() === 1 && await corrupt.evaluate(() => localStorage.getItem('beatexe.piano.v1')) === '{broken');
    await context.close();
    const migrate = await (await browser.newContext()).newPage();
    const v1 = JSON.stringify({ version: 1, bpm: 100, octave: 3, sound: 'sine', notes: [{ pitch: 0, start: 0, length: 4 }, { pitch: 12, start: 8, length: 2 }], drums: { bd: [0], sd: [], hh: [], cp: [] } });
    await migrate.addInitScript(value => { if (!localStorage.getItem('beatexe.piano.v1')) localStorage.setItem('beatexe.piano.v1', value); }, v1);
    await migrate.goto('http://127.0.0.1:4185/');
    await migrate.getByTestId('engine-state').filter({ hasText: 'ready' }).waitFor({ timeout: 60000 });
    await migrate.getByTestId('btn-pianoroll').click();
    const migrated = await migrate.locator('.pr-note').evaluateAll(list => list.map(n => `${n.dataset.midi}/${n.dataset.start}/${n.dataset.length}`).sort());
    check('format 1 sketches open in the new editor with the same notes; old draft untouched', JSON.stringify(migrated) === JSON.stringify(['48/0/4', '60/8/2']) && await migrate.evaluate(v => localStorage.getItem('beatexe.piano.v1') === v, v1) && await migrate.getByRole('button', { name: 'Kick step 1', exact: true }).getAttribute('aria-pressed') === 'true');
    await migrate.context().close();
  }
  check('no renderer errors', errors.length === 0);
  console.log(`${passed}/${passed} piano/copy checks passed (real ${desktop ? 'packaged desktop' : 'production browser'})`);
} finally {
  if (app) {
    // Only the isolated test window: avoid native unsaved prompts during cleanup.
    await app.evaluate(({ BrowserWindow, dialog }) => { dialog.showMessageBoxSync = () => 1; for (const win of BrowserWindow.getAllWindows()) win.webContents.on('will-prevent-unload', e => e.preventDefault()); });
    await app.close();
  }
  if (browser) await browser.close(); if (server) await new Promise(resolve => server.httpServer.close(resolve));
  if (profile) { assert.equal(path.dirname(profile), path.resolve(os.tmpdir())); assert.ok(path.basename(profile).startsWith('musico-piano-')); await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}
