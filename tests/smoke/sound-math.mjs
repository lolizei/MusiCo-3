import { requireSteamDisabledPackage } from './native-test-package.mjs';
import { chromium, _electron as electron } from '@playwright/test';
import { preview } from 'vite';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { installOutputMeter } from './audio-probe.mjs';
let server, browser, app, profile;
let passed = 0;
const check = (name, result) => { assert.ok(result, name); passed++; console.log('PASS sound math: ' + name); };
try {
  let page;
  if (process.argv[2]) {
    await requireSteamDisabledPackage(process.argv[2]);
    profile = await mkdtemp(path.join(os.tmpdir(), 'musico-math-'));
    app = await electron.launch({ executablePath: path.resolve(process.argv[2]), env: { ...process.env, BEAT_TEST_USER_DATA: profile } });
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].hide());
    page = await app.firstWindow();
    await page.evaluate(installOutputMeter);
  } else {
    server = await preview({ preview: { host: '127.0.0.1', port: 4190, strictPort: true } });
    browser = await chromium.launch(); page = await browser.newPage();
    await page.addInitScript(installOutputMeter);
    await page.goto('http://127.0.0.1:4190/');
  }
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const ready = () => page.getByTestId('engine-state').filter({ hasText: 'ready' }).waitFor({ timeout: 60000 });
  await ready();
  const original = await page.locator('.cm-content').innerText();
  await page.getByTestId('btn-sound-math').click();
  const dialog = page.getByRole('dialog');
  check('ten requested style starters are available', await page.getByLabel('Math style').locator('option').count() === 10);
  const oldPath = await page.locator('.sound-math-graph polyline').getAttribute('points');
  await page.getByRole('group', { name: 'Math curve' }).getByRole('button', { name: 'decay' }).click();
  check('formula graph changes with actual control settings', oldPath !== await page.locator('.sound-math-graph polyline').getAttribute('points'));
  check('graph is labeled as a formula and event sampling is explained', (await dialog.innerText()).includes('not measured audio') && (await dialog.innerText()).includes("bass note's start"));
  await page.route('https://**/*', route => route.abort());
  for (const genre of await page.getByLabel('Math style').locator('option').evaluateAll(options => options.map(o => o.value))) {
    await page.getByLabel('Math style').selectOption(genre);
    await page.evaluate(() => { window.__levels = { peak: 0, readings: 0, nonzero: 0, clipped: 0 }; });
    await dialog.getByRole('button', { name: '[▶ PREVIEW]', exact: true }).click();
    await page.getByTestId('engine-state').filter({ hasText: 'playing' }).waitFor({ timeout: 60000 });
    await page.waitForFunction(() => window.__levels.nonzero > 0, undefined, { timeout: 15000 });
    await page.waitForTimeout(1800);
    const levels = await page.evaluate(() => window.__levels);
    check(`${genre} produces offline final output without full-scale samples during observation`, levels.peak > 0 && levels.clipped === 0);
    await dialog.getByRole('button', { name: '[■ STOP]', exact: true }).click(); await ready();
  }
  await dialog.getByRole('button', { name: '[▶ PREVIEW]', exact: true }).click();
  await page.getByTestId('sound-math-playhead').waitFor({ state: 'attached', timeout: 20000 });
  check('playhead and live value follow the real scheduler during preview', /bar \d\.\d · filter cutoff \d+ Hz/.test(await page.getByTestId('sound-math-status').innerText()));
  await page.getByRole('button', { name: /^Stutter gate/ }).click();
  await page.waitForTimeout(900);
  check('recipe edits update the playing preview without stopping it', (await page.getByTestId('engine-state').innerText()).includes('playing') && (await page.getByTestId('sound-math-status').innerText()).includes('bass volume'));
  check('explanation describes what you hear for the current settings', /choppy gate/.test(await dialog.innerText()) && /notes per bar/.test(await dialog.innerText()));
  await dialog.getByRole('button', { name: '[■ STOP]', exact: true }).click(); await ready();
  await page.getByRole('button', { name: /^Wobble bass/ }).click();
  check('editing while stopped never starts playback', (await page.getByTestId('engine-state').innerText()).includes('ready'));
  await dialog.getByRole('button', { name: '[▶ PREVIEW]', exact: true }).click();
  await page.getByTestId('engine-state').filter({ hasText: 'playing' }).waitFor();
  await page.keyboard.press('Escape');
  await ready();
  check('closing Sound Math stops its own preview', !(await dialog.isVisible()));
  await page.getByTestId('btn-sound-math').click();
  for (const target of ['volume', 'pan', 'filter']) {
    await page.getByLabel('Math target').selectOption(target);
    await dialog.getByRole('button', { name: '[▶ PREVIEW]', exact: true }).click();
    await page.getByTestId('engine-state').filter({ hasText: 'playing' }).waitFor();
    await page.waitForTimeout(700);
    await dialog.getByRole('button', { name: '[■ STOP]', exact: true }).click(); await ready();
  }
  check('previews preserve original editor code', await page.locator('.cm-content').innerText() === original);
  await page.getByRole('button', { name: '[ Draw your own curve ]', exact: true }).click();
  const beforeDraw = await page.getByLabel('Math generated code').inputValue();
  const box = await page.locator('.sound-math-drawing').boundingBox();
  assert.ok(box);
  await page.mouse.move(box.x + box.width * 0.1, box.y + box.height * 0.2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.85, box.y + box.height * 0.75, { steps: 20 });
  await page.mouse.up();
  check('mouse-drawn curve changes portable code and formula graph', beforeDraw !== await page.getByLabel('Math generated code').inputValue() && (await page.getByLabel('Math generated code').inputValue()).includes('const p = ['));
  await page.getByText('Edit individual curve points', { exact: true }).click();
  await page.getByLabel('Curve point 1', { exact: true }).focus();
  const beforeKey = await page.getByLabel('Curve point 1', { exact: true }).inputValue();
  await page.keyboard.press('Home'); await page.keyboard.press('ArrowRight');
  check('curve is editable with keyboard sliders', beforeKey !== await page.getByLabel('Curve point 1', { exact: true }).inputValue());
  await page.getByText('Sound design (deeper)', { exact: true }).click();
  await page.getByLabel('Bass sound', { exact: true }).selectOption('triangle');
  await page.getByLabel('Distortion', { exact: true }).fill('0.3');
  check('mouse sound controls update generated synth settings', (await page.getByLabel('Math generated code').inputValue()).includes('.shape(0.3)') && (await page.getByLabel('Math generated code').inputValue()).includes('.s("triangle").attack('));
  await page.evaluate(() => { window.__levels = { peak: 0, readings: 0, nonzero: 0, clipped: 0 }; });
  await dialog.getByRole('button', { name: '[▶ PREVIEW]', exact: true }).click();
  await page.waitForFunction(() => window.__levels.nonzero > 0, undefined, { timeout: 15000 });
  await page.waitForTimeout(1800);
  check('custom drawn sound produces real offline output without observed full-scale samples', await page.evaluate(() => window.__levels.peak > 0 && window.__levels.clipped === 0));
  await dialog.getByRole('button', { name: '[■ STOP]', exact: true }).click(); await ready();
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 850 });
    check(`${width}px panel fits without horizontal page overflow`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await mkdir('tests/smoke/artifacts', { recursive: true });
  await page.screenshot({ path: 'tests/smoke/artifacts/sound-math.png' });
  await page.getByRole('button', { name: '[ Create Strudel tab ]', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  check('creating a tab preserves old project and does not autoplay', (await page.locator('.cm-content').innerText()).includes('signal(t =>') && (await page.getByTestId('engine-state').innerText()).includes('ready'));
  check('no renderer or playback errors', !errors.length && !/ERROR WHILE PLAYING|Preview failed/.test(await page.getByTestId('terminal-log').innerText()));
  console.log(`${passed} sound math checks passed; listening remains manual`);
} finally {
  if (app) { await app.evaluate(({ dialog }) => { dialog.showMessageBoxSync = () => 1; }); await app.close(); }
  await browser?.close(); await server?.httpServer.close();
  if (profile) { assert.equal(path.dirname(profile), path.resolve(os.tmpdir())); assert.ok(path.basename(profile).startsWith('musico-math-')); await rm(profile, { recursive: true, force: true }); }
}
