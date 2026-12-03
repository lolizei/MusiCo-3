// Plugin Manager as its own tab: opening it changes nothing; auto-start shows
// what a plugin adds only when it is turned on, never audio. Run inside
// `unshare -rn` (isolated loopback) next to other threads' suites.
import { chromium } from '@playwright/test';
import { preview } from 'vite';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const RETRO = 'io.github.lolizei.experimental.retro-visualizer';
const STARTER = 'io.github.lolizei.experimental.beginner-toolkit';
let passed = 0;
const check = (name, value) => { assert.ok(value, name); passed++; console.log('PASS plugin manager tab: ' + name); };
const server = await preview({ preview: { host: '127.0.0.1', port: 4236, strictPort: true } });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('https://**/*', r => r.request().url().endsWith('strudel.json') ? r.fulfill({ json: {} }) : r.abort());
  await page.goto('http://127.0.0.1:4236/');
  const ready = () => page.getByTestId('engine-state').filter({ hasText: 'ready' }).waitFor({ timeout: 60000 });
  await ready();
  const settings = () => page.evaluate(() => localStorage.getItem('beatexe.settings.v1'));
  const states = () => page.locator('.plugin-row').evaluateAll(rows => rows.map(r => `${r.dataset.testid}:${r.className}`));
  const before = await settings();
  await page.getByTestId('btn-plugins').click();
  const dialog = page.getByRole('dialog');
  await dialog.getByText('Looking around here changes nothing').waitFor();
  const opened = await states();
  check('Plugin Manager opens from the toolbar as its own panel', await dialog.locator('.plugin-row').count() >= 10);
  check('opening it switches nothing on and saves nothing', opened.every(s => !s.includes('experimental') || s.includes('plugin-disabled')) && await settings() === before);
  check('rows show descriptions and on/off state', (await dialog.getByTestId(`plugin-${RETRO}`).innerText()).includes('off') && await dialog.locator('.plugin-description').count() >= 10);
  await dialog.getByTestId(`plugin-${RETRO}`).locator('.plugin-name').click();
  check('details list settings (shown even while off)', await dialog.locator('[data-setting]').count() > 0 && (await dialog.innerText()).includes('Changes apply when the plugin is on'));
  await dialog.getByTestId(`plugin-${RETRO}`).locator('.plugin-switch').click();
  await dialog.getByRole('status').filter({ hasText: 'Auto-start' }).waitFor();
  check('auto-start shows the plugin view right away', (await dialog.getByRole('status').filter({ hasText: 'Auto-start' }).innerText()).includes('Playback view'));
  check('turning a plugin on never starts audio', (await page.getByTestId('engine-state').innerText()).includes('ready'));
  await page.keyboard.press('Escape');
  const viewId = await page.getByLabel('Playback view', { exact: true }).inputValue();
  check('the Playback panel is showing the new view', !['spectrum', 'notes', 'piano'].includes(viewId) && await page.getByTestId('visualizer-text').count() === 1);
  // Auto-start off: turning on a snippet plugin leaves the layout alone.
  await page.getByTestId('btn-plugins').click();
  await dialog.getByLabel(/Auto-start when I turn a plugin on/).uncheck();
  await dialog.getByTestId(`plugin-${STARTER}`).locator('.plugin-switch').click();
  check('with auto-start off, turning on only switches the plugin on', (await dialog.getByRole('status').filter({ hasText: 'is on' }).innerText()).endsWith('is on.'));
  await page.keyboard.press('Escape');
  // Palette and terminal open the same tab.
  await page.getByTestId('btn-palette').click(); await page.keyboard.type('plugin manager'); await page.keyboard.press('Enter');
  await dialog.getByText('Looking around here changes nothing').waitFor();
  check('command palette opens the Plugin Manager', true);
  await page.keyboard.press('Escape');
  const input = page.getByTestId('terminal-input'); await input.fill('pm'); await input.press('Enter');
  await dialog.getByText('Looking around here changes nothing').waitFor();
  check('terminal command pm opens the Plugin Manager', true);
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 800 });
    check(`${width}px window has no horizontal page overflow`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await mkdir('tests/smoke/artifacts', { recursive: true });
  await page.screenshot({ path: 'tests/smoke/artifacts/plugin-manager-tab-390.png' });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.keyboard.press('Escape');
  // Restart: choices persist, nothing re-applies or plays.
  await page.reload(); await ready();
  await page.getByTestId('btn-plugins').click();
  check('switched-on plugins load again on restart', (await dialog.getByTestId(`plugin-${RETRO}`).getAttribute('class')).includes('plugin-active') && (await dialog.getByTestId(`plugin-${STARTER}`).getAttribute('class')).includes('plugin-active'));
  check('auto-start preference persists and restart plays nothing', !(await dialog.getByLabel(/Auto-start when I turn a plugin on/).isChecked()) && (await page.getByTestId('engine-state').innerText()).includes('ready'));
  check('no renderer errors', errors.length === 0);
  console.log(`${passed}/${passed} plugin manager tab checks passed`);
} finally {
  await browser.close(); await server.httpServer.close();
}
