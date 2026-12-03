// Save/load compatibility: data written by the ORIGINAL build must open
// unchanged in Next. Uses test data in throwaway browser contexts only.
//
// usage: node scripts/next/roundtrip.mjs <original dist> <next dist> <out.json>
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const [originalDist, nextDist, out] = process.argv.slice(2);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.mp3': 'audio/mpeg' };
function serve(dist, port) {
  const root = path.resolve(dist);
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent((req.url ?? '/').split('?')[0]);
    const file = path.join(root, url === '/' ? 'index.html' : url);
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' }).end(fs.readFileSync(file));
  });
  // Same origin (port) for both builds, so localStorage carries over exactly as it would for a user.
  return new Promise(resolve => server.listen(port, '127.0.0.1', () => resolve(server)));
}
const PORT = 4391;
const SONG = 'setcpm(84/4)\n$: note("a3 ~ e4 ~ c5 ~ b4 ~").s("triangle").attack(.04).release(1.5).room(.6).gain(.35)';
const checks = [];
const check = (name, ok) => { assert.ok(ok, name); checks.push(name); console.log(`PASS roundtrip: ${name}`); };
const browser = await chromium.launch();
const userData = await mkdtemp(path.join(os.tmpdir(), 'musico-roundtrip-'));
const downloads = await mkdtemp(path.join(os.tmpdir(), 'musico-roundtrip-dl-'));
let server;
try {
  // 1. Original build: create real saved data through the UI.
  server = await serve(originalDist, PORT);
  let context = await browser.newContext({ acceptDownloads: true });
  await context.route(/^https:\/\//, r => r.abort());
  let page = await context.newPage();
  await page.goto(`http://127.0.0.1:${PORT}/`);
  await page.getByTestId('engine-state').filter({ hasText: 'ready' }).waitFor({ timeout: 60000 });
  const content = page.locator('.cm-content');
  await content.click(); await content.press('Control+a'); await page.keyboard.insertText(SONG);
  await content.press('Control+s');
  await page.locator('[role=dialog] input').fill('quiet_evening');
  await page.getByTestId('dialog-confirm').click();
  const terminal = page.getByTestId('terminal-input');
  for (const cmd of ['theme amber', 'set fontsize 18', 'set mascot robot', 'new second_song']) { await terminal.fill(cmd); await terminal.press('Enter'); }
  await content.click(); await content.press('Control+a'); await page.keyboard.insertText('$: note("c3 e3 g3").s("sine").gain(.1)');
  await content.press('Control+s');
  // A new tab is not saved yet, so SAVE asks for its name (prefilled).
  if (await page.locator('[role=dialog] input').count()) await page.getByTestId('dialog-confirm').click();
  await page.waitForTimeout(400);
  const exported = page.waitForEvent('download');
  await terminal.fill('export'); await terminal.press('Enter');
  const download = await exported;
  const exportFile = path.join(downloads, download.suggestedFilename());
  await download.saveAs(exportFile);
  await page.waitForTimeout(800); // workspace recovery debounce (600 ms)
  const original = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter(k => k.startsWith('beatexe.')).sort().map(k => [k, localStorage.getItem(k)])));
  // Control: the original re-saves (normalises) settings on its own next launch.
  await page.reload();
  await page.getByTestId('engine-state').filter({ hasText: 'ready' }).waitFor({ timeout: 60000 });
  await page.waitForTimeout(1000);
  const reloadedByOriginal = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter(k => k.startsWith('beatexe.')).sort().map(k => [k, localStorage.getItem(k)])));
  const storageState = await context.storageState();
  await context.close();
  server.close();
  check('original build wrote projects, settings and workspace', ['beatexe.projects.v1', 'beatexe.settings.v1', 'beatexe.workspace.v1'].every(k => original[k]));

  // 2. Next build, same origin and the same browser storage.
  server = await serve(nextDist, PORT);
  context = await browser.newContext({ storageState, acceptDownloads: true });
  await context.route(/^https:\/\//, r => r.abort());
  page = await context.newPage();
  await page.goto(`http://127.0.0.1:${PORT}/`);
  await page.getByTestId('engine-state').filter({ hasText: 'ready' }).waitFor({ timeout: 60000 });
  await page.waitForTimeout(1000);
  const loaded = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter(k => k.startsWith('beatexe.')).sort().map(k => [k, localStorage.getItem(k)])));
  check('projects collection is byte-identical after Next loads it', loaded['beatexe.projects.v1'] === original['beatexe.projects.v1']);
  const sameValues = (x, y) => { const a = JSON.parse(x), b = JSON.parse(y); return Object.keys({ ...a, ...b }).every(k => JSON.stringify(a[k]) === JSON.stringify(b[k])); };
  check('settings keep every key and value after Next loads and re-saves them', sameValues(loaded['beatexe.settings.v1'], original['beatexe.settings.v1']));
  check('settings bytes match what the ORIGINAL itself writes on its next launch', loaded['beatexe.settings.v1'] === reloadedByOriginal['beatexe.settings.v1']);
  check('no beatexe key was added or removed', JSON.stringify(Object.keys(loaded)) === JSON.stringify(Object.keys(original)));
  check('Amber theme from the original is applied', await page.evaluate(() => document.documentElement.dataset.theme) === 'amber');
  const terminal2 = page.getByTestId('terminal-input');
  await terminal2.fill('projects'); await terminal2.press('Enter');
  const log = await page.getByTestId('terminal-log').innerText();
  check('both saved projects are listed', log.includes('quiet_evening') && log.includes('second_song'));
  await terminal2.fill('open quiet_evening'); await terminal2.press('Enter');
  await page.waitForTimeout(300);
  check('opened project code is exactly what the original saved', (await page.locator('.cm-content').innerText()).replace(/ /g, ' ') === SONG);

  // 3. .beat.json exported by the original imports into Next.
  const text = await readFile(exportFile, 'utf8');
  const json = JSON.parse(text);
  check('original export is .beat.json interchange format v1', json.app === 'beat.exe' && json.formatVersion === 1 && json.engine === 'strudel');
  await page.getByTestId('import-input').setInputFiles(exportFile);
  await page.waitForTimeout(400);
  check('Next imports the original export without running it', (await page.getByTestId('engine-state').innerText()).includes('ready') && (await page.getByTestId('terminal-log').innerText()).includes('imported'));
  check('imported code is unchanged', (await page.locator('.cm-content').innerText()).replace(/ /g, ' ') === json.code);
  const reexported = page.waitForEvent('download');
  await terminal2.fill('export'); await terminal2.press('Enter');
  const again = JSON.parse(await readFile(await (await reexported).path(), 'utf8'));
  check('Next export keeps the same interchange fields and format version', JSON.stringify(Object.keys(again).sort()) === JSON.stringify(Object.keys(json).sort()) && again.formatVersion === 1 && again.code === json.code);
  await context.close();
  await writeFile(out, JSON.stringify({ passed: checks, exportFields: Object.keys(json).sort(), keys: Object.keys(original) }, null, 2) + '\n');
  console.log(`roundtrip: ${checks.length} checks passed`);
} finally {
  await browser.close(); server?.close();
  await rm(userData, { recursive: true, force: true }); await rm(downloads, { recursive: true, force: true });
}
