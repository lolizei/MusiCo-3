// Build-time plugin manifest check. Runs before every `npm run build`.
// usage: node --import tsx scripts/validate-plugins.ts [extra plugin folders...]
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { manifestErrors } from '../src/plugins/manifest';

const roots = ['src/plugins/builtin', 'src/plugins/installed', 'examples/plugins'];
const folders = [
  ...roots.flatMap(root => existsSync(root) ? readdirSync(root, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => path.join(root, e.name)) : []),
  ...process.argv.slice(2),
];
const problems: string[] = [];
const ids = new Map<string, string>();
for (const folder of folders) {
  const file = path.join(folder, 'plugin.json');
  if (!existsSync(file)) { problems.push(`${folder}: missing plugin.json`); continue; }
  let manifest: unknown;
  try { manifest = JSON.parse(readFileSync(file, 'utf8')); }
  catch (error) { problems.push(`${file}: not valid JSON (${error instanceof Error ? error.message : error})`); continue; }
  for (const message of manifestErrors(manifest)) problems.push(`${file}: ${message}`);
  const id = (manifest as { id?: unknown })?.id;
  if (typeof id === 'string') {
    if (ids.has(id)) problems.push(`${file}: id "${id}" is also used by ${ids.get(id)}`);
    ids.set(id, file);
  }
  const entry = path.join(folder, 'index.ts');
  if (!existsSync(entry)) problems.push(`${folder}: missing index.ts (export default definePlugin({...}))`);
  else if (!/from '\.\/plugin\.json'/.test(readFileSync(entry, 'utf8'))) problems.push(`${entry}: import the manifest with "import manifest from './plugin.json'" so code and manifest cannot drift`);
}
if (problems.length) {
  console.error(`Plugin manifest check failed (${problems.length} problem${problems.length === 1 ? '' : 's'}):\n  - ${problems.join('\n  - ')}`);
  process.exit(1);
}
console.log(`Plugin manifests OK: ${folders.length} plugins (${[...ids.keys()].join(', ')})`);
