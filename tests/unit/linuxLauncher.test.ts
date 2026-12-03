import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,copyFile,writeFile,chmod,rm} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import {steamLinuxBuildFiles} from '../../scripts/steam-config.mjs';

test('Linux launcher filters only overlay libraries and preserves args, SDK environment and exit status',async()=>{
 const dir=await mkdtemp(path.join(os.tmpdir(),'musico launcher '));
 try {
  await copyFile('desktop/launch-linux.sh',path.join(dir,'launch-musico-3.sh'));
  await writeFile(path.join(dir,'musico-3'),'#!/bin/sh\nprintf "%s\\n" "${LD_PRELOAD+x}" "${LD_PRELOAD-}" "$SteamAppId" "$@"\nexit 7\n');
  await chmod(path.join(dir,'musico-3'),0o755);
  const args=['a spaced argument','*.beat','literal $HOME; echo nope'];
  for(const [input,expected] of [[undefined,''],['',''],['/fake/32/gameoverlayrenderer.so:/fake/64/gameoverlayrenderer.so',''],['/keep-a.so:/fake/gameoverlayrenderer.so /keep-b.so','/keep-a.so:/keep-b.so'],['gameoverlayrenderer.so\t/keep.so\n/other/gameoverlayrenderer.so','/keep.so'],['/keep/gameoverlayrenderer.so.backup','/keep/gameoverlayrenderer.so.backup']] as const){
   const env:NodeJS.ProcessEnv={...process.env,SteamAppId:'5067350'};delete env.LD_PRELOAD;
   if(input!==undefined)env.LD_PRELOAD=input;
   const run=spawnSync('/bin/sh',[path.join(dir,'launch-musico-3.sh'),...args],{env,encoding:'utf8'});
   assert.equal(run.status,7);assert.deepEqual(run.stdout.trimEnd().split('\n'),[expected?'x':'',expected,'5067350',...args]);
  }
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('Linux depot assigns executable attributes to the wrapper and native helpers',()=>{
 const {depot}=steamLinuxBuildFiles({appId:'5067350',appName:'MusiCo-3',windowsDepotId:'123456',linuxDepotId:'123457'},'test');
 for(const file of ['launch-musico-3.sh','musico-3','chrome_crashpad_handler','chrome-sandbox']) assert.ok(depot.includes(`"LocalPath" "MusiCo-3/${file}"`));
});
