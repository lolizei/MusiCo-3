// Screenshots of Settings → Plugins for the report (1280×720 and 1920×1080, three themes).
// usage: node scripts/next/plugin-shots.mjs <dist> <outDir>
import { chromium } from '@playwright/test';
import http from 'node:http';
import fs from 'node:fs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const [dist, outDir] = process.argv.slice(2);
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
const browser = await chromium.launch();
try {
  for (const theme of ['cmd', 'matrix', 'vaporwave']) {
    for (const [width, height] of [[1280, 720], [1920, 1080]]) {
      const page = await browser.newPage({ viewport: { width, height } });
      await page.route(/^https:\/\//, r => r.abort());
      await page.addInitScript(themeId => { try { localStorage.setItem('beatexe.settings.v1', JSON.stringify({ themeId, plugins: { enabled: { 'io.github.lolizei.experimental.retro-visualizer': true }, settings: {}, favorites: { views: [], snippets: [] } } })); } catch { /* blocked */ } }, theme);
      await page.goto(url);
      await page.getByTestId('engine-state').filter({ hasText: 'ready' }).waitFor({ timeout: 60000 });
      await page.getByTestId('btn-settings').click();
      await page.getByRole('navigation', { name: 'Settings sections' }).getByRole('button', { name: 'Plugins', exact: true }).click();
      await page.getByTestId('plugin-io.github.lolizei.experimental.retro-visualizer').locator('.plugin-name').click();
      await page.getByTestId('plugin-io.github.lolizei.experimental.retro-visualizer').scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(outDir, `after-plugins-${theme}-${width}x${height}.png`) });
      await page.close();
    }
  }
} finally { await browser.close(); server.close(); }
