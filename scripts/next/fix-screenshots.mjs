// Before/after evidence for the three layout fixes.
// usage: node scripts/next/fix-screenshots.mjs <dist> <outDir> <prefix>
import { chromium } from '@playwright/test';
import http from 'node:http';
import fs from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const [dist, outDir, prefix] = process.argv.slice(2);
const root = path.resolve(dist);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.mp3': 'audio/mpeg' };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent((req.url ?? '/').split('?')[0]);
  const file = path.join(root, url === '/' ? 'index.html' : url);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' }).end(fs.readFileSync(file));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;
await mkdir(outDir, { recursive: true });
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const measured = {};
try {
  for (const [name, width, height, view] of [['notes', 1280, 720, 'notes'], ['piano-phone', 390, 850, 'piano']]) {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.route(/^https:\/\//, r => r.abort());
    await page.goto(url);
    await page.getByTestId('engine-state').filter({ hasText: 'ready' }).waitFor({ timeout: 60000 });
    const content = page.locator('.cm-content');
    await content.click(); await content.press('Control+a'); await page.keyboard.insertText('$: note("c3 e3 g3 c4").s("triangle").gain(.08)');
    await content.press('Control+Enter');
    await page.getByTestId('engine-state').filter({ hasText: 'playing' }).waitFor();
    const show = page.getByRole('button', { name: '[show playback]', exact: true });
    if (await show.count()) await show.click();
    await page.getByLabel('Playback view', { exact: true }).selectOption(view);
    await page.waitForTimeout(1200);
    measured[name] = await page.evaluate(() => Math.round(document.querySelector('.code-editor').getBoundingClientRect().height));
    await page.screenshot({ path: path.join(outDir, `${prefix}-fix-${name}-${width}x${height}.png`) });
    await page.close();
  }
  const page = await browser.newPage({ viewport: { width: 1200, height: 950 } });
  await page.route(/^https:\/\//, r => r.abort());
  await page.addInitScript(() => { try { localStorage.setItem('beatexe.settings.v1', JSON.stringify({ terminalAnimation: 'garden', companion: { size: 'large', placement: 'left', palette: 'classic', color: 'accent', reactive: false } })); } catch { /* blocked */ } });
  await page.goto(url);
  await page.getByTestId('engine-state').filter({ hasText: 'ready' }).waitFor({ timeout: 60000 });
  const content = page.locator('.cm-content');
  await content.click(); await content.press('Control+a'); await page.keyboard.insertText('s("sine*4").gain(.2)');
  await content.press('Control+Enter');
  const art = page.getByTestId('terminal-animation'); await art.waitFor();
  await page.waitForTimeout(600);
  measured.largeCompanionFontPx = await art.evaluate(e => parseFloat(getComputedStyle(e).fontSize));
  await page.screenshot({ path: path.join(outDir, `${prefix}-fix-companion-large-1200x950.png`) });
} finally { await browser.close(); server.close(); }
await writeFile(path.join(outDir, `${prefix}-fix-measured.json`), JSON.stringify(measured, null, 2) + '\n');
console.log(prefix, JSON.stringify(measured));
