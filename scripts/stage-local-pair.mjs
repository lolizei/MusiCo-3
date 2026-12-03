// Assemble immutable local main candidates for review/Playtest derivation. No Steam writes.
import assert from 'node:assert/strict';
import {readFile,mkdir,mkdtemp,cp,readdir,writeFile} from 'node:fs/promises';
import path from 'node:path';import {spawnSync} from 'node:child_process';import {createHash} from 'node:crypto';
import {extractFile} from '@electron/asar';import {assertSafeExportTree} from './export-policy.mjs';
assert.equal(process.argv.length,5,'Usage: node scripts/stage-local-pair.mjs LINUX_SHARE WINDOWS_SHARE OUTPUT_PARENT');
const [linux,windows,parent]=process.argv.slice(2).map(p=>path.resolve(p));
const lm=JSON.parse(await readFile(path.join(linux,'BUILD-MANIFEST.json'),'utf8'));
const wm=JSON.parse(await readFile(path.join(windows,'BUILD-MANIFEST.json'),'utf8'));
for(const key of ['version','buildId','sourceCommit','sourceSha256','dirty']) assert.equal(lm[key],wm[key],`matching ${key}`);
// Verify original share artifacts before extracting/copying; never modify them.
const hash=b=>createHash('sha256').update(b).digest('hex');
for(const [dir,manifest] of [[linux,lm],[windows,wm]]) for(const [file,sha] of Object.entries(manifest.archives)) assert.equal(hash(await readFile(path.join(dir,file))),sha,file);
const pkg=JSON.parse(await readFile(path.join(linux,'PACKAGE.json'),'utf8'));
await mkdir(parent,{recursive:true});const output=await mkdtemp(path.join(parent,'main-local-'));
await cp(path.resolve(linux,pkg.content),path.join(output,'content'),{recursive:true});
const zip=Object.keys(wm.archives).find(n=>n.endsWith('-windows-x64.zip'));assert.ok(zip);
const result=spawnSync(process.env.BEAT_BUILD_PYTHON||'python3',[path.resolve('scripts/extract-zip.py'),path.join(windows,zip),path.join(output,'extracted')],{stdio:'inherit'});assert.equal(result.status,0);
await cp(path.join(output,'extracted/MusiCo-3-Windows'),path.join(output,'windows-content'),{recursive:true});
const contentHashes={};
for(const dir of ['content','windows-content']) {
 const root=path.join(output,dir);await assertSafeExportTree(root);
 const info=JSON.parse(extractFile(path.join(root,'MusiCo-3/resources/app.asar'),'dist/build-info.json'));
 assert.equal(info.buildId,lm.buildId);assert.equal(info.sourceSha256,lm.sourceSha256);
 const hashes={};async function walk(folder){for(const e of await readdir(folder,{withFileTypes:true})){const file=path.join(folder,e.name);if(e.isDirectory())await walk(file);else hashes[path.relative(root,file)]=hash(await readFile(file));}}
 await walk(root);contentHashes[dir]=hashes;
}
const {version,buildId,sourceCommit,sourceSha256,dirty}=lm;
await writeFile(path.join(output,'PREPARATION.json'),JSON.stringify({version,buildId,sourceCommit,sourceSha256,dirty,appId:'5067350',phase:'local-candidate',uploadPerformed:false,SetLive:'',contentHashes},null,2)+'\n');
console.log(output);
