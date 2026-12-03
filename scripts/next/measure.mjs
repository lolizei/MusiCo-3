// Repeatable browser measurements for the MusiCo:3 vs Next comparison.
// The same script, machine and settings are used for both builds.
//
// usage:
//   node scripts/next/measure.mjs startup  <dist> <out.json> [runs=5]
//   node scripts/next/measure.mjs renders  <instrumented dist> <out.json>
//   node scripts/next/measure.mjs refresh  <dist> <out.json>
//   node scripts/next/measure.mjs memory   <dist> <out.json> [minutes=5]
//   node scripts/next/measure.mjs desktop  <checkout root> <out.json> [runs=3]
//
// All external (https) requests are blocked so results do not depend on the
// network or remote sample hosts. Desktop runs always use a fresh temporary
// BEAT_TEST_USER_DATA profile and never touch real save folders.
import { chromium, _electron as electron } from '@playwright/test';
import http from 'node:http';
import fs from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const [mode, target, out, extra] = process.argv.slice(2);
if (!mode || !target || !out) throw new Error('usage: measure.mjs <mode> <dist|root> <out.json> [n]');

const SONG = 'setcpm(120/4)\n$: note("c3 e3 g3 c4 e4 g4 c5 g4").s("triangle").gain(0.08)\n$: note("c2 ~ g1 ~").s("sine").gain(0.12)';
const HEAVY_VIEWS = ['spectrum', 'tunnel', 'city', 'donut', 'fire', 'stars'];
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };
const median = values => { const s = [...values].sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };
const round = (n, d = 1) => n == null ? null : Math.round(n * 10 ** d) / 10 ** d;

function serve(dist) {
  const root = path.resolve(dist);
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent((req.url ?? '/').split('?')[0]);
    const file = path.join(root, url === '/' ? 'index.html' : url);
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'max-age=3600' }).end(fs.readFileSync(file));
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve({ server, url: `http://127.0.0.1:${server.address().port}/` })));
}

// Marks are recorded inside the page so they use the page's own clock.
function installMarks() {
  window.__marks = {};
  window.__raf = 0;
  window.__longTask = 0;
  window.__interfaceRates = [];
  window.__commits = 0;
  // Minimal devtools hook: React calls onCommitFiberRoot for every commit.
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = { supportsFiber: true, isDisabled: false, renderers: new Map(), inject() { return 1; }, checkDCE() {}, onScheduleFiberRoot() {}, onCommitFiberRoot() { window.__commits++; }, onCommitFiberUnmount() {}, onPostCommitFiberRoot() {} };
  window.addEventListener('musico-interface-rate', e => window.__interfaceRates.push(e.detail.measured));
  const mark = (name) => { if (!(name in window.__marks)) window.__marks[name] = performance.now(); };
  const check = () => {
    if (document.querySelector('.cm-content')) mark('editorReady');
    const state = document.querySelector('[data-testid=engine-state]');
    if (state && /ready/.test(state.textContent ?? '')) mark('engineReady');
  };
  new MutationObserver(check).observe(document, { subtree: true, childList: true, characterData: true });
  const tick = () => { window.__raf++; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  try { new PerformanceObserver(list => { for (const e of list.getEntries()) window.__longTask += e.duration; }).observe({ type: 'longtask', buffered: true }); } catch { /* unsupported */ }
}

async function openPage(browser, url, viewport = { width: 1280, height: 800 }) {
  const context = await browser.newContext({ viewport });
  await context.route(/^https:\/\//, r => r.abort());
  const page = await context.newPage();
  await page.addInitScript(installMarks);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable');
  await page.goto(url);
  await page.getByTestId('engine-state').filter({ hasText: 'ready' }).waitFor({ timeout: 60000 });
  return { context, page, cdp, errors };
}

async function heap(cdp) {
  await cdp.send('HeapProfiler.collectGarbage');
  const { metrics } = await cdp.send('Performance.getMetrics');
  const m = Object.fromEntries(metrics.map(x => [x.name, x.value]));
  return { jsHeapUsedMB: round(m.JSHeapUsedSize / 2 ** 20, 2), jsHeapTotalMB: round(m.JSHeapTotalSize / 2 ** 20, 2), domNodes: m.Nodes, jsEventListeners: m.JSEventListeners };
}

async function mainThread(cdp) {
  const { metrics } = await cdp.send('Performance.getMetrics');
  const m = Object.fromEntries(metrics.map(x => [x.name, x.value]));
  return { task: m.TaskDuration, script: m.ScriptDuration, layout: m.LayoutDuration + m.RecalcStyleDuration };
}

async function setSong(page) {
  const content = page.locator('.cm-content');
  await content.click();
  await content.press('Control+a');
  await page.keyboard.insertText(SONG);
}

async function play(page) {
  await setSong(page);
  await page.locator('.cm-content').press('Control+Enter');
  await page.getByTestId('engine-state').filter({ hasText: 'playing' }).waitFor({ timeout: 30000 });
}

async function showPlayback(page) {
  const show = page.getByRole('button', { name: '[show playback]', exact: true });
  if (await show.count()) await show.click();
  await page.getByLabel('Playback view', { exact: true }).waitFor();
}

const results = { mode, target: path.resolve(target), measuredAt: new Date().toISOString(), host: { platform: process.platform, cpus: os.cpus().length, cpuModel: os.cpus()[0]?.model, memGB: round(os.totalmem() / 2 ** 30, 1), node: process.version } };

if (mode === 'desktop') {
  const runs = Number(extra ?? 3);
  const root = path.resolve(target);
  results.runs = [];
  for (let i = 0; i < runs; i++) {
    const profile = await mkdtemp(path.join(os.tmpdir(), 'musico-next-measure-'));
    try {
      const started = Date.now();
      const app = await electron.launch({ cwd: root, args: [root], executablePath: path.join(root, 'node_modules/electron/dist/electron'), env: { ...process.env, BEAT_TEST_USER_DATA: profile } });
      const page = await app.firstWindow();
      const windowAt = Date.now() - started;
      await page.locator('.cm-content').waitFor({ timeout: 60000 });
      const editorAt = Date.now() - started;
      await page.getByTestId('engine-state').filter({ hasText: 'ready' }).waitFor({ timeout: 60000 });
      const readyAt = Date.now() - started;
      const title = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getTitle());
      const userData = await app.evaluate(({ app }) => app.getPath('userData'));
      await page.waitForTimeout(2000);
      const memory = await app.evaluate(async ({ app }) => (await app.getAppMetrics()).reduce((sum, p) => sum + p.memory.workingSetSize, 0));
      results.runs.push({ windowMs: windowAt, editorReadyMs: editorAt, engineReadyMs: readyAt, title, isolatedProfile: userData === profile, workingSetMB: round(memory / 1024, 1) });
      await app.close();
    } finally { await rm(profile, { recursive: true, force: true }); }
  }
  results.median = Object.fromEntries(['windowMs', 'editorReadyMs', 'engineReadyMs', 'workingSetMB'].map(k => [k, median(results.runs.map(r => r[k]))]));
} else {
  const { server, url } = await serve(target);
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  try {
    if (mode === 'startup') {
      // Cold = new browser context (empty HTTP cache); warm = reload in that context.
      const runs = Number(extra ?? 5);
      results.runs = [];
      const timing = page => page.evaluate(() => {
        const nav = performance.getEntriesByType('navigation')[0];
        const fcp = performance.getEntriesByName('first-contentful-paint')[0];
        return { ...window.__marks, domContentLoaded: nav.domContentLoadedEventEnd, fcp: fcp?.startTime ?? null };
      });
      // JavaScript requested before engine ready vs afterwards (preload), decoded kB.
      const scripts = page => page.evaluate(() => {
        const ready = window.__marks.engineReady ?? Infinity;
        const js = performance.getEntriesByType('resource').filter(r => /\.m?js(\?|$)/.test(r.name));
        const kb = list => list.reduce((s, r) => s + (r.decodedBodySize || 0), 0) / 1000;
        return { jsBeforeReadyKB: kb(js.filter(r => r.startTime <= ready)), jsAfterReadyKB: kb(js.filter(r => r.startTime > ready)), jsFiles: js.length };
      });
      for (let i = 0; i < runs; i++) {
        const { context, page, cdp, errors } = await openPage(browser, url);
        const cold = await timing(page);
        await page.waitForTimeout(3000);
        const js = await scripts(page);
        const memory = await heap(cdp);
        await page.reload();
        await page.getByTestId('engine-state').filter({ hasText: 'ready' }).waitFor({ timeout: 60000 });
        const warm = await timing(page);
        results.runs.push({ cold: Object.fromEntries(Object.entries(cold).map(([k, v]) => [k, round(v)])), warm: Object.fromEntries(Object.entries(warm).map(([k, v]) => [k, round(v)])), ...Object.fromEntries(Object.entries(js).map(([k, v]) => [k, round(v)])), ...memory, errors: errors.length });
        await context.close();
      }
      const stat = values => { const v = values.filter(x => x != null); return { median: round(median(v)), min: round(Math.min(...v)), max: round(Math.max(...v)) }; };
      results.summary = {
        cold: Object.fromEntries(['fcp', 'domContentLoaded', 'editorReady', 'engineReady'].map(k => [k, stat(results.runs.map(r => r.cold[k]))])),
        warm: Object.fromEntries(['fcp', 'domContentLoaded', 'editorReady', 'engineReady'].map(k => [k, stat(results.runs.map(r => r.warm[k]))])),
        jsBeforeReadyKB: stat(results.runs.map(r => r.jsBeforeReadyKB)),
        jsAfterReadyKB: stat(results.runs.map(r => r.jsAfterReadyKB)),
        jsHeapUsedMB: stat(results.runs.map(r => r.jsHeapUsedMB)),
      };
      results.median = results.summary;
    }

    if (mode === 'panels') {
      // First-open latency after a normal startup: click → panel visible (ms, includes the harness's own overhead).
      const runs = Number(extra ?? 5);
      results.runs = [];
      for (let i = 0; i < runs; i++) {
        const { context, page } = await openPage(browser, url);
        await page.waitForTimeout(1000);
        const open = async (button, ready) => {
          const t = Date.now(); await page.getByTestId(button).click(); await ready().waitFor({ timeout: 10000 }); const ms = Date.now() - t;
          await page.keyboard.press('Escape'); await page.waitForTimeout(200); return ms;
        };
        const run = {
          settings: await open('btn-settings', () => page.getByText('Make it yours', { exact: true })),
          palette: await open('btn-palette', () => page.getByRole('dialog')),
          duo: await open('btn-duo', () => page.getByTestId('duo-panel')),
        };
        const js = await page.evaluate(() => performance.getEntriesByType('resource').filter(r => /\.m?js(\?|$)/.test(r.name)).reduce((s, r) => s + (r.decodedBodySize || 0), 0) / 1000);
        results.runs.push({ ...run, jsAfterOpeningAllKB: round(js) });
        await context.close();
      }
      results.median = Object.fromEntries(['settings', 'palette', 'duo', 'jsAfterOpeningAllKB'].map(k => [k, median(results.runs.map(r => r[k]))]));
    }

    if (mode === 'renders') {
      const { context, page } = await openPage(browser, url);
      const reset = () => page.evaluate(() => { window.__shellRenders = 0; window.__commits = 0; });
      const read = () => page.evaluate(() => ({ shellRenders: window.__shellRenders ?? 0, commits: window.__commits }));
      if (await page.evaluate(() => window.__shellRenders === undefined)) throw new Error('Build is not instrumented (no __shellRenders).');
      const content = page.locator('.cm-content');
      await content.click();
      await content.press('Control+End');
      const text = '\n// typing measurement: a b c d e f g h i j k l m n o p';
      await reset();
      await page.keyboard.type(text, { delay: 15 });
      await page.waitForTimeout(800);
      results.typing = { characters: text.length, ...(await read()) };
      await play(page);
      await showPlayback(page);
      await page.waitForTimeout(1500);
      await reset();
      await page.waitForTimeout(10000);
      results.playbackIdle10s = await read();
      await reset();
      await content.click();
      await content.press('Control+End');
      await page.keyboard.type(text, { delay: 15 });
      await page.waitForTimeout(800);
      results.typingWhilePlaying = { characters: text.length, ...(await read()) };
      await context.close();
    }

    if (mode === 'refresh') {
      results.throttle = {};
      for (const cpuSlowdown of [1, 6]) {
        const { context, page, cdp } = await openPage(browser, url);
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpuSlowdown });
        // Idle editor (nothing playing): background work the shell does on its own.
        await page.waitForTimeout(2000);
        const idleBefore = await mainThread(cdp), idleT = Date.now();
        await page.waitForTimeout(5000);
        const idleAfter = await mainThread(cdp), idleSeconds = (Date.now() - idleT) / 1000;
        const idle = { mainThreadMsPerSec: round((idleAfter.task - idleBefore.task) * 1000 / idleSeconds, 1), scriptMsPerSec: round((idleAfter.script - idleBefore.script) * 1000 / idleSeconds, 1) };
        await play(page);
        await showPlayback(page);
        const views = {};
        for (const view of HEAVY_VIEWS) {
          await page.getByLabel('Playback view', { exact: true }).selectOption(view);
          await page.waitForTimeout(2000);
          const cpuBefore = await mainThread(cdp);
          const before = await page.evaluate(() => ({ raf: window.__raf, long: window.__longTask, rates: window.__interfaceRates.length, frames: Number(document.querySelector('[data-testid=visualizer-text]')?.getAttribute('data-frames') ?? 0), t: performance.now() }));
          await page.waitForTimeout(5000);
          const after = await page.evaluate(() => ({ raf: window.__raf, long: window.__longTask, rates: window.__interfaceRates.slice(), frames: Number(document.querySelector('[data-testid=visualizer-text]')?.getAttribute('data-frames') ?? 0), t: performance.now(), companion: !!document.querySelector('.terminal-art') }));
          const cpuAfter = await mainThread(cdp);
          const seconds = (after.t - before.t) / 1000;
          views[view] = {
            interfaceCallbacksPerSec: round(median(after.rates.slice(before.rates)), 0),
            rafPerSec: round((after.raf - before.raf) / seconds, 1),
            visualizerFramesPerSec: round((after.frames - before.frames) / seconds, 1),
            longTaskMsPerSec: round((after.long - before.long) / seconds, 1),
            // Main-thread busy time (CDP, includes script, style, layout, paint).
            mainThreadMsPerSec: round((cpuAfter.task - cpuBefore.task) * 1000 / seconds, 1),
            scriptMsPerSec: round((cpuAfter.script - cpuBefore.script) * 1000 / seconds, 1),
            styleLayoutMsPerSec: round((cpuAfter.layout - cpuBefore.layout) * 1000 / seconds, 1),
            companionVisible: after.companion,
          };
        }
        results.throttle[`cpu${cpuSlowdown}x`] = { idleEditor: idle, ...views };
        await context.close();
      }
    }

    if (mode === 'memory') {
      const minutes = Number(extra ?? 5);
      const { context, page, cdp, errors } = await openPage(browser, url);
      results.afterLoad = await heap(cdp);
      await play(page);
      await showPlayback(page);
      results.samples = [];
      for (let minute = 0; minute <= minutes; minute++) {
        if (minute) await page.waitForTimeout(60000);
        results.samples.push({ minute, state: await page.getByTestId('engine-state').innerText(), ...(await heap(cdp)) });
      }
      results.afterPlayback = results.samples.at(-1);
      results.errors = errors;
      await context.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
}

await writeFile(out, JSON.stringify(results, null, 2) + '\n');
console.log(JSON.stringify(results.median ?? results.throttle ?? results.afterPlayback ?? results, null, 1).slice(0, 3000));
