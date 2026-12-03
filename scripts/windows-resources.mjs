// Local unsigned PE resource editing. No Wine, signing service or network needed.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import * as PE from 'pe-library';
import * as ResEdit from 'resedit';
import { VARIANT } from '../desktop/variant.mjs';

export function windowsResources(binary, icon, { name, version, buildId }) {
  assert.equal(icon.readUInt32BE(0), 0x89504e47);
  const width = icon.readUInt32BE(16), height = icon.readUInt32BE(20);
  assert.equal(width, 256); assert.equal(height, 256);
  const exe = PE.NtExecutable.from(binary); // Refuse signed inputs; never silently strip a signature.
  const resources = PE.NtExecutableResource.from(exe);
  const preserved = resources.entries.filter(e => ![3, 14, 16].includes(e.type)).map(e => ({ ...e, bin: Buffer.from(e.bin) }));
  for (const group of ResEdit.Resource.IconGroupEntry.fromEntries(resources.entries)) {
    ResEdit.Resource.IconGroupEntry.replaceIconsForResource(resources.entries, group.id, group.lang, [ResEdit.Data.RawIconItem.from(icon, width, height, 32)]);
  }
  const [major, minor, patch] = version.split('.').map(Number);
  const infos = ResEdit.Resource.VersionInfo.fromEntries(resources.entries);
  assert.ok(infos.length, 'Expected a version resource');
  for (const info of infos) {
    info.setFileVersion(major, minor, patch, 0, 1033);
    info.setProductVersion(major, minor, patch, 0, 1033);
    for (const language of info.getAvailableLanguages()) info.setStringValues(language, {
      CompanyName: 'irgendjemand', FileDescription: name, ProductName: name,
      OriginalFilename: 'MusiCo-3.exe', InternalName: 'MusiCo-3', ProductVersion: buildId,
    });
    info.outputToResourceEntries(resources.entries);
  }
  resources.outputResource(exe);
  const result = Buffer.from(exe.generate());
  const check = PE.NtExecutableResource.from(PE.NtExecutable.from(result));
  for (const old of preserved) {
    const entry = check.entries.find(e => e.type === old.type && e.id === old.id && e.lang === old.lang);
    assert.ok(entry && Buffer.from(entry.bin).equals(old.bin), `Resource changed unexpectedly: ${old.type}/${old.id}`);
  }
  assert.ok(check.entries.some(e => e.type === 3 && Buffer.from(e.bin).equals(icon)), 'Approved PNG must be embedded unchanged');
  return result;
}
export async function applyWindowsResources(appOutDir) {
  const root = path.resolve(import.meta.dirname, '..');
  const file = path.join(appOutDir, 'MusiCo-3.exe');
  const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
  const info = JSON.parse(await readFile(path.join(root, 'dist/build-info.json'), 'utf8'));
  const output = windowsResources(await readFile(file), await readFile(path.join(root, 'desktop/icon.png')), { name: VARIANT.windowTitle, version: pkg.version, buildId: info.buildId });
  await writeFile(file, output);
}
