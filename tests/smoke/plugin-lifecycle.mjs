// Switching a plugin off while its contribution is selected or playing:
// the UI falls back, no analyser/timer/RAF is left behind, music the user
// started keeps its normal RUN/STOP behaviour, and switching on again works.
import { chromium } from '@playwright/test';
import { preview } from 'vite';
import assert from 'node:assert/strict';

const server = await preview({ preview: { host: '127.0.0.1', port: 4233, strictPort: true } });
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 850 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
let passed = 0;
const check = (name, ok, detail = '') => { assert.ok(ok, `${name} ${detail}`); console.log(`PASS plugin-lifecycle: ${name}${detail ? ` (${detail})` : ''}`); passed++; };
const RETRO = 'io.github.lolizei.experimental.retro-visualizer';
const TOOLKIT = 'io.github.lolizei.experimental.beginner-toolkit';

// Count analysers, their disconnections, intervals and RAF callbacks (test-only probes).
await page.addInitScript(() => {
  const probe = window.__probe = { analysers: 0, analyserDisconnects: 0, intervals: new Set(), raf: 0 };
  const create = AudioContext.prototype.createAnalyser;
  AudioContext.prototype.createAnalyser = function () { probe.analysers++; const node = create.call(this); const disconnect = node.disconnect.bind(node); node.disconnect = (...a) => { probe.analyserDisconnects++; return disconnect(...a); }; return node; };
  const setI = window.setInterval, clearI = window.clearInterval;
  window.setInterval = (...a) => { const id = setI(...a); probe.intervals.add(id); return id; };
  window.clearInterval = id => { probe.intervals.delete(id); return clearI(id); };
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = cb => raf(t => { probe.raf++; cb(t); });
});
const probe = () => page.evaluate(() => ({ analysers: window.__probe.analysers, disconnects: window.__probe.analyserDisconnects, intervals: window.__probe.intervals.size, raf: window.__probe.raf }));
const rafRate = async () => { const a = await probe(); await page.waitForTimeout(2000); const b = await probe(); return (b.raf - a.raf) / 2; };
const setPlugin = async (id, on) => {
  await page.locator('.cm-content').click();
  await page.keyboard.press('Control+,');
  await page.getByRole('navigation', { name: 'Settings sections' }).getByRole('button', { name: 'Plugins', exact: true }).click();
  const row = page.locator('.plugin-manager').getByTestId(`plugin-${id}`);
  if ((await row.locator('.plugin-switch').getAttribute('aria-pressed') === 'true') !== on) await row.locator('.plugin-switch').click();
  await page.keyboard.press('Escape');
};
const state = () => page.getByTestId('engine-state').innerText();
const frames = () => page.getByTestId('visualizer-text').getAttribute('data-frames').then(Number);
try {
  await page.route('https://**/*', r => r.abort());
  await page.goto('http://127.0.0.1:4233/');
  await page.getByTestId('engine-state').filter({ hasText: 'ready' }).waitFor({ timeout: 60000 });

  // A plugin view selected while music plays, then switched off.
  await setPlugin(RETRO, true);
  // Plugin auto-start (default on) shows the panel; open it only if it is still hidden.
  if (await page.getByRole('button', { name: '[show playback]', exact: true }).count()) await page.getByRole('button', { name: '[show playback]', exact: true }).click();
  await page.getByLabel('Playback view', { exact: true }).selectOption('retro-bars');
  const content = page.locator('.cm-content');
  await content.click(); await content.press('Control+a'); await page.keyboard.insertText('$: note("c3 e3 g3 c4").s("triangle").gain(.08)');
  await content.press('Control+Enter');
  await page.getByTestId('engine-state').filter({ hasText: 'playing' }).waitFor();
  await page.waitForTimeout(1500);
  const before = await probe(), rateBefore = await rafRate(), framesBefore = await frames();
  await setPlugin(RETRO, false);
  await page.waitForTimeout(1500);
  check('switching off a selected view keeps the music playing', (await state()).includes('playing'));
  check('the Playback view falls back to Spectrum at once', await page.getByLabel('Playback view', { exact: true }).inputValue() === 'spectrum');
  check('the fallback view keeps drawing', (await frames()) > framesBefore);
  const after = await probe(), rateAfter = await rafRate();
  check('no extra analyser stays connected', after.analysers - after.disconnects <= before.analysers - before.disconnects, JSON.stringify({ before, after }));
  check('no extra interval is left running', after.intervals <= before.intervals, `${before.intervals} → ${after.intervals}`);
  check('no extra animation loop is left running', rateAfter <= rateBefore * 1.2 + 5, `${rateBefore}/s → ${rateAfter}/s`);

  // Repeated on/off while playing: still exactly one copy of the view, no growth.
  for (let i = 0; i < 3; i++) { await setPlugin(RETRO, true); await setPlugin(RETRO, false); }
  await setPlugin(RETRO, true);
  const options = await page.getByLabel('Playback view', { exact: true }).locator('option').evaluateAll(o => o.map(x => x.value));
  check('after 4 on/off cycles the view is listed once', options.filter(v => v === 'retro-bars').length === 1);
  await page.getByLabel('Playback view', { exact: true }).selectOption('retro-bars');
  await page.waitForTimeout(800);
  const cycled = await probe();
  check('cycles leave no analysers or intervals behind', cycled.analysers - cycled.disconnects <= before.analysers - before.disconnects && cycled.intervals <= before.intervals, JSON.stringify(cycled));
  check('re-enabled view draws again', (await frames()) > 0);
  await content.press('Control+.');
  await page.getByTestId('engine-state').filter({ hasText: 'ready' }).waitFor();

  // A previewing snippet from a plugin pack, then the pack is switched off.
  await setPlugin(TOOLKIT, true);
  await page.getByRole('tab', { name: 'snippets', exact: true }).click();
  await page.getByRole('button', { name: 'Preview toolkit: four-note melody', exact: true }).click();
  await page.getByTestId('engine-state').filter({ hasText: 'playing' }).waitFor();
  await setPlugin(TOOLKIT, false);
  check('the pack’s snippets disappear from the guide', await page.getByRole('button', { name: 'Preview toolkit: four-note melody', exact: true }).count() === 0);
  check('a preview the user started is not cut off silently, and STOP still works', (await state()).includes('playing'));
  await content.press('Control+.');
  await page.getByTestId('engine-state').filter({ hasText: 'ready' }).waitFor();
  check('STOP returns to ready', (await state()).includes('ready'));
  check('no page errors', errors.length === 0, errors.join(' | '));
  console.log(`PASS plugin-lifecycle: ${passed} checks`);
} finally { await browser.close(); await server.close(); }
