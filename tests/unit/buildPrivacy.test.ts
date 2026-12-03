import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, copyFile, writeFile, readFile, rm } from 'node:fs/promises';
import os from 'node:os';import path from 'node:path';import { spawnSync } from 'node:child_process';
test('build provenance excludes live private profiles but fingerprints public source changes',async()=>{
 const root=await mkdtemp(path.join(os.tmpdir(),'musico-build-privacy-'));
 const run=(cmd:string,args:string[])=>{const r=spawnSync(cmd,args,{cwd:root,encoding:'utf8'});assert.equal(r.status,0,r.stderr);};
 try{
  await mkdir(path.join(root,'scripts'));await writeFile(path.join(root,'package.json'),JSON.stringify({version:'0.2.1'}));
  await writeFile(path.join(root,'.gitignore'),'build/\ndist/\n');await writeFile(path.join(root,'public-source.txt'),'one');
  for(const file of ['build-info.mjs','export-policy.mjs'])await copyFile(path.resolve('scripts',file),path.join(root,'scripts',file));
  run('git',['init','-q']);run('git',['add','.']);run('git',['-c','user.name=Test','-c','user.email=test@local','commit','-qm','fixture']);
  run(process.execPath,['scripts/build-info.mjs']);const first=JSON.parse(await readFile(path.join(root,'build/build-info.json'),'utf8'));
  // Directory at the live socket path makes the old implementation fail EISDIR.
  await mkdir(path.join(root,'local-state/profile/SingletonSocket'),{recursive:true});await writeFile(path.join(root,'local-state/profile/private.json'),'private profile data');
  run(process.execPath,['scripts/build-info.mjs']);const second=JSON.parse(await readFile(path.join(root,'build/build-info.json'),'utf8'));assert.equal(first.sourceSha256,second.sourceSha256);
  await writeFile(path.join(root,'public-source.txt'),'two');run(process.execPath,['scripts/build-info.mjs']);const third=JSON.parse(await readFile(path.join(root,'build/build-info.json'),'utf8'));assert.notEqual(second.sourceSha256,third.sourceSha256);
 }finally{await rm(root,{recursive:true,force:true});}
});
