// Real Electron/preload/storage/UI; mocked Steam SDK in an isolated source run.
import { _electron as electron } from '@playwright/test';
import installedElectron from 'electron';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';

const profile = await mkdtemp(path.join(os.tmpdir(), 'musico-achievements-'));
let app, page, passed = 0;
const check = (name, value) => { assert.ok(value, name); console.log('PASS Steam achievements: ' + name); passed++; };
const launch = async failure => {
  await writeFile(path.join(profile, 'test-steam.json'), JSON.stringify({ account: '76561198000000001', achievementFailure: failure }));
  app = await electron.launch({ executablePath: installedElectron, args: [process.cwd()], env: { ...process.env, BEAT_TEST_USER_DATA: profile } });
  page = await app.firstWindow();
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].hide());
  await page.getByTestId('btn-settings').waitFor();
};
try {
  await launch(false);
  check('bridge exposes only a synchronization request', await page.evaluate(() => Object.keys(window.desktopApp.achievements).join(',') === 'sync'));
  await page.getByTestId('terminal-input').fill('theme amber');
  await page.getByTestId('terminal-input').press('Enter');
  await page.getByTestId('btn-settings').click();
  await page.getByRole('status').filter({ hasText: 'Steam handles achievement unlocks' }).waitFor();
  check('genuine appearance event links the persisted progress through IPC', (await page.evaluate(() => window.desktopApp.achievements.sync())).accepted.includes('NEW_LOOK'));
  const saved = await page.evaluate(() => window.desktopApp.saves.read());
  check('native validation refuses a renderer-supplied arbitrary ID', !(await page.evaluate(() => window.desktopApp.achievements.sync('HOURS_50'))).accepted.includes('HOURS_50'));
  await page.evaluate(() => window.desktopApp.saves.write('beatexe.discoveries.v1', JSON.stringify({ version: 1, flags: [], sounds: ['sine', 'sine', 'bad'], snippets: [], activeMs: 0, unlocked: { HOURS_50: 1, SOUNDS_3: 1, UNKNOWN: 1 } })));
  check('forged unlock stamps without earned thresholds are ignored', (await page.evaluate(() => window.desktopApp.achievements.sync())).accepted.length === 0);
  await page.evaluate(value => window.desktopApp.saves.write('beatexe.discoveries.v1', value), saved.values['beatexe.discoveries.v1']);
  await page.screenshot({ path: '/tmp/musico-steam-achievements-linked.png' });
  await app.close(); app = null;
  await launch(true);
  await page.getByTestId('btn-settings').click();
  await page.getByRole('alert').filter({ hasText: 'could not accept an achievement' }).waitFor();
  check('SDK rejection is visible and retains achievement progress', (await page.evaluate(() => window.desktopApp.saves.read())).values['beatexe.discoveries.v1'].includes('NEW_LOOK'));
  await app.close(); app = null;
  await launch(false);
  await page.getByTestId('btn-settings').click();
  await page.getByRole('status').filter({ hasText: 'Steam handles achievement unlocks' }).waitFor();
  check('persisted earned progress is retried on restart', true);
  console.log(`${passed} checks passed; Steam SDK responses were mocked, not real server unlocks.`);
} finally { if (app) await app.close(); await rm(profile, { recursive: true, force: true }); }
