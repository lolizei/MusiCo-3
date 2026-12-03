// Automated contrast checks on RENDERED states (computed styles in Chromium),
// for every built-in theme plus a deliberately low-contrast custom theme.
// This is a calculation over sampled elements, not a WCAG conformance audit.
//
// usage: node scripts/next/a11y-check.mjs <dist> <label> <out.json> [screenshotDir]
import { chromium } from '@playwright/test';
import http from 'node:http';
import fs from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const [dist, label, out, shots] = process.argv.slice(2);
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
if (shots) await mkdir(shots, { recursive: true });

// A custom theme a user might plausibly make: dim grey text and border on near-black.
const LOW = { name: 'Low contrast test', colors: { bg: '#101010', bgRaised: '#181818', fg: '#D0D0D0', fgMuted: '#555555', accent: '#7A7A7A', highlight: '#3A5A7A', error: '#AA4444', warn: '#8A7A30', border: '#2A2A2A', selection: '#202020' } };
const THEMES = ['cmd', 'midnight', 'matrix', 'amber', 'vaporwave', 'sakura', 'cyberpunk', 'custom'];

// Runs in the page: resolve colors, blend opacity, compute ratios.
function sample() {
  const rgb = value => { const m = value.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lum = c => { const f = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const blend = (fg, bg, alpha) => ({ r: fg.r * alpha + bg.r * (1 - alpha), g: fg.g * alpha + bg.g * (1 - alpha), b: fg.b * alpha + bg.b * (1 - alpha), a: 1 });
  const background = el => { for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c && c.a > 0.5) return c; } return rgb(getComputedStyle(document.body).backgroundColor); };
  const opacity = el => { let o = 1; for (let e = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity); return o; };
  const text = el => { if (!el) return null; const bg = background(el); const fg = blend(rgb(getComputedStyle(el).color), bg, opacity(el)); return Math.round(ratio(fg, bg) * 100) / 100; };
  const border = el => { if (!el) return null; const s = getComputedStyle(el); const c = rgb(s.borderTopColor); if (!c || s.borderTopStyle === 'none' || parseFloat(s.borderTopWidth) === 0) return null; return Math.round(ratio(c, background(el.parentElement ?? el)) * 100) / 100; };
  const q = s => document.querySelector(s);
  const out = {
    bodyText: text(q('.statusbar span')),
    mutedText: text(q('.hint') ?? q('.muted')),
    toolbarButton: text(q('[data-testid=btn-save]')),
    disabledButton: text(q('[data-testid=btn-stop]')),
    terminalText: text(q('.terminal-log div, .terminal-log p, .terminal-log span')),
    selectBorder: border(q('select')),
    terminalInputBorder: border(q('[data-testid=terminal-input]')),
  };
  // CRT worst case, read from the rendered overlay: the scanline row over the
  // darkest vignette corner darkens text and background alike.
  const overlay = document.querySelector('.crt-overlay');
  if (overlay) {
    // One darkness per gradient layer: the strongest black stop in that layer.
    const alphas = getComputedStyle(overlay).backgroundImage.split(/(?=(?:repeating-)?(?:linear|radial)-gradient\()/).filter(Boolean)
      .map(layer => Math.max(0, ...[...layer.matchAll(/rgba\(0, 0, 0, ([0-9.]+)\)/g)].map(m => Number(m[1]))));
    const light = alphas.reduce((f, a) => f * (1 - a), 1);
    out.crtOverlayAlphas = alphas; out.crtWorstLight = Math.round(light * 1000) / 1000;
    const under = el => { if (!el) return null; const bg = background(el), fg = blend(rgb(getComputedStyle(el).color), bg, opacity(el)); const x = lum(fg) * light, y = lum(bg) * light; return Math.round(((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)) * 100) / 100; };
    out.mutedTextUnderCrtWorstCase = under(q('.statusbar span'));
    out.toolbarTextUnderCrtWorstCase = under(q('[data-testid=btn-save]'));
    out.terminalTextUnderCrtWorstCase = under(q('.terminal-log div, .terminal-log p, .terminal-log span'));
  }
  return out;
}
function focusSample() {
  const el = document.activeElement; if (!el) return null;
  const s = getComputedStyle(el);
  const rgb = value => { const m = value.match(/rgba?\(([^)]+)\)/); const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2] }; };
  const lum = c => { const f = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  let bg; for (let e = el.parentElement; e; e = e.parentElement) { const m = getComputedStyle(e).backgroundColor.match(/rgba?\(([^)]+)\)/); const p = m?.[1].split(/[ ,/]+/).filter(Boolean).map(Number); if (p && (p.length < 4 || p[3] > 0.5)) { bg = { r: p[0], g: p[1], b: p[2] }; break; } }
  bg ??= rgb(getComputedStyle(document.body).backgroundColor);
  const x = lum(rgb(s.outlineColor)), y = lum(bg);
  return { element: el.getAttribute('data-testid') ?? el.tagName, outline: `${s.outlineWidth} ${s.outlineStyle}`, ratioToBackground: Math.round(((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)) * 100) / 100 };
}
function hoverSample() {
  const el = document.querySelector('[data-testid=btn-save]'); const s = getComputedStyle(el);
  const rgb = value => { const p = value.match(/rgba?\(([^)]+)\)/)[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lum = c => { const f = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const fg = rgb(s.color), bg = rgb(s.backgroundColor);
  const x = lum(fg), y = lum(bg);
  return Math.round(((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)) * 100) / 100;
}

const browser = await chromium.launch();
const results = {};
try {
  for (const theme of THEMES) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await context.route(/^https:\/\//, r => r.abort());
    const page = await context.newPage();
    await page.addInitScript(([themeId, custom]) => { try { localStorage.setItem('beatexe.settings.v1', JSON.stringify({ themeId, customTheme: themeId === 'custom' ? custom : null })); } catch { /* blocked */ } }, [theme, LOW]);
    await page.goto(url);
    await page.getByTestId('engine-state').filter({ hasText: 'ready' }).waitFor({ timeout: 60000 });
    const sampled = await page.evaluate(sample);
    await page.hover('[data-testid=btn-save]');
    sampled.hoverButton = await page.evaluate(hoverSample);
    await page.mouse.move(0, 700);
    await page.locator('[data-testid=btn-save]').focus();
    await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab');
    sampled.focus = await page.evaluate(focusSample);
    if (shots && ['cmd', 'matrix', 'custom'].includes(theme)) await page.screenshot({ path: path.join(shots, `${label}-focus-${theme}-1280x720.png`), clip: { x: 0, y: 0, width: 1280, height: 140 } });
    results[theme] = sampled;
    await context.close();
    console.log(label, theme, JSON.stringify(sampled));
  }
} finally { await browser.close(); server.close(); }
await writeFile(out, JSON.stringify({ label, note: 'Computed-style contrast on sampled elements; not a full WCAG audit.', results }, null, 2) + '\n');
