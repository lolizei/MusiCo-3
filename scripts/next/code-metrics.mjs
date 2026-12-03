// Source size metrics for the comparison. Lines alone mislead in this code
// base (many single-line modules), so bytes are reported too.
// usage: node scripts/next/code-metrics.mjs <checkout root> <out.json>
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const [rootArg, out] = process.argv.slice(2);
const root = path.resolve(rootArg);
const files = [];
async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(file);
    else if (/\.(tsx?|css|m?js)$/.test(entry.name)) {
      const text = await readFile(file, 'utf8');
      const lines = text.split('\n');
      files.push({ file: path.relative(root, file), lines: lines.length - (text.endsWith('\n') ? 1 : 0), bytes: Buffer.byteLength(text), longestLine: Math.max(...lines.map(l => l.length)) });
    }
  }
}
await walk(path.join(root, 'src'));
const app = files.find(f => f.file === path.join('src', 'app', 'App.tsx'));
const report = {
  root,
  appTsx: app,
  srcFiles: files.length,
  srcLines: files.reduce((s, f) => s + f.lines, 0),
  srcBytes: files.reduce((s, f) => s + f.bytes, 0),
  largestByLines: [...files].sort((a, b) => b.lines - a.lines).slice(0, 15),
  largestByBytes: [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 15),
};
let over = 0;
for (const f of files) over += (await readFile(path.join(root, f.file), 'utf8')).split('\n').filter(l => l.length > 200).length;
report.linesOver200Chars = over;
await writeFile(out, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ app: report.appTsx, srcFiles: report.srcFiles, srcLines: report.srcLines, srcBytes: report.srcBytes, linesOver200Chars: over }, null, 1));
