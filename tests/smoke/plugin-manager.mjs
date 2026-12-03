// Settings → Plugins in a real browser: keyboard-only use, on/off without
// reload, plugin settings, favorites, persistence across reload, small window.
import { chromium } from '@playwright/test';
import { preview } from 'vite';
import assert from 'node:assert/strict';

const server = await preview({ preview: { host: '127.0.0.1', port: 4231, strictPort: true } });
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
let passed = 0;
const check = (name, ok) => { assert.ok(ok, name); console.log(`PASS plugin-manager: ${name}`); passed++; };
const RETRO = 'io.github.lolizei.experimental.retro-visualizer';
const ready = () => page.getByTestId('engine-state').filter({ hasText: 'ready' }).waitFor({ timeout: 60000 });
const openPlugins = async () => {
  await page.locator('.cm-content').click();
  await page.keyboard.press('Control+,');
  const search = page.getByPlaceholder('Theme, audio, shortcuts, saves…');
  await search.waitFor();
  await search.fill('plugins');
  await page.getByRole('navigation', { name: 'Settings sections' }).getByRole('button', { name: 'Plugins', exact: true }).waitFor();
};
const viewOptions = () => page.getByLabel('Playback view', { exact: true }).locator('option').evaluateAll(o => o.map(x => x.value));
try {
  await page.route('https://**/*', r => r.abort());
  await page.goto('http://127.0.0.1:4231/');
  await ready();
  check('no plugins field is written to settings before a plugin choice', await page.evaluate(() => !('plugins' in JSON.parse(localStorage.getItem('beatexe.settings.v1') ?? '{}'))));

  await openPlugins();
  const manager = page.locator('.plugin-manager');
  check('manager lists built-in and experimental plugins', await manager.getByTestId('plugin-musico.core-themes').isVisible() && await manager.getByTestId(`plugin-${RETRO}`).isVisible());
  check('built-ins are marked always on and have no switch', await manager.getByTestId('plugin-musico.core-themes').getByText('always on').isVisible() && await manager.getByTestId('plugin-musico.core-themes').locator('.plugin-switch').count() === 0);
  check('experimental plugins start off', (await manager.getByTestId(`plugin-${RETRO}`).locator('.plugin-state').innerText()).includes('OFF'));

  // Keyboard only: search, expand details, switch on.
  await manager.getByPlaceholder('name, kind or capability').focus();
  await page.keyboard.type('retro');
  check('search filters the list', await manager.locator('.plugin-row').count() === 1);
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
  check('Tab reaches the plugin name button', await page.evaluate(() => document.activeElement?.classList.contains('plugin-name')));
  await page.keyboard.press('Enter');
  const row = manager.getByTestId(`plugin-${RETRO}`);
  check('Enter expands details with what it adds and whether it runs code', (await row.locator('.plugin-details').innerText()).includes('Playback view: retro-bars') && (await row.innerText()).includes('Plugin code'));
  await page.keyboard.press('Tab');
  check('the next Tab stop is the on/off switch', await page.evaluate(() => document.activeElement?.classList.contains('plugin-switch')));
  await page.keyboard.press('Enter');
  check('switching on needs no reload', (await row.locator('.plugin-state').innerText()).includes('ON') && await row.locator('.plugin-switch').getAttribute('aria-pressed') === 'true');
  await row.locator('[data-setting=charset] select').selectOption('ascii');
  check('plugin settings change and show', await row.locator('[data-setting=charset] select').inputValue() === 'ascii');
  await page.keyboard.press('Escape');

  // The contributed view is usable at once, and can be a favorite.
  // Auto-start (on by default) already showed the panel with the new view.
  check('auto-start showed the plugin view', await page.getByRole('button', { name: '[hide playback]', exact: true }).count() === 1 && await page.getByLabel('Playback view', { exact: true }).inputValue() === 'retro-bars');
  check('the plugin view appears in the Playback menu', (await viewOptions()).includes('retro-bars'));
  await page.getByLabel('Playback view', { exact: true }).selectOption('retro-bars');
  await page.getByRole('button', { name: 'Add this view to favorites', exact: true }).click();
  check('favorite views are listed first', (await page.getByLabel('Playback view', { exact: true }).locator('optgroup').first().getAttribute('label')) === '★ favorites');
  await page.locator('.cm-content').click(); await page.locator('.cm-content').press('Control+a');
  await page.keyboard.insertText('$: note("c3 e3 g3").s("triangle").gain(.08)');
  await page.locator('.cm-content').press('Control+Enter');
  await page.getByTestId('engine-state').filter({ hasText: 'playing' }).waitFor();
  await page.waitForTimeout(800);
  check('the plugin view draws frames while playing', Number(await page.getByTestId('visualizer-text').getAttribute('data-frames')) > 5);
  await page.locator('.cm-content').press('Control+.');

  // Snippet favorites.
  await page.getByRole('tab', { name: 'snippets', exact: true }).click();
  await page.getByRole('button', { name: 'Add backbeat to favorites', exact: true }).click();
  await page.locator('#snippet-category').selectOption('favorites');
  check('★ favorites shows starred snippets only', await page.locator('.snippet-list .snippet').count() === 1);

  // Everything persists across a reload.
  await page.reload();
  await ready();
  // The unsaved test song offers recovery; decline it (it is test data).
  const recover = page.getByRole('dialog').filter({ hasText: 'recover work?' });
  if (await recover.isVisible()) await recover.getByRole('button', { name: 'discard' }).click();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('beatexe.settings.v1')).plugins);
  check('choices are saved in the optional plugins field', saved.enabled[RETRO] === true && saved.settings[RETRO].charset === 'ascii' && saved.favorites.views.includes('retro-bars') && saved.favorites.snippets.includes('backbeat'));
  check('after reload the plugin view is still selected', await page.getByLabel('Playback view', { exact: true }).inputValue() === 'retro-bars');

  // Switch off again: its view disappears and the selection falls back.
  await openPlugins();
  await page.locator('.plugin-manager').getByTestId(`plugin-${RETRO}`).locator('.plugin-switch').click();
  await page.keyboard.press('Escape');
  check('switching off removes the view without reload', !(await viewOptions()).includes('retro-bars'));
  check('the Playback selection falls back to Spectrum', await page.getByLabel('Playback view', { exact: true }).inputValue() === 'spectrum');

  // Small window.
  await page.setViewportSize({ width: 390, height: 800 });
  await openPlugins();
  const narrow = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, inner: innerWidth, switchVisible: !!document.querySelector('.plugin-switch')?.getBoundingClientRect().width }));
  check('390px: no horizontal overflow and switches stay reachable', narrow.scroll <= narrow.inner && narrow.switchVisible);
  await page.screenshot({ path: 'tests/smoke/artifacts/plugin-manager-390.png' }).catch(() => {});
  check('no page errors', errors.length === 0);
  console.log(`PASS plugin-manager: ${passed} checks`);
} finally { await browser.close(); await server.close(); }
