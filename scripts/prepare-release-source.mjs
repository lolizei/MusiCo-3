// Prepare an independent, auditable source checkout. Never upload or run Steam.
// Usage: node scripts/prepare-release-source.mjs main|playtest|next
import { readFile, writeFile, mkdir, mkdtemp, symlink } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import assert from 'node:assert/strict';
import { copySourceTree } from './export-policy.mjs';
import { releaseVariantFiles } from './release-variant.mjs';

const kind = process.argv[2];
assert.ok(['main', 'playtest', 'next'].includes(kind), 'Usage: main|playtest|next');
const root = path.resolve(import.meta.dirname, '..');
const run = (cmd, args, cwd = root) => {
  const result = spawnSync(cmd, args, { cwd, encoding: 'utf8' });
  if (result.status !== 0) throw new Error(`${cmd} failed: ${result.stderr}`);
  return result.stdout.trim();
};
await mkdir(path.join(root, 'release'), { recursive: true });
const stage = await mkdtemp(path.join(root, 'release', `next-${kind}-`));
const source = path.join(stage, 'source');
run('git', ['clone', '--no-hardlinks', '--no-local', '--no-checkout', root, source]);
// Populate only the index, then copy the allowlisted current working files.
// A checkout followed by overlay resurrects deleted tracked source files.
run('git', ['read-tree', 'HEAD'], source);
// Overlay working changes through the existing public-source allowlist.
await copySourceTree(root, source);
const names = ['desktop/variant.mjs', 'desktop/main.mjs', 'desktop/steam-client.mjs'];
const files = Object.fromEntries(await Promise.all(names.map(async name => [name, await readFile(path.join(source, name), 'utf8')])));
for (const [name, value] of Object.entries(releaseVariantFiles(kind, files))) await writeFile(path.join(source, name), value);
// Shared installed dependencies are tooling only and excluded by export policy.
await symlink(path.join(root, 'node_modules'), path.join(source, 'node_modules'), 'dir');
await writeFile(path.join(source, '.git/info/exclude'), '\n/node_modules\n', { flag: 'a' });
await writeFile(path.join(stage, 'PREPARATION.json'), JSON.stringify({
  variant: kind, appId: kind === 'playtest' ? 5399950 : 5067350,
  sourceCommit: run('git', ['rev-parse', 'HEAD']),
  sourceDirty: Boolean(run('git', ['status', '--porcelain'])),
  source, uploadPerformed: false, runtimeTested: false,
  note: 'Build this generated checkout; its corresponding source includes the build-time identity. Do not launch a Steam-enabled candidate against real profiles during automated checks.',
}, null, 2) + '\n');
console.log(source);
