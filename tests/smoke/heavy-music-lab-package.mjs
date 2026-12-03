// Heavy Music Lab in an extracted Linux package (not the source build):
// launches the packaged executable with a disposable BEAT_TEST_USER_DATA
// profile, checks the build string, the Next identity with Steam off, that the
// lab is off by default, and that one complete example per collection opens
// in its own tab, plays only on RUN and is audible without clipping. Run it
// inside a private network namespace to prove it works offline.
// Usage: node --import tsx tests/smoke/heavy-music-lab-package.mjs <extracted MusiCo-3 dir> <expected build id>
// Automated measurement is not listening.
import { _electron as electron } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { installHeavyMeter, summarize } from './heavy-audio-meter.mjs';
import heavy, { HEAVY_PACKS } from '../../src/plugins/installed/experimental-heavy-music-lab/index.ts';

const [dir, buildId] = process.argv.slice(2);
assert.ok(dir && buildId, 'usage: <extracted MusiCo-3 dir> <expected build id>');
const profile = await mkdtemp(path.join(os.tmpdir(), 'heavy-package-'));
const ID = heavy.manifest.id;
let passed = 0;
const check = (name, ok, detail = '') => { assert.ok(ok, `${name} ${detail}`); console.log(`PASS heavy-package: ${name}${detail ? ` (${detail})` : ''}`); passed++; };
const app = await electron.launch({ executablePath: path.join(dir, 'musico-3'), args: [], env: { ...process.env, BEAT_TEST_USER_DATA: profile } });
try {
  await app.context().addInitScript(installHeavyMeter);
  const page = await app.firstWindow();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.reload();
  const state = page.getByTestId('engine-state');
  const content = page.locator('.cm-content');
  await state.filter({ hasText: 'ready' }).waitFor({ timeout: 60000 });
  const notice = page.getByRole('button', { name: '[Dismiss sound notice]' });
  await notice.waitFor({ timeout: 8000 }).then(() => notice.click(), () => {});

  const title = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getTitle());
  check('packaged build string in the window title', title.includes(buildId), title);
  check('userData is the disposable profile', (await app.evaluate(({ app }) => app.getPath('userData'))) === profile);
  check('packaged app, not the source build', await app.evaluate(({ app }) => app.isPackaged));

  const openSettings = async term => {
    await content.click(); await page.keyboard.press('Control+,');
    const search = page.getByPlaceholder('Theme, audio, shortcuts, saves…'); await search.waitFor(); await search.fill(term);
  };
  await openSettings('plugins');
  const row = page.locator('.plugin-manager').getByTestId(`plugin-${ID}`);
  check('Heavy Music Lab is listed and OFF by default', (await row.locator('.plugin-state').innerText()).includes('OFF'));
  await page.keyboard.press('Escape');
  await page.getByTestId('btn-settings').click();
  await page.getByRole('button', { name: '[ Save details & recovery ]', exact: true }).click();
  check('Steam is switched off in this build', (await page.getByRole('dialog').innerText()).includes('Steam integration is switched off'));
  await page.keyboard.press('Escape');

  await openSettings('plugins');
  await row.locator('.plugin-switch').click();
  check('switched on', (await row.locator('.plugin-state').innerText()).includes('ON'));
  await page.keyboard.press('Escape');
  check('switching on plays nothing', (await state.innerText()).includes('ready'));

  await page.getByRole('tab', { name: 'snippets', exact: true }).click();
  await page.getByLabel('Find a snippet').fill('heavy ·');
  const total = HEAVY_PACKS.flatMap(p => p.snippets).length;
  check('all lab snippets listed with offline requirements', await page.locator('.snippet-list .snippet').count() === total
    && (await page.locator('.snippet-list [data-testid=snippet-availability]').allInnerTexts()).every(t => t === 'Offline · bundled sound'), `${total}`);

  const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const pack of HEAVY_PACKS) {
    const example = pack.snippets.find(s => s.code.includes('setcpm('));
    const tabs = await page.locator('.project-tablist [role=tab]').count();
    await page.getByRole('button', { name: new RegExp(`^${escape(example.category)} ${escape(example.label)}`) }).click();
    await page.waitForTimeout(300);
    check(`${example.label}: opens in a new tab without playing`, await page.locator('.project-tablist [role=tab]').count() === tabs + 1 && (await state.innerText()).includes('ready'));
    await page.evaluate(() => window.__heavyReset());
    await page.getByTestId('btn-run').click();
    await state.filter({ hasText: 'playing' }).waitFor({ timeout: 15000 });
    await page.waitForTimeout(4000);
    const m = summarize(await page.evaluate(() => window.__heavy));
    const log = await page.getByTestId('terminal-log').innerText();
    check(`${example.label}: plays offline after RUN, finite, no clipping`, m.nonzero > 100 && m.nonfinite === 0 && m.clipped === 0 && m.peak <= 0.6 && !/ERROR DETECTED|ERROR WHILE PLAYING/.test(log), `peak ${m.peakDb} dBFS, rms ${m.rmsDb} dB`);
    await content.press('Control+.');
    await page.waitForTimeout(800);
    check(`${example.label}: STOP stops playback`, !(await state.innerText()).includes('playing'));
  }
  check('no page errors', errors.length === 0, errors.join(' | '));
  console.log(`heavy-package: ${passed} checks passed`);
} finally {
  await app.close();
  await rm(profile, { recursive: true, force: true });
  check('disposable profile removed', !(await readdir(os.tmpdir())).includes(path.basename(profile)));
}
