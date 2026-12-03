import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,symlink,rm} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
// @ts-ignore build helpers are native ESM
import {SOURCE_ENTRIES,copySourceTree,assertSafeExportTree,privateExportPath} from '../../scripts/export-policy.mjs';
test('shared source policy keeps assets and notices, excludes synthetic secrets and generated outputs',async()=>{
 const temp=await mkdtemp(path.join(os.tmpdir(),'musico-export-'));
 try{
  const root=path.join(temp,'input'),out=path.join(temp,'output');await mkdir(root);
  for(const entry of SOURCE_ENTRIES) {
   if(entry.includes('.') || entry==='LICENSE') await writeFile(path.join(root,entry),'fixture');
   else await mkdir(path.join(root,entry));
  }
  for(const file of ['examples/plugins/test/index.ts','public/icon.png','docs/LICENSE.md','docs/.env','docs/OWNER-PROVIDED-APPROVAL.png','docs/debug.log','tests/smoke/artifacts/private.txt','tests/smoke/desktop.png','desktop/cloud/users/synthetic/sync-test.json']) {
   await mkdir(path.dirname(path.join(root,file)),{recursive:true});await writeFile(path.join(root,file),'synthetic fixture');
  }
  await copySourceTree(root,out);await assertSafeExportTree(out);
  assert.equal(await readFile(path.join(out,'examples/plugins/test/index.ts'),'utf8'),'synthetic fixture');
  assert.equal(await readFile(path.join(out,'public/icon.png'),'utf8'),'synthetic fixture');
  assert.equal(await readFile(path.join(out,'docs/LICENSE.md'),'utf8'),'synthetic fixture');
  for(const file of ['docs/.env','docs/OWNER-PROVIDED-APPROVAL.png','docs/debug.log','tests/smoke/artifacts/private.txt','tests/smoke/desktop.png','desktop/cloud/users/synthetic/sync-test.json'])await assert.rejects(readFile(path.join(out,file)));
  await symlink(path.join(root,'LICENSE'),path.join(root,'public/external-link'));await assert.rejects(copySourceTree(root,path.join(temp,'linked')),/symbolic link/);
 }finally{await rm(temp,{recursive:true,force:true});}
});
test('depot validation rejects nested private files and symlinks rather than quietly shipping them',async()=>{
 const root=await mkdtemp(path.join(os.tmpdir(),'musico-depot-'));
 try{
  await writeFile(path.join(root,'LICENSE'),'fixture');await assertSafeExportTree(root);
  await mkdir(path.join(root,'nested'));await writeFile(path.join(root,'nested/loginusers.vdf'),'synthetic');await assert.rejects(assertSafeExportTree(root),/Export contains/);
  await rm(path.join(root,'nested'),{recursive:true});await symlink(path.join(root,'LICENSE'),path.join(root,'linked'));await assert.rejects(assertSafeExportTree(root),/symbolic link/);
  for(const p of ['docs\\.env.local','cloud/users/synthetic/save.json','.git/HEAD','nested/config.vdf','vendor/node_modules/lib0/.playwright-mcp/console.log','vendor/node_modules/lib0/.playwright-mcp/trace.json'])assert.equal(privateExportPath(p),true);
 }finally{await rm(root,{recursive:true,force:true});}
});

test('nested corresponding-source ZIP validation cannot be bypassed with traversal or login files',async()=>{
 const root=await mkdtemp(path.join(os.tmpdir(),'musico-archive-policy-'));
 try{
  const zip=path.join(root,'fixture-source.zip');
  for(const name of ['source/LICENSE','source/docs/.env.local','../escape','source/config.vdf','source/docs/OWNER-PROVIDED-APPROVAL.png']) {
   const result=spawnSync('python3',['-c','import zipfile,sys; z=zipfile.ZipFile(sys.argv[1],"w"); z.writestr(sys.argv[2],"synthetic fixture"); z.close()',zip,name]);assert.equal(result.status,0);
   if(name==='source/LICENSE')await assertSafeExportTree(root);else await assert.rejects(assertSafeExportTree(root),/archive validation/);
  }
 }finally{await rm(root,{recursive:true,force:true});}
});
