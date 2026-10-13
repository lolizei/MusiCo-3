import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { extractFile, listPackage } from '@electron/asar';

export async function writeBuildManifest(release, platform, arch, archiveNames, asar) {
  const info = JSON.parse(extractFile(asar, 'dist/build-info.json'));
  const payload = createHash('sha256');
  for (const name of listPackage(asar).filter(name => /\.[^/]+$/.test(name)).sort()) {
    const relative = name.replaceAll('\\', '/').replace(/^\/+/, '');
    payload.update(relative + '\0');
    payload.update(extractFile(asar, relative));
    payload.update('\0');
  }
  const archives = {};
  for (const name of archiveNames) archives[name] = createHash('sha256').update(await readFile(path.join(release, name))).digest('hex');
  const manifest = { ...info, platform, architecture: arch, appPayloadSha256: payload.digest('hex'), archives };
  await writeFile(path.join(release, 'BUILD-MANIFEST.json'), JSON.stringify(manifest, null, 2) + '\n');
  return manifest;
}
