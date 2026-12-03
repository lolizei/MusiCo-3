import { _electron as electron } from '@playwright/test';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import { installOutputMeter } from '../tests/smoke/audio-probe.mjs';

// Capture the actual packaged app. The isolated profile protects user projects.
// Typing is scripted for repeatable promotional footage; playback is real Strudel.
const root = path.resolve(import.meta.dirname, '..');
const output = path.join(root, 'release/steam-media');
await mkdir(path.join(output, 'screenshots'), { recursive: true });
await mkdir(path.join(output, 'raw'), { recursive: true });
const profile = await mkdtemp(path.join(os.tmpdir(), 'musico-steam-media-'));
const start = performance.now();
const app = await electron.launch({
  executablePath: path.join(root, 'release/tab-indent/win-unpacked/MusiCo-3.exe'),
  env: { ...process.env, BEAT_TEST_USER_DATA: profile },
  recordVideo: { dir: path.join(output, 'raw'), size: { width: 1920, height: 1080 } },
});
let page, video;
const errors = [];
const times = {};
const mark = name => { times[name] = (performance.now() - start) / 1000; console.log(name, times[name].toFixed(2)); };
const kick = '  s("bd*4").gain(0.22)';
const bass = '  note("~ a2 ~ a2 ~ a2 ~ e2").s("sawtooth")\n    .attack(0.005).decay(0.12).sustain(0.15).release(0.04)\n    .lpf(900).shape(0.22).gain(0.12)';
const clap = '  s("~ cp ~ cp").gain(0.12)';
const hat = '  s("~ hh ~ hh ~ hh ~ hh").gain(0.08)';
const lead = '  note("a4 ~ c5 e5 ~ c5 b4 e5").s("square")\n    .attack(0.01).decay(0.1).sustain(0.1).release(0.08)\n    .lpf(2200).room(0.2).gain(0.055)';
const finalCode = `// Neon bounce - original hardbass in A minor\nsetcps(155 / 60 / 4)\n\nstack(\n  // KICK\n${kick},\n  // OFFBEAT BASS\n${bass},\n  // CLAP\n${clap},\n  // HATS\n${hat},\n  // LEAD\n${lead}\n)\n`;
try {
  page = await app.firstWindow(); video = page.video();
  assert.ok(video, 'Packaged app video recorder is available');
  await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]; w.setContentSize(1920, 1080); w.webContents.setBackgroundThrottling(false); });
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(installOutputMeter);
  await page.reload();
  await page.getByTestId('engine-state').filter({ hasText: 'ready' }).waitFor({ timeout: 60000 });
  const editor = page.locator('.cm-content');
  const command = async text => { const input = page.getByTestId('terminal-input'); await input.fill(text); await input.press('Enter'); };
  await command('set fontsize 18'); await command('set crt off'); await command('clear');
  await editor.fill(''); await editor.focus();
  const type = async text => {
    for (let i = 0; i < text.length; i++) {
      // Literal text insertion prevents paired-bracket/indent helpers duplicating characters.
      await page.keyboard.insertText(text[i]);
      await page.waitForTimeout(text[i] === '\n' ? 190 : text[i] === ' ' ? 22 : 24 + (i * 17 % 32));
      if (i % 71 === 70) await page.waitForTimeout(260);
    }
    await page.keyboard.press('Escape');
  };
  const run = async () => { await page.getByTestId('btn-run').click(); await page.getByTestId('engine-state').filter({ hasText: 'playing' }).waitFor(); };
  const append = async text => { await editor.focus(); await editor.press('Control+End'); await editor.press('ArrowUp'); await editor.press('End'); await type(text); };
  mark('sceneStart');
  await type(`// Neon bounce - original hardbass in A minor\nsetcps(155 / 60 / 4)\n\nstack(\n  // KICK\n${kick}\n)`);
  await run();
  await page.waitForFunction(() => window.__levels.nonzero > 0, undefined, { timeout: 30000 });
  await page.getByTestId('audio-record').click(); mark('audioStart');
  await page.waitForTimeout(1400);
  await append(`,\n  // OFFBEAT BASS\n${bass}`); await run();
  await page.getByTestId('btn-live-piano').click();
  await page.waitForTimeout(2000);
  await append(`,\n  // CLAP\n${clap},\n  // HATS\n${hat}`); await run();
  await page.waitForTimeout(2000);
  await append(`,\n  // LEAD\n${lead}`); await run();
  await page.waitForTimeout(6500);
  await page.screenshot({ path: path.join(output, 'screenshots/01-live-beat.png') });
  await page.getByRole('tab', { name: 'snippets', exact: true }).click();
  await page.waitForTimeout(1100);
  await page.screenshot({ path: path.join(output, 'screenshots/02-beginner-snippets.png') });
  await page.getByRole('tab', { name: 'notes', exact: true }).click();
  await page.waitForTimeout(1100);
  await page.screenshot({ path: path.join(output, 'screenshots/03-music-guide.png') });
  await page.getByTestId('btn-pianoroll').click();
  await page.getByLabel('Piano tempo').selectOption('155');
  for (const label of ['A4 step 1', 'C5 step 3', 'E4 step 5', 'A4 step 7', 'G4 step 9', 'E4 step 11', 'C4 step 13', 'A4 step 15']) await page.getByRole('button', { name: label, exact: true }).click();
  await page.waitForTimeout(1100);
  await page.screenshot({ path: path.join(output, 'screenshots/04-piano-roll.png') });
  await page.getByRole('button', { name: '[ Done ]', exact: true }).click();
  await page.getByTestId('btn-sound-math').click();
  await page.waitForTimeout(1700);
  await page.screenshot({ path: path.join(output, 'screenshots/05-sound-design.png') });
  await page.getByRole('button', { name: '[ Done ]', exact: true }).click();
  await page.getByTestId('btn-save').click();
  await page.getByTestId('dialog-input').fill('neon-bounce'); await page.getByTestId('dialog-confirm').click();
  await command('theme vaporwave'); await command('clear');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(output, 'screenshots/06-vaporwave.png') });
  await page.getByTestId('btn-stop').click(); mark('sceneEnd');
  await page.waitForFunction(() => !document.querySelector('[data-testid="audio-export"]').disabled);
  await app.evaluate(({ session }, destination) => { session.defaultSession.once('will-download', (_event, item) => item.setSavePath(destination)); }, path.join(output, 'beat-output.wav'));
  await page.getByTestId('audio-export').click();
  await page.waitForTimeout(1400);
  assert.ok(!errors.length, errors.join('\n'));
  const log = await page.getByTestId('terminal-log').innerText();
  assert.ok(!/ERROR WHILE PLAYING|ERROR DETECTED/.test(log));
  const levels = await page.evaluate(() => window.__levels);
  assert.ok(levels.nonzero > 0 && levels.clipped === 0, 'Real output, no observed full-scale samples');
  await writeFile(path.join(output, 'neon-bounce.js'), finalCode);
  await writeFile(path.join(output, 'CAPTURE.json'), JSON.stringify({ ...times, levels, errors, method: 'Actual packaged Electron app, scripted incremental typing, real Strudel output WAV', executable: 'release/tab-indent/win-unpacked/MusiCo-3.exe', profile, runtimeListeningVerified: false }, null, 2));
} finally {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach(w => w.destroy())).catch(() => {});
  await app.close();
}
if (video) { await video.saveAs(path.join(output, 'raw/app-capture.webm')); }
console.log('Capture saved:', output);
