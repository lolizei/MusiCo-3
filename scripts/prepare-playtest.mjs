// Derive an isolated Playtest from an immutable, verified main-app depot pair.
// Does not upload, activate branches, publish Steam metadata or touch user data.
import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, readFile, writeFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { extractAll, extractFile, createPackage, listPackage, uncache } from '@electron/asar';
import { assertSafeExportTree } from './export-policy.mjs';

export const PLAYTEST_APP_ID = 5399950;
export const PROFILE_NAME = 'MusiCo-3-Playtest';
const sha = data => createHash('sha256').update(data).digest('hex');
const replaceOnce = (source, before, after) => {
  assert.equal(source.split(before).length, 2, `Expected exactly one patch target: ${before}`);
  return source.replace(before, after);
};
export function playtestDesktop(name, source) {
  if (name === 'desktop/main.mjs') {
    source = replaceOnce(source, "path.join(app.getPath('appData'), 'MusiCo-3')", `path.join(app.getPath('appData'), '${PROFILE_NAME}')`);
    source = replaceOnce(source, "app.setName('MusiCo-3');", `app.setName('${PROFILE_NAME}');`);
    source = replaceOnce(source, "app.setAppUserModelId('io.github.lolizei.musico3');", "app.setAppUserModelId('io.github.lolizei.musico3.playtest');");
    if (source.includes("app.setDesktopName('musico-3.desktop')")) source = replaceOnce(source, "app.setDesktopName('musico-3.desktop')", "app.setDesktopName('musico-3-playtest.desktop')");
    source = replaceOnce(source, 'title: `MusiCo-3 — ${buildId}`', 'title: `MusiCo-3 Playtest — ${buildId}`');
    return replaceOnce(source, 'getAppId: () => 5067350', `getAppId: () => ${PLAYTEST_APP_ID}`);
  }
  assert.equal(name, 'desktop/steam-client.mjs');
  source = replaceOnce(source, 'export const STEAM_APP_ID = 5067350;', `export const STEAM_APP_ID = ${PLAYTEST_APP_ID};`);
  source = replaceOnce(source, 'submitAchievements: (ids, progress = {}) => {', "submitAchievements: (ids, progress = {}) => {\n        throw new Error('Steam achievements are not enabled for this Playtest. Main app rewards are unchanged.');");
  return replaceOnce(source, 'enabled: client.cloud.isEnabledForAccount() && client.cloud.isEnabledForApp(), error: null', "enabled: false, error: 'Playtest Cloud sync is not configured. Saves stay in the separate Playtest profile.'");
}

export async function preparePlaytest(baseline, outputParent, { localCandidate = false } = {}) {
  const meta = JSON.parse(await readFile(path.join(baseline, 'PREPARATION.json'), 'utf8'));
  assert.equal(String(meta.appId), '5067350');
  if (localCandidate) {
    assert.equal(meta.phase, 'local-candidate');
    assert.equal(meta.uploadPerformed, false);
    assert.equal(meta.SetLive, '');
  } else {
    const receipt = JSON.parse(await readFile(path.join(baseline, 'UPLOAD_RESULT.json'), 'utf8'));
    assert.ok(JSON.stringify(receipt).includes('26126447'), 'Expected verified main upload receipt; use --local-candidate for a fresh unuploaded pair');
  }
  assert.deepEqual(Object.keys(meta.contentHashes).sort(), ['content', 'windows-content']);
  const baselineBuild = localCandidate ? null : '26126447';
  // Fail closed if any original depot file has changed since preparation.
  for (const [dir, files] of Object.entries(meta.contentHashes)) {
    for (const [name, expected] of Object.entries(files)) {
      assert.equal(sha(await readFile(path.join(baseline, dir, name))), expected, `${dir}/${name}`);
    }
  }
  await mkdir(outputParent, { recursive: true });
  const output = await mkdtemp(path.join(outputParent, 'playtest-5399950-20261022-'));
  const info = { version: meta.version, buildId: `${meta.buildId}.playtest5399950`, sourceCommit: meta.sourceCommit, dirty: true, sourceSha256: meta.sourceSha256, derivedFromMainBuild: baselineBuild, variant: 'playtest', steamAppId: PLAYTEST_APP_ID, profile: PROFILE_NAME, derivation: 'Exact pinned main renderer/runtime; reviewed native identity and isolation patches. Original sourceSha256 identifies baseline, not derivative.' };
  const patchHashes = {};
  const runPython = args => {
    const result = spawnSync(process.env.BEAT_BUILD_PYTHON || 'python3', args, { encoding: 'utf8' });
    if (result.status !== 0) throw new Error(`Playtest source archive operation failed: ${result.stderr}`);
  };
  for (const dir of ['content', 'windows-content']) {
    const destination = path.join(output, dir);
    await cp(path.join(baseline, dir), destination, { recursive: true });
    const archive = path.join(destination, 'MusiCo-3/resources/app.asar');
    const work = path.join(output, `work-${dir}`);
    extractAll(archive, work);
    const patches = {};
    for (const name of ['desktop/main.mjs', 'desktop/steam-client.mjs']) {
      const original = await readFile(path.join(work, name), 'utf8');
      patches[name] = playtestDesktop(name, original);
      await writeFile(path.join(work, name), patches[name]);
    }
    await writeFile(path.join(work, 'dist/build-info.json'), JSON.stringify(info, null, 2) + '\n');
    await createPackage(work, archive);
    uncache(archive);
    const originalArchive = path.join(baseline, dir, 'MusiCo-3/resources/app.asar');
    const allowed = new Set(['desktop/main.mjs', 'desktop/steam-client.mjs', 'dist/build-info.json']);
    assert.deepEqual(listPackage(archive), listPackage(originalArchive));
    let identical = 0;
    for (const name of listPackage(archive)) {
      const relative = name.replace(/^\//, '');
      // Directory entries cannot be extracted as files.
      const entry = (await import('@electron/asar')).statFile(archive, relative);
      if (entry.files) continue;
      if (!allowed.has(relative)) {
        assert.ok(extractFile(archive, relative).equals(extractFile(originalArchive, relative)), relative);
        identical++;
      }
    }
    const sources = (await readdir(destination)).filter(name => /-source\.zip$/.test(name));
    assert.equal(sources.length, 1);
    const sourceZip = path.join(destination, sources[0]);
    // Preserve all corresponding dependency sources/notices. Only replace the
    // same two native sources and build metadata; check original source equality.
    const patchFile = path.join(output, `patch-${dir}.json`);
    const originalSources = Object.fromEntries(Object.keys(patches).map(name => [name, extractFile(originalArchive, name).toString()]));
    await writeFile(patchFile, JSON.stringify({ patches, originalSources, info }));
    runPython(['-c', `import json,zipfile,sys,os
p=json.load(open(sys.argv[2])); target=sys.argv[1]; temp=target+'.tmp'
with zipfile.ZipFile(target) as src, zipfile.ZipFile(temp,'w',zipfile.ZIP_DEFLATED) as dst:
 names=src.namelist()
 for name,old in p['originalSources'].items():
  matches=[n for n in names if n.endswith('/'+name) or n==name]
  assert len(matches)==1, name
  assert src.read(matches[0]).decode()==old, name
 for z in src.infolist():
  data=src.read(z.filename)
  for name,value in p['patches'].items():
   if z.filename.endswith('/'+name) or z.filename==name: data=value.encode()
  if z.filename.endswith('/build/build-info.json') or z.filename=='build/build-info.json': data=(json.dumps(p['info'],indent=2)+'\\n').encode()
  dst.writestr(z,data)
 dst.writestr('MusiCo-3-source/PLAYTEST_VARIANT.json',json.dumps(p['info'],indent=2)+'\\n')
os.replace(temp,target)`, sourceZip, patchFile]);
    await assertSafeExportTree(destination);
    const hashes = {};
    async function walk(folder) {
      for (const e of await readdir(folder, { withFileTypes: true })) {
        const file = path.join(folder, e.name);
        if (e.isDirectory()) await walk(file);
        else if (!['BUILD-MANIFEST.json'].includes(path.relative(destination, file))) hashes[path.relative(destination, file)] = sha(await readFile(file));
      }
    }
    await walk(destination);
    const manifest = { ...info, baselineBuild, modifiedAppFiles: [...allowed], unchangedAppFiles: identical, hashes };
    await writeFile(path.join(destination, 'BUILD-MANIFEST.json'), JSON.stringify(manifest, null, 2)+'\n');
    patchHashes[dir] = { asarSha256: sha(await readFile(archive)), sourceZipSha256: sha(await readFile(sourceZip)), unchangedAppFiles: identical };
  }
  await writeFile(path.join(output, 'PLAYTEST-PREPARATION.json'), JSON.stringify({ ...info, baseline: path.resolve(baseline), patchHashes, mainBuildUnchanged: true, uploaded: false, steamRuntimeVerified: false, cloudConfigured: false, achievementsConfigured: false, output }, null, 2)+'\n');
  console.log(`Prepared Playtest only: ${output}\n${info.buildId}\nNo upload, branch activation or publication.`);
  return output;
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  assert.ok(process.argv.length === 4 || (process.argv.length === 5 && process.argv[4] === '--local-candidate'), 'Usage: node scripts/prepare-playtest.mjs BASELINE_STAGE OUTPUT_PARENT [--local-candidate]');
  await preparePlaytest(path.resolve(process.argv[2]), path.resolve(process.argv[3]), {localCandidate: process.argv[4] === '--local-candidate'});
}
