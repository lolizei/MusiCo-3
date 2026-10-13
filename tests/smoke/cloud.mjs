import { _electron as electron } from '@playwright/test';
import installedElectron from 'electron';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, cp, rm, readdir } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
const root = await mkdtemp(path.join(os.tmpdir(), 'musico-cloud-smoke-'));
const a = path.join(root, 'pc-a'), b = path.join(root, 'pc-b');
const account = '76561198000000001'; // isolated fixture, never a real user login
const cloud = profile => path.join(profile, 'cloud', 'users', account);
const executablePath = path.resolve(process.argv[2] ?? installedElectron);
let app, page, passed = 0;
const check = (name, value) => { assert.ok(value, name); console.log('PASS cloud: ' + name); passed++; };
const launch = async profile => {
  app = await electron.launch({ executablePath, args: process.argv[2] ? [] : [process.cwd()], env: { ...process.env, BEAT_TEST_USER_DATA: profile } });
  page = await app.firstWindow();
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].hide());
};
const ready = () => page.getByTestId('engine-state').filter({ hasText: 'ready' }).waitFor({ timeout: 60000 });
const command = async text => { await page.getByTestId('terminal-input').fill(text); await page.getByTestId('terminal-input').press('Enter'); };
const flush = () => page.waitForFunction(async () => {
  const s = await window.desktopApp.saves.read();
  return s.values['beatexe.settings.v1']?.includes('amber');
});
const close = async () => {
  // Only isolated fixture windows: choose Leave rather than hanging on a
  // hidden native unsaved-work dialog when deliberately restarting profiles.
  await app.evaluate(({ BrowserWindow }) => {
    for (const window of BrowserWindow.getAllWindows()) {
      window.webContents.removeAllListeners('will-prevent-unload');
      window.webContents.on('will-prevent-unload', event => event.preventDefault());
    }
  });
  await page.evaluate(() => window.desktopApp.quit()).catch(() => {});
  await app.close(); app = null;
};
try {
  await launch(a); await ready();
  const legacy = [{ formatVersion: 1, id: 'legacy-song', name: 'cloud-song', engine: 'strudel', code: 'note("a2").s("sine").gain(0.1)', createdAt: 1, updatedAt: 1 }];
  await page.evaluate(value => localStorage.setItem('beatexe.projects.v1', JSON.stringify(value)), legacy);
  await page.reload(); await ready();
  check('legacy Chromium songs migrate into native files', (await page.evaluate(() => window.desktopApp.saves.read())).values['beatexe.projects.v1'].includes('legacy-song'));
  await command('theme amber'); await flush();
  await page.getByTestId('btn-cloud').click();
  check('Cloud panel distinguishes disk saves from Steam sync', (await page.getByRole('dialog').innerText()).includes('cannot verify Steam sync status'));
  await page.getByTestId('cloud-account').fill(account);
  await page.getByLabel('Copy local saves into an empty Cloud profile').check();
  await page.getByRole('button', { name: '[ Use Cloud profile ]', exact: true }).click();
  await page.getByText('Profile saved. Close and reopen MusiCo-3 to apply it; current work stays in the current profile until then.', { exact: true }).waitFor();
  await close();
  await launch(a); await ready();
  const snapshot = await page.evaluate(() => window.desktopApp.saves.read());
  check('explicit local-to-cloud copy retains saved code and theme', snapshot.values['beatexe.projects.v1'].includes('legacy-song') && snapshot.values['beatexe.settings.v1'].includes('amber'));
  check('Cloud directory is scoped to the selected account', snapshot.directory.endsWith(account));
  await assert.rejects(page.evaluate(() => window.desktopApp.saves.write('../../secret', 'bad')), /Unsupported/);
  check('IPC rejects arbitrary filesystem keys', true);
  await assert.rejects(page.evaluate(() => window.desktopApp.saves.profile('../other')), /SteamID64/);
  check('profile selector rejects path traversal', true);
  await command('open cloud-song');
  await page.getByTestId('btn-run').click();
  await page.getByTestId('engine-state').filter({ hasText: 'playing' }).waitFor();
  await page.getByTestId('btn-stop').click(); await ready();
  check('file-backed song runs through the real Strudel engine', !!(await page.evaluate(() => window.desktopApp.saves.read())).values['beatexe.discoveries.v1']);
  await close();
  const names = await readdir(cloud(a));
  check('Cloud folder contains only device JSON saves (' + names.join(', ') + ')', names.every(n => /^sync-.*\.json$/.test(n)));
  await mkdir(b, { recursive: true });
  await writeFile(path.join(b, 'cloud-profile.json'), JSON.stringify({ account }));
  await cp(cloud(a), cloud(b), { recursive: true });
  await launch(b); await ready();
  check('second isolated installation loads transferred song and theme', (await page.locator('.cm-content').innerText()).includes('note("a2")') && (await page.evaluate(() => window.desktopApp.saves.read())).values['beatexe.settings.v1'].includes('amber'));
  await page.evaluate(() => window.desktopApp.saves.write('beatexe.projects.v1', JSON.stringify([{ formatVersion: 1, id: 'legacy-song', name: 'cloud-song', engine: 'strudel', code: 'note("b2").s("triangle")', createdAt: 1, updatedAt: 3 }])));
  await close();
  // PC A edits offline without seeing PC B's revision.
  await launch(a); await ready();
  await page.evaluate(() => window.desktopApp.saves.write('beatexe.projects.v1', JSON.stringify([{ formatVersion: 1, id: 'legacy-song', name: 'cloud-song', engine: 'strudel', code: 'note("c3").s("square")', createdAt: 1, updatedAt: 4 }])));
  await close();
  const bDevice = JSON.parse(await readFile(path.join(b, 'cloud-device.json'), 'utf8')).id;
  // Simulate transfer of PC B's changed file, not a stale copy of PC A's file.
  await cp(path.join(cloud(b), `sync-${bDevice}.json`), path.join(cloud(a), `sync-${bDevice}.json`));
  await launch(a);
  await page.getByRole('heading', { name: '♡ keep your experiments' }).waitFor();
  check('independent edits require review before loading the app', await page.getByLabel('Save version').locator('option').count() === 2 && await page.getByTestId('btn-run').count() === 0);
  const choices = await page.getByLabel('Save version').locator('option').count();
  const texts = [];
  for (let i = 0; i < choices; i++) { await page.getByLabel('Save version').selectOption(String(i)); texts.push(await page.getByLabel('Conflicting saved data').inputValue()); }
  check('both original song versions remain reviewable', texts.some(t => t.includes('note(\\"b2\\")')) && texts.some(t => t.includes('note(\\"c3\\")')));
  await page.getByRole('button', { name: '[ Use selected version ]', exact: true }).click(); await ready();
  check('explicit conflict resolution loads the selected collection', (await page.evaluate(() => window.desktopApp.saves.read())).conflicts.length === 0);
  await close();
  const config = JSON.parse(await readFile(path.join(a, 'cloud-profile.json'), 'utf8'));
  check('Cloud profile survives app restart', config.account === account);
  console.log(`${passed} Cloud desktop checks passed; Steam transport and Linux runtime remain manual`);
} finally {
  if (app) await close();
  // Only the mkdtemp-owned fixture tree, never the user's real save profile.
  assert.ok(path.resolve(root).startsWith(path.resolve(os.tmpdir()) + path.sep));
  await rm(root, { recursive: true, force: true });
}
