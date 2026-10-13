import { _electron as electron } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

// Reframe the captured demo in its isolated profile; never open user projects.
const root = path.resolve(import.meta.dirname, '..');
const output = path.join(root, 'release/steam-media');
const capture = JSON.parse(await readFile(path.join(output, 'CAPTURE.json'), 'utf8'));
const app = await electron.launch({ executablePath: path.join(root, capture.executable), env: { ...process.env, BEAT_TEST_USER_DATA: capture.profile } });
try {
  const page = await app.firstWindow();
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1920, 1080));
  await page.getByTestId('engine-state').filter({ hasText: 'ready' }).waitFor({ timeout: 60000 });
  if (await page.getByTestId('dialog-confirm').isVisible()) await page.getByTestId('dialog-confirm').click();
  const command = async text => { const input = page.getByTestId('terminal-input'); await input.fill(text); await input.press('Enter'); };
  await command('theme matrix');
  await command('set fontsize 16');
  const code = (await readFile(path.join(output, 'neon-bounce.js'), 'utf8')).replace(/\n    \./g, '.').replace(/\n\n/g, '\n');
  await page.locator('.cm-content').fill(code);
  await page.locator('.cm-content').press('Control+Home');
  await command('clear');
  await page.getByTestId('btn-run').click();
  await page.getByTestId('engine-state').filter({ hasText: 'playing' }).waitFor();
  await page.getByTestId('btn-live-piano').click();
  await page.waitForTimeout(2000);
  const shot = async name => { await page.waitForTimeout(800); await page.screenshot({ path: path.join(output, 'screenshots', name + '.png') }); };
  await page.getByRole('tab', { name: 'guide', exact: true }).click();
  await shot('01-live-beat');
  await page.getByRole('tab', { name: 'snippets', exact: true }).click();
  await shot('02-beginner-snippets');
  await page.getByRole('tab', { name: 'notes', exact: true }).click();
  await shot('03-music-guide');
  await page.getByTestId('btn-pianoroll').click();
  await page.getByLabel('Piano tempo').selectOption('155');
  for (const name of ['A4 step 1', 'C5 step 3', 'E4 step 5', 'A4 step 7', 'G4 step 9', 'E4 step 11', 'C4 step 13', 'A4 step 15']) {
    const cell = page.getByRole('button', { name, exact: true });
    if (await cell.getAttribute('aria-pressed') !== 'true') await cell.click();
  }
  await shot('04-piano-roll');
  await page.getByRole('button', { name: '[ Done ]', exact: true }).click();
  await page.getByTestId('btn-sound-math').click();
  await shot('05-sound-design');
  await page.getByRole('button', { name: '[ Done ]', exact: true }).click();
  await command('theme vaporwave');
  await command('clear');
  await shot('06-vaporwave');
  await page.getByTestId('btn-stop').click();
} finally {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach(w => w.destroy())).catch(() => {});
  await app.close();
}
