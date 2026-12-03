// Stage reviewed files only. This script never invokes SteamCMD or changes Steam.
import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, readFile, writeFile, readdir, chmod } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { nextUploadVdfs } from './next-upload-vdf.mjs';
import { extractFile } from '@electron/asar';
import { assertSafeExportTree } from './export-policy.mjs';
const [mainStage, childStage] = process.argv.slice(2).map(x => path.resolve(x));
assert.ok(mainStage && childStage, 'Usage: <main-candidate-stage> <playtest-candidate-stage>');
const root = path.resolve(import.meta.dirname, '..');
const hash = async file => { const h=createHash('sha256'); for await(const b of createReadStream(file))h.update(b);return h.digest('hex'); };
const candidates=[];
for(const [kind,stage] of [['main',mainStage],['playtest',childStage]]){
 const info={kind,stage};
 for(const platform of ['linux','windows']){
  const share=path.join(stage,`${platform}-share`), manifest=JSON.parse(await readFile(path.join(share,'BUILD-MANIFEST.json'),'utf8'));
  for(const [name,expected] of Object.entries(manifest.archives))assert.equal(await hash(path.join(share,name)),expected,`Changed candidate archive: ${name}`);
  info[platform]={share,manifest};
 }
 assert.equal(info.linux.manifest.buildId,info.windows.manifest.buildId);
 candidates.push(info);
}
await mkdir(path.join(root,'release'),{recursive:true});
const stage=await mkdtemp(path.join(root,'release','steam-next-'));
await mkdir(path.join(stage,'scripts'));await mkdir(path.join(stage,'build-output'));
for(const c of candidates)for(const platform of ['linux','windows']){
 let content;
 if(platform==='linux'){
  const pkg=JSON.parse(await readFile(path.join(c[platform].share,'PACKAGE.json'),'utf8'));
  assert.match(pkg.content,/^source-[^/\\]+\/content$/);
  content=path.join(c[platform].share,pkg.content);
 }else{
  const dirs=(await readdir(c[platform].share)).filter(n=>/^source-[^/\\]+$/.test(n));assert.equal(dirs.length,1);
  content=path.join(c[platform].share,dirs[0],'MusiCo-3-Windows');
 }
 const asar=path.join(content,'MusiCo-3/resources/app.asar');
 const identity=await import('data:text/javascript;base64,'+extractFile(asar,'desktop/variant.mjs').toString('base64'));
 assert.equal(identity.VARIANT.id,c.kind);assert.equal(identity.STEAM_WRITES_ENABLED,true);
 assert.ok(extractFile(asar,'desktop/steam-client.mjs').toString().includes(`STEAM_APP_ID = ${c.kind==='main'?5067350:5399950};`));
 await assertSafeExportTree(content);
 const dest=path.join(stage,'content',c.kind,platform);await cp(content,dest,{recursive:true});
 if(platform==='linux')for(const file of ['launch-musico-3.sh','musico-3','chrome_crashpad_handler','chrome-sandbox'])await chmod(path.join(dest,'MusiCo-3',file),0o755);
}
await assertSafeExportTree(path.join(stage,'content'));
const files=nextUploadVdfs(candidates[0].linux.manifest.buildId,candidates[1].linux.manifest.buildId);
for(const [name,text] of Object.entries(files))await writeFile(path.join(stage,'scripts',name),text);
const hashes={};
async function walk(dir){for(const e of await readdir(dir,{withFileTypes:true})){const file=path.join(dir,e.name);if(e.isDirectory())await walk(file);else hashes[path.relative(stage,file)]=await hash(file);}}
await walk(path.join(stage,'content'));await walk(path.join(stage,'scripts'));
await writeFile(path.join(stage,'UPLOAD-PROPOSAL.json'),JSON.stringify({
 phase:'local-candidate',uploadPerformed:false,previewExecuted:false,SetLive:'',
 proposedTestingBranch:'next-rc-20261028',branchExists:false,branchCreationRequiresApproval:true,
 apps:[{appId:5067350,depots:[5067351,5067352],rollbackBuild:26133875},{appId:5399950,depots:[5399951],rollbackBuild:26133882}],
 candidates,hashes,approvalRequired:['SteamCMD preview/upload','Create or activate testing branch','Achievement/stat metadata additions and combined publication diff'],
 pendingAcceptance:['Windows runtime','Human listening/output devices','Installed Steam rewards/account isolation','Real Windows-Linux-Windows Cloud transport'],
},null,2)+'\n');
console.log(stage);
