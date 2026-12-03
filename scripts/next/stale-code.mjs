// Stale-code check: Next keeps the live editor text outside React state.
// Every consumer of "the current code" must still see the newest keystroke.
// Runs against the call-counting smoke build (tests/smoke/build.mjs), so RUN's
// evaluated code is recorded. Synthetic data, throwaway browser contexts only.
//
// usage: node scripts/next/stale-code.mjs <checkout root> <out.json>
//   (needs <root>/tests/smoke/dist from `node tests/smoke/build.mjs` in that root)
import { chromium } from '@playwright/test';
import http from 'node:http';
import fs from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [rootArg, out] = process.argv.slice(2);
const root = path.resolve(rootArg), dist = path.join(root, 'tests/smoke/dist');
const { startDuoRelay } = await import(pathToFileURL(path.join(root, 'scripts/duo-relay.mjs')).href);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.mp3': 'audio/mpeg' };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent((req.url ?? '/').split('?')[0]);
  const file = path.join(dist, url === '/' ? 'index.html' : url);
  if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' }).end(fs.readFileSync(file));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;
const relay = await startDuoRelay({ port: 0 });
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok: !!ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} stale-code: ${name}${detail ? ` (${detail})` : ''}`); };
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ acceptDownloads: true });
  await context.route(/^https:\/\//, r => r.abort());
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: url });
  const page = await context.newPage();
  await page.goto(url);
  await page.waitForFunction(() => window.__strudel?.initStrudel >= 1);
  await page.getByTestId('engine-state').filter({ hasText: 'ready' }).waitFor();
  const editor = page.locator('.cm-content');
  const text = () => editor.innerText().then(t => t.replace(/ /g, ' '));
  const typeAtEnd = async marker => { await editor.click(); await editor.press('Control+End'); await page.keyboard.type(`\n// ${marker}`); };
  const terminal = async line => { const input = page.getByTestId('terminal-input'); await input.fill(line); await input.press('Enter'); };
  const stored = () => page.evaluate(() => localStorage.getItem('beatexe.projects.v1') ?? '');

  // RUN right after typing (keyboard shortcut, no wait).
  await typeAtEnd('RUN_1'); await editor.press('Control+Enter');
  await page.waitForFunction(() => window.__strudel.evaluate.length > 0);
  check('RUN evaluates the newest keystroke', (await page.evaluate(() => window.__strudel.evaluate.at(-1))).includes('RUN_1'));
  await typeAtEnd('RUN_2'); await page.getByTestId('btn-run').click();
  await page.waitForFunction(() => window.__strudel.evaluate.at(-1).includes('RUN_2'), undefined, { timeout: 3000 }).catch(() => {});
  check('toolbar RUN (UPDATE) evaluates the newest keystroke', (await page.evaluate(() => window.__strudel.evaluate.at(-1))).includes('RUN_2'));
  await editor.press('Control+.');

  // SAVE: first save names the project; later saves right after typing.
  await editor.press('Control+s'); await page.getByTestId('dialog-input').fill('stale_a'); await page.getByTestId('dialog-confirm').click();
  await typeAtEnd('SAVE_1'); await editor.press('Control+s');
  check('Ctrl+S saves the newest keystroke', (await stored()).includes('SAVE_1'));
  check('dirty marker clears after that save', !(await page.locator('.titlebar').innerText()).includes('●'));
  await typeAtEnd('SAVE_2');
  check('dirty marker appears after one more keystroke', (await page.locator('.titlebar').innerText()).includes('●'));
  await page.getByTestId('btn-save').click();
  check('toolbar SAVE saves the newest keystroke', (await stored()).includes('SAVE_2'));

  // Terminal commands.
  await typeAtEnd('CMD_SAVEAS'); await terminal('saveas stale_copy');
  check('saveas copies the newest keystroke', JSON.stringify(JSON.parse(await stored())).includes('CMD_SAVEAS') && (await stored()).includes('stale_copy'));
  await terminal('open stale_a');
  await typeAtEnd('CMD_COPY'); await terminal('copy');
  check('copy command copies the newest keystroke', (await page.evaluate(() => navigator.clipboard.readText())).includes('CMD_COPY'));
  await typeAtEnd('CMD_EXPORT');
  const download = page.waitForEvent('download'); await terminal('export');
  const exported = JSON.parse(await readFile(await (await download).path(), 'utf8'));
  check('export contains the newest keystroke (unsaved)', exported.code.includes('CMD_EXPORT'));

  // Tab switching keeps each tab's newest text.
  await typeAtEnd('TAB_A');
  await page.keyboard.press('Alt+n'); await page.waitForTimeout(150);
  await typeAtEnd('TAB_B');
  // Tabs are now stale_a, stale_copy (opened by saveas), new tab. Go to stale_a by name.
  const tabs = page.getByRole('tablist', { name: 'Open music projects' });
  await tabs.getByRole('tab', { name: /stale_a/ }).click(); await page.waitForTimeout(150);
  check('switching back shows tab A with its newest keystroke', (await text()).includes('TAB_A') && !(await text()).includes('TAB_B'));
  await page.keyboard.press('Alt+ArrowLeft'); await page.waitForTimeout(150);
  check('Alt+Left wraps to the last tab, which kept its newest keystroke', (await text()).includes('TAB_B'));
  await typeAtEnd('TAB_B_RUN'); await editor.press('Control+Enter');
  await page.waitForTimeout(200);
  check('RUN after a tab switch evaluates the visible tab', (await page.evaluate(() => window.__strudel.evaluate.at(-1))).includes('TAB_B_RUN'));
  await editor.press('Control+.');

  // Duo snapshot: the shared document starts from the newest editor text.
  await tabs.getByRole('tab', { name: /stale_a/ }).click(); await page.waitForTimeout(150);
  await typeAtEnd('DUO_1');
  await page.getByTestId('btn-duo').click();
  const panel = page.getByTestId('duo-panel');
  await panel.getByLabel('Duo name', { exact: true }).fill('Tester');
  await panel.getByLabel('Duo relay', { exact: true }).fill(`ws://127.0.0.1:${relay.port}`);
  await panel.getByTestId('duo-create').click();
  const synced = await panel.getByTestId('duo-status').filter({ hasText: 'document synchronized' }).waitFor({ timeout: 15000 }).then(() => true, () => false);
  const duoText = synced ? await panel.locator('.cm-content').innerText() : '';
  check('Duo session starts from the newest keystroke', synced && duoText.includes('DUO_1'), synced ? '' : 'relay not reachable from the browser');
  await panel.getByRole('button', { name: '[ Leave session ]', exact: true }).click().catch(() => {});
  await panel.getByRole('button', { name: '[ Leave and keep original editor ]', exact: true }).click().catch(() => {});
  await page.keyboard.press('Escape').catch(() => {});

  // Recovery: type, then leave the page immediately (pagehide flush) and later.
  await typeAtEnd('RECOVER_NOW');
  await page.reload();
  await page.getByTestId('engine-state').filter({ hasText: 'ready' }).waitFor();
  let dialog = page.getByRole('dialog');
  const offeredNow = await dialog.isVisible() && (await dialog.innerText()).includes('recover work?');
  if (offeredNow) await page.getByTestId('dialog-confirm').click();
  check('reload right after typing offers recovery and restores the newest keystroke', offeredNow && (await text()).includes('RECOVER_NOW'));
  await typeAtEnd('RECOVER_LATER'); await page.waitForTimeout(800);
  const draft = await page.evaluate(() => localStorage.getItem('beatexe.workspace.v1') ?? '');
  check('recovery snapshot written within the 600 ms debounce holds the newest keystroke', draft.includes('RECOVER_LATER'));
  await writeFile(out, JSON.stringify({ root, results }, null, 2) + '\n');
} finally { await browser.close(); server.close(); await relay.close?.(); }
const failed = results.filter(r => !r.ok).length;
console.log(`stale-code: ${results.length - failed}/${results.length} passed`);
process.exitCode = failed ? 1 : 0;
