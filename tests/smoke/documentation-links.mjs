import { _electron as electron } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const profile = await mkdtemp(path.join(os.tmpdir(), 'musico-links-'));
let app, page, passed = 0;
const check = (name, result) => { assert.ok(result, name); console.log('PASS documentation: ' + name); passed++; };
try {
  app = await electron.launch({ executablePath: path.resolve(process.argv[2]), env: { ...process.env, BEAT_TEST_USER_DATA: profile } });
  await app.evaluate(({ shell, dialog, BrowserWindow }) => {
    globalThis.linkCalls = []; globalThis.linkMessages = []; globalThis.failOpen = false;
    shell.openExternal = async address => { if (globalThis.failOpen) throw Error('Test browser failure'); globalThis.linkCalls.push(address); };
    dialog.showMessageBox = async (_window, options) => { globalThis.linkMessages.push(options); return { response: 0 }; };
    BrowserWindow.getAllWindows()[0].hide();
  });
  page = await app.firstWindow();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.getByTestId('engine-state').filter({ hasText: 'ready' }).waitFor({ timeout: 60000 });
  await page.getByRole('tab', { name: 'reference', exact: true }).click();
  const docs = [ ['synths', 'synths'], ['notation', 'mini-notation'], ['effects', 'effects'] ];
  for (const [name, slug] of docs) {
    await page.getByRole('link', { name, exact: true }).click();
    await app.evaluate(() => new Promise(resolve => setTimeout(resolve, 200)));
    const calls = await app.evaluate(() => globalThis.linkCalls);
    check(`${name} dispatches its exact address to the system browser`, calls.at(-1) === `https://strudel.cc/learn/${slug}/`);
  }
  check('links leave the secure app origin and window intact', page.url() === 'beat://app/index.html' && await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length === 1));
  await page.getByRole('link', { name: 'synths', exact: true }).focus();
  await page.keyboard.press('Enter');
  await app.evaluate(() => new Promise(resolve => setTimeout(resolve, 200)));
  check('keyboard activation dispatches one browser request', await app.evaluate(() => globalThis.linkCalls.length === 4));
  for (const url of ['https://example.com/', 'file:///C:/Windows/notepad.exe', 'steam://run/1']) await page.evaluate(address => window.open(address, '_blank'), url);
  await app.evaluate(() => new Promise(resolve => setTimeout(resolve, 200)));
  check('unapproved web, file and custom-protocol popups are denied', await app.evaluate(({ BrowserWindow }) => globalThis.linkCalls.length === 4 && BrowserWindow.getAllWindows().length === 1));
  await app.evaluate(() => { globalThis.failOpen = true; });
  await page.getByRole('link', { name: 'effects', exact: true }).click();
  await app.evaluate(() => new Promise(resolve => setTimeout(resolve, 200)));
  check('browser failure provides a copyable URL without crashing', await app.evaluate(() => globalThis.linkMessages.at(-1)?.detail.includes('https://strudel.cc/learn/effects/')) && !errors.length);
  check('renderer stays sandboxed', await app.evaluate(({ BrowserWindow }) => { const p = BrowserWindow.getAllWindows()[0].webContents.getLastWebPreferences(); return p.sandbox && p.contextIsolation && !p.nodeIntegration && p.webSecurity; }));
  console.log(`${passed} packaged documentation checks passed; OS browser dispatch intercepted for testing`);
} finally {
  if (app) { page?.on('dialog', dialog => { void dialog.accept().catch(() => {}); }); await app.evaluate(({ dialog }) => { dialog.showMessageBoxSync = () => 1; }); await app.close(); }
  assert.equal(path.dirname(profile), path.resolve(os.tmpdir())); assert.ok(path.basename(profile).startsWith('musico-links-'));
  await rm(profile, { recursive: true, force: true });
}
