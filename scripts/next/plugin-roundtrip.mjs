// Plugin preferences across versions, with disposable browser profiles only:
//  A. Next → original → Next on the same origin: does the original keep or
//     drop Next's optional `plugins` field, and do music and other settings survive?
//  B. Storage unavailable: plugin switches work for the session, nothing crashes.
// usage: node scripts/next/plugin-roundtrip.mjs <original dist> <next dist> <out.json>
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';

const [originalDist, nextDist, out] = process.argv.slice(2);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.mp3': 'audio/mpeg' };
const PORT = 4392;
const serve = dist => new Promise(resolve => {
  const root = path.resolve(dist);
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent((req.url ?? '/').split('?')[0]);
    const file = path.join(root, url === '/' ? 'index.html' : url);
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' }).end(fs.readFileSync(file));
  });
  server.listen(PORT, '127.0.0.1', () => resolve(server));
});
const RETRO = 'io.github.lolizei.experimental.retro-visualizer';
const SONG = '$: note("a3 e4 c5 b4").s("triangle").gain(.1)';
const results = [];
const check = (name, ok, detail = '') => { assert.ok(ok, `${name} ${detail}`); results.push(name); console.log(`PASS plugin-roundtrip: ${name}${detail ? ` (${detail})` : ''}`); };
const browser = await chromium.launch();
const settingsOf = page => page.evaluate(() => JSON.parse(localStorage.getItem('beatexe.settings.v1') ?? '{}'));
const open = async (context, dist) => {
  const server = await serve(dist);
  const page = await context.newPage();
  await page.route(/^https:\/\//, r => r.abort());
  await page.goto(`http://127.0.0.1:${PORT}/`);
  await page.getByTestId('engine-state').filter({ hasText: 'ready' }).waitFor({ timeout: 60000 });
  await page.waitForTimeout(800);
  return { page, close: async () => { await page.close(); await new Promise(r => server.close(r)); } };
};
const turnOnRetro = async page => {
  await page.getByTestId('btn-settings').click();
  await page.getByRole('navigation', { name: 'Settings sections' }).getByRole('button', { name: 'Plugins', exact: true }).click();
  const row = page.locator('.plugin-manager').getByTestId(`plugin-${RETRO}`);
  await row.locator('.plugin-switch').click();
  await row.locator('.plugin-name').click();
  await row.locator('[data-setting=charset] select').selectOption('dots');
  await page.keyboard.press('Escape');
};
try {
  // ---- A. Next → original → Next
  const context = await browser.newContext();
  let s = await open(context, nextDist);
  const editor = s.page.locator('.cm-content');
  await editor.click(); await editor.press('Control+a'); await s.page.keyboard.insertText(SONG);
  await editor.press('Control+s'); await s.page.locator('[role=dialog] input').fill('rt_song'); await s.page.getByTestId('dialog-confirm').click();
  const terminal = s.page.getByTestId('terminal-input');
  await terminal.fill('theme amber'); await terminal.press('Enter');
  await turnOnRetro(s.page);
  await s.page.waitForTimeout(800);
  const fromNext = await settingsOf(s.page);
  const projects = await s.page.evaluate(() => localStorage.getItem('beatexe.projects.v1'));
  check('Next saved its plugin choices in the optional field', fromNext.plugins?.enabled?.[RETRO] === true && fromNext.plugins?.settings?.[RETRO]?.charset === 'dots');
  await s.close();

  s = await open(context, originalDist);
  const inOriginal = await settingsOf(s.page);
  check('the original opens Next\'s settings without errors and keeps the theme', await s.page.evaluate(() => document.documentElement.dataset.theme) === 'amber');
  check('the original DROPS the plugins field when it re-saves settings', !('plugins' in inOriginal), `plugins present: ${'plugins' in inOriginal}`);
  check('the original keeps every other setting value', Object.keys(fromNext).filter(k => k !== 'plugins').every(k => JSON.stringify(fromNext[k]) === JSON.stringify(inOriginal[k])));
  check('saved music is untouched by the original', await s.page.evaluate(() => localStorage.getItem('beatexe.projects.v1')) === projects);
  await s.close();

  s = await open(context, nextDist);
  const backInNext = await settingsOf(s.page);
  check('back in Next: music and other settings survived', await s.page.evaluate(() => localStorage.getItem('beatexe.projects.v1')) === projects && backInNext.themeId === 'amber');
  check('back in Next: plugin choices are gone (the original dropped them), so the experimental plugin is off again', !('plugins' in backInNext) && (await s.page.getByLabel('Playback view', { exact: true }).count() === 0 || !(await s.page.getByLabel('Playback view', { exact: true }).locator('option').evaluateAll(o => o.map(x => x.value))).includes('retro-bars')));
  await s.close();
  await context.close();

  // ---- B. Storage unavailable
  const blocked = await browser.newContext();
  await blocked.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); });
  s = await open(blocked, nextDist);
  const errors = []; s.page.on('pageerror', e => errors.push(e.message));
  check('with storage blocked the app warns and still starts', (await s.page.getByTestId('terminal-log').innerText()).includes('browser storage is blocked'));
  await turnOnRetro(s.page);
  await s.page.getByRole('button', { name: '[show playback]', exact: true }).click();
  check('plugins still switch on for the session', (await s.page.getByLabel('Playback view', { exact: true }).locator('option').evaluateAll(o => o.map(x => x.value))).includes('retro-bars'));
  check('no page errors with storage blocked', errors.length === 0, errors.join(' | '));
  await s.close(); await blocked.close();
  await writeFile(out, JSON.stringify({ passed: results }, null, 2) + '\n');
  console.log(`plugin-roundtrip: ${results.length} checks passed`);
} finally { await browser.close(); }
