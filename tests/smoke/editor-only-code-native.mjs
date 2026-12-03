// User's constant-based hardtekk pattern; native Next, disposable profile only.
import { _electron as electron } from '@playwright/test';
import { extractFile } from '@electron/asar';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
const executablePath = path.resolve(process.argv[2]);
const identity = await import('data:text/javascript;base64,' + extractFile(path.join(path.dirname(executablePath), 'resources/app.asar'), 'desktop/variant.mjs').toString('base64'));
assert.equal(identity.STEAM_WRITES_ENABLED, false);
const profile = await mkdtemp(path.join(os.tmpdir(), 'musico-code-highlights-'));
let app;
try {
  app = await electron.launch({ executablePath, env: { ...process.env, BEAT_TEST_USER_DATA: profile } });
  const page = await app.firstWindow();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.getByTestId('engine-state').filter({ hasText: 'ready' }).waitFor({ timeout: 60000 });
  const editor = page.locator('.cm-content');
  await editor.fill(`window.__runs=(window.__runs||0)+1;
const BPM = 190
const ROOT = 'g1'
const ROLL = '[~ x x x]*4'
setcpm(BPM / 4)
$: note(ROOT).struct('x*4').s("sine").penv(48).pdecay(.025).decay(.11).sustain(0).distort(5).distortvol(.25)
$: note(ROOT).add(note(12)).struct(ROLL).s("sawtooth").lpf(700).penv(2).pdecay(.05).decay(.06).sustain(0).release(.01).gain(.32)`);
  await page.getByTestId('btn-run').click();
  await page.locator('.cm-beat-playing-token').first().waitFor();
  await page.getByTestId('btn-editor-only').click();
  await page.locator('.cm-beat-playing-token').first().waitFor();
  const seen = new Set();
  for (let i = 0; i < 60; i++) { for (const text of await page.locator('.cm-beat-playing-token').allTextContents()) seen.add(text); await page.waitForTimeout(25); }
  assert.ok(seen.has('sine') && seen.has('sawtooth'), JSON.stringify([...seen]));
  assert.ok(await page.locator('.cm-beat-playing-line').count());
  assert.equal(await page.evaluate(() => window.__runs), 1);
  await page.getByTestId('btn-settings').click();
  await page.getByLabel('Show live code highlights in editor-only mode', { exact: true }).uncheck();
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  assert.equal(await page.locator('.cm-beat-playing-token').count(), 0);
  await page.getByTestId('btn-settings').click();
  await page.getByRole('button', { name: '[Follow normal editor highlights]', exact: true }).click();
  await page.keyboard.press('Escape');
  await page.locator('.cm-beat-playing-token').first().waitFor();
  assert.equal(await page.evaluate(() => window.__runs), 1);
  await page.screenshot({ path: '/tmp/musico-editor-only-code-fixed.png' });
  assert.deepEqual(errors, []);
  console.log('PASS native editor-only: 190 BPM constant-based two-voice pattern highlights both synth tokens and lines; inherited/on/off settings work without re-running code.');
} finally {
  if (app) { await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach(w => w.destroy())).catch(() => {}); await app.close(); }
  await rm(profile, { recursive: true, force: true });
}
