// Before/after screenshots for the comparison report.
// usage: node scripts/next/screenshots.mjs <dist> <outDir> <prefix>
// Themes: Classic CMD (default), Matrix Green, Vaporwave Dreams.
// Sizes: 1280x720 and 1920x1080. Screens: workspace, playback, settings.
import { chromium } from '@playwright/test';
import http from 'node:http';
import fs from 'node:fs';
import { mkdir } from 'node:fs/promises';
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
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${server.address().port}/`;
await mkdir(outDir, { recursive: true });
const SONG = 'setcpm(120/4)\n$: note("c3 e3 g3 c4 e4 g4 c5 g4").s("triangle").gain(0.08)\n$: note("c2 ~ g1 ~").s("sine").gain(0.12)';
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  for (const theme of (process.env.THEMES ?? 'cmd,matrix,vaporwave').split(',')) {
    for (const [width, height] of [[1280, 720], [1920, 1080]]) {
      const context = await browser.newContext({ viewport: { width, height } });
      await context.route(/^https:\/\//, r => r.abort());
      const page = await context.newPage();
      await page.addInitScript(themeId => { try { localStorage.setItem('beatexe.settings.v1', JSON.stringify({ themeId })); } catch { /* storage blocked */ } }, theme);
      await page.goto(url);
      await page.getByTestId('engine-state').filter({ hasText: 'ready' }).waitFor({ timeout: 60000 });
      await page.waitForTimeout(800);
      const shot = name => page.screenshot({ path: path.join(outDir, `${prefix}-${name}-${theme}-${width}x${height}.png`) });
      await shot('workspace');
      const content = page.locator('.cm-content');
      await content.click(); await content.press('Control+a'); await page.keyboard.insertText(SONG);
      await content.press('Control+Enter');
      await page.getByTestId('engine-state').filter({ hasText: 'playing' }).waitFor();
      const show = page.getByRole('button', { name: '[show playback]', exact: true });
      if (await show.count()) await show.click();
      await page.getByLabel('Playback view', { exact: true }).selectOption('tunnel');
      await page.waitForTimeout(1500);
      await shot('playback');
      await content.press('Control+.');
      await page.getByTestId('btn-settings').click();
      await page.getByRole('dialog').waitFor();
      await page.waitForTimeout(400);
      await shot('settings');
      await context.close();
      console.log(`${prefix} ${theme} ${width}x${height}`);
    }
  }
} finally { await browser.close(); server.close(); }
