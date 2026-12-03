import { privateExportPath } from './export-policy.mjs';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const git = args => {
  const result = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
  if (result.status !== 0) throw new Error('Git is required to identify release source.');
  return result.stdout;
};
const { version } = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
const sourceCommit = git(['rev-parse', 'HEAD']).trim();
const dirty = !!git(['status', '--porcelain', '--untracked-files=normal']).trim();
const files = [...new Set(git(['ls-files', '-c', '-o', '--exclude-standard', '-z']).split('\0').filter(name => name && !privateExportPath(name)))].sort();
const hash = createHash('sha256');
for (const name of files) {
  hash.update(name + '\0');
  try { hash.update(await readFile(path.join(root, name))); }
  catch (error) { if (error.code !== 'ENOENT') throw error; hash.update('<deleted>'); }
  hash.update('\0');
}
const sourceSha256 = hash.digest('hex');
const buildId = `${version}+${sourceCommit.slice(0, 12)}.${sourceSha256.slice(0, 12)}${dirty ? '.dirty' : ''}`;
const info = { version, buildId, sourceCommit, dirty, sourceSha256 };
for (const directory of ['build', 'dist']) {
  await mkdir(path.join(root, directory), { recursive: true });
  await writeFile(path.join(root, directory, 'build-info.json'), JSON.stringify(info, null, 2) + '\n');
}
console.log(`Build ID: ${buildId}`);
