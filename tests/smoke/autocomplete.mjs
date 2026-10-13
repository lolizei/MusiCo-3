// Test the exact packaged editor without touching the owner's live session.
import { _electron as electron } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const profile = await mkdtemp(path.join(os.tmpdir(), 'musico-completion-'));
let app, page, passed = 0;
const check = (name, value) => { assert.ok(value, name); console.log(`PASS autocomplete: ${name}`); passed++; };
try {
  app = await electron.launch({ executablePath: path.resolve(process.argv[2]), env: { ...process.env, BEAT_TEST_USER_DATA: profile } });
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].hide());
  page = await app.firstWindow();
  await page.getByTestId('engine-state').filter({ hasText: 'ready' }).waitFor({ timeout: 60000 });
  const content = page.locator('.cm-content');
  const suggestions = page.locator('.cm-tooltip-autocomplete');
  const code = async text => { await content.press('Control+a'); await page.keyboard.insertText(text); };
  const open = async () => { await content.press('Control+Space'); await suggestions.waitFor(); await page.waitForTimeout(150); };
  await code('set'); await open(); await content.press('Tab');
  check('Tab inserts setcpm', await content.innerText() === 'setcpm');
  check('Tab retains editor focus', await content.evaluate(el => el === document.activeElement));
  await code('set'); await open(); await content.press('ArrowDown');
  check('Down selects setcps', (await suggestions.locator('[aria-selected=true]').innerText()).startsWith('setcps'));
  await content.press('ArrowUp');
  check('Up selects setcpm', (await suggestions.locator('[aria-selected=true]').innerText()).startsWith('setcpm'));
  await content.press('ArrowDown'); await content.press('Tab');
  check('Tab inserts arrow-selected setcps', await content.innerText() === 'setcps');
  await code('s("bd").gai'); await open(); await content.press('Tab');
  check('Tab inserts method gain', await content.innerText() === 's("bd").gain');
  await code('');
  for (let i = 0; i < 8; i++) await content.press('Tab');
  check('repeated Tab indents and retains focus', (await content.textContent()).length === 16 && await content.evaluate(el => el === document.activeElement));
  await content.press('Shift+Tab');
  check('Shift+Tab outdents and retains focus', (await content.textContent()).length === 14 && await content.evaluate(el => el === document.activeElement));
  await content.press('Escape'); await content.press('Tab');
  check('Escape then Tab provides keyboard exit', await content.evaluate(el => el !== document.activeElement));
  console.log(`${passed} packaged autocomplete checks passed`);
} finally {
  if (app) { page?.on('dialog', dialog => { void dialog.accept().catch(() => {}); }); await app.close(); }
  assert.equal(path.dirname(profile), path.resolve(os.tmpdir()));
  assert.ok(path.basename(profile).startsWith('musico-completion-'));
  await rm(profile, { recursive: true, force: true });
}
