// Build a measurement-only copy of a MusiCo:3 checkout with a render counter in
// the main shell. Used identically for the original baseline and for Next so
// re-render counts compare like with like. Never writes into the checkout's
// own dist/: the output directory is explicit.
//
// usage: node scripts/next/build-instrumented.mjs <checkout root> <outDir>
import { build } from 'vite';
import path from 'node:path';

const [root, outDir] = process.argv.slice(2).map(p => path.resolve(p));
if (!root || !outDir) throw new Error('usage: build-instrumented.mjs <root> <outDir>');

const SHELL = 'export default function App() {';
const counter = {
  name: 'next-measure-shell-counter',
  enforce: 'pre',
  transform(code, id) {
    if (!id.replace(/\\/g, '/').endsWith('/src/app/App.tsx')) return null;
    const count = code.split(SHELL).length - 1;
    if (count !== 1) throw new Error(`Expected one "${SHELL}" in ${id}, found ${count}`);
    return code.replace(SHELL, `${SHELL}\n  (globalThis as any).__shellRenders = ((globalThis as any).__shellRenders ?? 0) + 1;`);
  },
};

await build({
  root,
  configFile: path.join(root, 'vite.config.ts'),
  logLevel: 'warn',
  plugins: [counter],
  build: { outDir, emptyOutDir: true },
});
console.log(`instrumented build: ${outDir}`);
