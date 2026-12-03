import {selectControl} from './select-control.mjs';
// Focused native regression for v1 migration, v2 disk persistence and app restart.
// Refuse Steam-enabled packages; never use real profiles or accounts.
import { _electron as electron } from '@playwright/test';
import { extractFile } from '@electron/asar';
import { mkdtemp, rm, readdir } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
const executablePath = path.resolve(process.argv[2]);
const identity = await import('data:text/javascript;base64,' + extractFile(path.join(path.dirname(executablePath), 'resources/app.asar'), 'desktop/variant.mjs').toString('base64'));
assert.equal(identity.STEAM_WRITES_ENABLED, false);
const profile = await mkdtemp(path.join(os.tmpdir(), 'piano-native-regression-'));
const legacy = JSON.stringify({ version: 1, bpm: 120, octave: 3, sound: 'sine', notes: [{ pitch: 0, start: 0, length: 4 }], drums: { bd: [], sd: [], hh: [], cp: [] } });
let app, passed = 0;
const check = (name, ok) => { assert.ok(ok, name); passed++; console.log(`PASS native-storage: ${name}`); };
const boot = async () => {
  app = await electron.launch({ executablePath, env: { ...process.env, BEAT_TEST_USER_DATA: profile } });
  const page = await app.firstWindow();
  await page.getByTestId('engine-state').filter({ hasText: 'ready' }).waitFor({ timeout: 60000 });
  return page;
};
const close = async () => { await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach(w => w.destroy())); await app.close(); app = null; };
try {
  let page = await boot();
  await page.evaluate(value => window.desktopApp.saves.write('beatexe.piano.v1', value), legacy);
  await page.reload(); await page.getByTestId('engine-state').filter({ hasText: 'ready' }).waitFor();
  await page.getByTestId('btn-pianoroll').click();
  const code = page.getByLabel('Generated Strudel code');
  check('legacy draft migrates with its original pitch', (await code.inputValue()).includes('c3@4'));
  await selectControl(page,'Sketch length','8 bars');
  await selectControl(page,'Piano tempo','125');
  const expected = await code.inputValue();
  await page.getByRole('button', { name: '[ Done ]', exact: true }).click();
  await page.waitForFunction(async () => JSON.parse((await window.desktopApp.saves.read()).values['beatexe.piano.v2'] || '{}').bars === 8);
  const saved = await page.evaluate(() => window.desktopApp.saves.read());
  check('v2 is accepted by native save IPC', JSON.parse(saved.values['beatexe.piano.v2']).bpm === 125);
  check('v1 remains unchanged', saved.values['beatexe.piano.v1'] === legacy);
  await page.getByTestId('btn-pianoroll').click();
  check('sketch survives closing and reopening', await code.inputValue() === expected);
  await close(); page = await boot();
  await page.getByTestId('btn-pianoroll').click();
  check('sketch survives full native app restart', await page.getByLabel('Generated Strudel code').inputValue() === expected);
  check('sketch stays in separate device-only files', (await readdir(path.join(profile, 'piano-sketches/local'))).some(f => f.startsWith('sync-')));
  check('opening sketch does not start audio', (await page.getByTestId('engine-state').innerText()).includes('ready'));
  console.log(`${passed}/${passed} native storage checks passed; Steam disabled.`);
} finally { if (app) await close(); await rm(profile, { recursive: true, force: true }); }
