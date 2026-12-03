// Production bundle report for the comparison: chunk sizes (raw + gzip) and,
// for the entry chunk, which source packages its bytes come from.
//
// usage: node scripts/next/bundle-report.mjs <checkout root> <out.json>
// Builds once with source maps into a temporary directory; the checkout's own
// dist/ is not touched.
import { build } from 'vite';
import { SourceMapConsumer } from 'source-map-js';
import { gzipSync } from 'node:zlib';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const [rootArg, out] = process.argv.slice(2);
const root = path.resolve(rootArg);
const outDir = await mkdtemp(path.join(os.tmpdir(), 'musico-bundle-'));
try {
  const started = Date.now();
  await build({ root, configFile: path.join(root, 'vite.config.ts'), logLevel: 'warn', build: { outDir, emptyOutDir: true, sourcemap: true } });
  const buildMs = Date.now() - started;
  const assets = path.join(outDir, 'assets');
  const index = await readFile(path.join(outDir, 'index.html'), 'utf8');
  const entryName = index.match(/assets\/(index-[^"]+\.js)/)?.[1];
  const chunks = [];
  for (const name of (await readdir(assets)).sort()) {
    if (name.endsWith('.map')) continue;
    const bytes = await readFile(path.join(assets, name));
    chunks.push({ name: name.replace(/-[A-Za-z0-9_-]{8}(?=\.)/, ''), file: name, kB: +(bytes.length / 1000).toFixed(2), gzipKB: +(gzipSync(bytes).length / 1000).toFixed(2), entry: name === entryName });
  }
  // Attribute entry-chunk bytes to source packages via the source map.
  const packages = {};
  if (entryName) {
    const code = await readFile(path.join(assets, entryName), 'utf8');
    const map = new SourceMapConsumer(JSON.parse(await readFile(path.join(assets, entryName + '.map'), 'utf8')));
    const lines = code.split('\n');
    const mappings = [];
    map.eachMapping(m => mappings.push(m));
    mappings.sort((a, b) => a.generatedLine - b.generatedLine || a.generatedColumn - b.generatedColumn);
    for (let i = 0; i < mappings.length; i++) {
      const m = mappings[i], next = mappings[i + 1];
      const end = next && next.generatedLine === m.generatedLine ? next.generatedColumn : lines[m.generatedLine - 1].length;
      const source = m.source ?? '(unmapped)';
      const key = source.includes('node_modules/') ? source.split('node_modules/').pop().split('/').slice(0, source.split('node_modules/').pop().startsWith('@') ? 2 : 1).join('/') : source.replace(/^.*?\/src\//, 'src/').split('/').slice(0, 2).join('/');
      packages[key] = (packages[key] ?? 0) + Math.max(0, end - m.generatedColumn);
    }
  }
  const total = chunks.reduce((s, c) => s + c.kB, 0);
  const js = chunks.filter(c => /\.(m?js)$/.test(c.file));
  const report = {
    root, buildMs, totalKB: +total.toFixed(1), jsKB: +js.reduce((s, c) => s + c.kB, 0).toFixed(1),
    entryKB: chunks.find(c => c.entry)?.kB ?? null, entryGzipKB: chunks.find(c => c.entry)?.gzipKB ?? null,
    chunksOver500kB: chunks.filter(c => c.kB > 500).map(c => c.name),
    chunks,
    entryByPackageKB: Object.fromEntries(Object.entries(packages).sort((a, b) => b[1] - a[1]).slice(0, 30).map(([k, v]) => [k, +(v / 1000).toFixed(1)])),
  };
  await writeFile(out, JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ buildMs, totalKB: report.totalKB, entryKB: report.entryKB, entryGzipKB: report.entryGzipKB, chunks: chunks.length, over500: report.chunksOver500kB }, null, 1));
} finally { await rm(outDir, { recursive: true, force: true }); }
