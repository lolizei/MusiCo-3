// Native desktop check in isolated temporary profiles only.
//  1. The ORIGINAL desktop app saves a project into profile A.
//  2. Profile A is copied to B; NEXT opens it (native snapshot v1 compatibility).
//  3. In NEXT: identity, Steam off, RUN/STOP, record + export WAV/FLAC, save,
//     quit, relaunch, data still there.
// usage: node scripts/next/desktop-check.mjs <original checkout> <next checkout> <out.json>
import { _electron as electron } from '@playwright/test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const [originalRoot, nextRoot, out] = process.argv.slice(2).map(p => path.resolve(p));
const tmp = await mkdtemp(path.join(os.tmpdir(), 'musico-next-desktop-'));
const profileA = path.join(tmp, 'profile-original'), profileB = path.join(tmp, 'profile-next'), downloads = path.join(tmp, 'downloads');
const SONG = 'setcpm(84/4)\n$: note("a3 ~ e4 ~ c5 ~ b4 ~").s("triangle").gain(.3)';
const checks = [];
const check = (name, ok) => { assert.ok(ok, name); checks.push(name); console.log(`PASS desktop: ${name}`); };
for (const real of [path.join(os.homedir(), '.config', 'MusiCo-3'), path.join(os.homedir(), '.config', 'MusiCo-3-Next'), path.join(os.homedir(), '.config', 'MusiCo-3-Playtest')]) {
  assert.ok(!profileA.startsWith(real) && !profileB.startsWith(real), 'never a real profile');
}

async function launch(root, profile) {
  const app = await electron.launch({ cwd: root, args: [root], executablePath: path.join(root, 'node_modules/electron/dist/electron'), env: { ...process.env, BEAT_TEST_USER_DATA: profile } });
  await app.evaluate(({ BrowserWindow, session }, dir) => {
    for (const window of BrowserWindow.getAllWindows()) window.hide();
    session.defaultSession.on('will-download', (_event, item) => item.setSavePath(`${dir}/${item.getFilename()}`));
  }, downloads);
  const page = await app.firstWindow();
  // Electron answers beforeunload natively; keep Playwright from also handling it.
  page.on('dialog', dialog => { void dialog.accept().catch(() => {}); });
  await page.getByTestId('engine-state').filter({ hasText: 'ready' }).waitFor({ timeout: 60000 });
  return { app, page };
}
const command = async (page, line) => { const input = page.getByTestId('terminal-input'); await input.fill(line); await input.press('Enter'); };
const closeApp = async app => { const closed = app.waitForEvent('close'); await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close()); await closed; };
const snapshotFile = async profile => { const dir = path.join(profile, 'saves', 'local'); const name = (await readdir(dir)).find(n => /^sync-.*\.json$/.test(n)); return path.join(dir, name); };

try {
  // 1. Original writes a native save.
  let { app, page } = await launch(originalRoot, profileA);
  let content = page.locator('.cm-content');
  await content.click(); await content.press('Control+a'); await page.keyboard.insertText(SONG);
  await content.press('Control+s'); await page.locator('[role=dialog] input').fill('native_song'); await page.getByTestId('dialog-confirm').click();
  await command(page, 'theme amber');
  await page.waitForTimeout(800);
  await closeApp(app);
  const originalSnapshot = JSON.parse(await readFile(await snapshotFile(profileA), 'utf8'));
  check('original wrote a native snapshot v1 (device, entries, clocks)', originalSnapshot.version === 1 && typeof originalSnapshot.device === 'string' && Object.values(originalSnapshot.entries).every(e => e.clock && Number.isFinite(e.time)));

  // 2. Next opens a copy of that profile.
  await cp(profileA, profileB, { recursive: true });
  ({ app, page } = await launch(nextRoot, profileB));
  content = page.locator('.cm-content');
  const title = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getTitle());
  check('window title says Next', /^MusiCo-3 Next — /.test(title));
  check('Next runs in the isolated profile', await app.evaluate(({ app }) => app.getPath('userData')) === profileB);
  check('Next identifies as MusiCo-3-Next', await app.evaluate(({ app }) => app.getName()) === 'MusiCo-3-Next');
  check('sandbox, isolation and no Node in the renderer', await app.evaluate(({ BrowserWindow }) => { const p = BrowserWindow.getAllWindows()[0].webContents.getLastWebPreferences(); return p.sandbox && p.contextIsolation && !p.nodeIntegration; }) && await page.evaluate(() => typeof window.require === 'undefined' && typeof window.process === 'undefined'));
  const saves = await page.evaluate(() => window.desktopApp.saves.read());
  check('Steam is off: local profile, no Steam account or Cloud', saves.account === 'local' && saves.steam.available === false && saves.steam.enabled === false && /switched off/.test(saves.steam.error));
  check('original theme applied', await page.evaluate(() => document.documentElement.dataset.theme) === 'amber');
  await command(page, 'open native_song');
  await page.waitForTimeout(300);
  check('original project opens with identical code', (await content.innerText()).replace(/ /g, ' ') === SONG);

  // 3. Audio, recording and export.
  await content.press('Control+Enter');
  await page.getByTestId('engine-state').filter({ hasText: 'playing' }).waitFor({ timeout: 30000 });
  check('RUN plays', true);
  await page.getByTestId('audio-record').click();
  await page.getByTestId('audio-record').filter({ hasText: 'finish recording' }).waitFor();
  await page.waitForTimeout(2200);
  await page.getByTestId('audio-record').click();
  await page.waitForFunction(() => !document.querySelector('[data-testid="audio-export"]').disabled);
  await page.getByTestId('audio-export').click();
  await page.getByRole('button', { name: '[export FLAC]' }).click();
  await page.waitForTimeout(3000);
  const files = await readdir(downloads).catch(() => []);
  const wav = files.find(f => f.endsWith('.wav')), flac = files.find(f => f.endsWith('.flac'));
  check('WAV exported with audio data', !!wav && (await stat(path.join(downloads, wav))).size > 44 + 48000);
  check('FLAC exported', !!flac && (await readFile(path.join(downloads, flac))).subarray(0, 4).toString() === 'fLaC');
  await content.press('Control+.');
  await page.getByTestId('engine-state').filter({ hasText: 'ready' }).waitFor();
  check('STOP returns to ready', true);
  await content.press('Control+End'); await page.keyboard.insertText('\n// edited in Next');
  await content.press('Control+s');
  await page.waitForTimeout(800);
  // The retained take must trigger the native "Unsaved music" guard. Answer it
  // "Leave" from the test harness (the app code is not changed).
  await app.evaluate(({ dialog }) => { globalThis.__guardShown = 0; dialog.showMessageBoxSync = () => { globalThis.__guardShown++; return 1; }; });
  const closed = app.waitForEvent('close', { timeout: 15000 });
  await command(page, 'quit');
  const guardShown = await app.evaluate(() => globalThis.__guardShown).catch(() => 1);
  await closed;
  check('quit asks before discarding the recorded take, then closes', guardShown >= 1);

  // 4. Relaunch: the save survived and the format is unchanged.
  ({ app, page } = await launch(nextRoot, profileB));
  content = page.locator('.cm-content');
  await command(page, 'open native_song');
  await page.waitForTimeout(300);
  check('saved edit survives restart', (await content.innerText()).includes('// edited in Next'));
  await closeApp(app);
  const nextSnapshot = JSON.parse(await readFile(await snapshotFile(profileB), 'utf8'));
  check('Next keeps native snapshot v1 with the same top-level fields', nextSnapshot.version === 1 && JSON.stringify(Object.keys(nextSnapshot).sort()) === JSON.stringify(Object.keys(originalSnapshot).sort()));
  check('no Steam account folder was created', !(await readdir(profileB)).includes('cloud') || (await readdir(path.join(profileB, 'cloud'))).length === 0);
  await writeFile(out, JSON.stringify({ passed: checks, title, files }, null, 2) + '\n');
  console.log(`desktop: ${checks.length} checks passed`);
} finally {
  await rm(tmp, { recursive: true, force: true });
}
