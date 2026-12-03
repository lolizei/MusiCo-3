// Local-only orchestration. No SteamCMD, network setup, branch activation or upload.
// Supply unpacked official Electron 44.5.1 directories for offline builds.
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile, open } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..');
const linux=process.env.BEAT_ELECTRON_LINUX_DIR,windows=process.env.BEAT_ELECTRON_WINDOWS_DIR;
assert.ok(linux && windows,'Set BEAT_ELECTRON_LINUX_DIR and BEAT_ELECTRON_WINDOWS_DIR to unpacked cached runtimes');
await mkdir(path.join(root,'release'),{recursive:true});
const runRoot=await mkdtemp(path.join(root,'release','next-rc-'));
const stages={};
async function run(label,cmd,args,cwd,env=process.env){
 console.log(label);
 const log=await open(path.join(runRoot,`${label}.log`),'w');
 try{const result=spawnSync(cmd,args,{cwd,env,stdio:['ignore',log.fd,log.fd]});assert.equal(result.status,0,`${label} failed; see ${runRoot}/${label}.log`);}finally{await log.close();}
}
for(const kind of ['next','main','playtest']){
 const prepared=spawnSync(process.execPath,['scripts/prepare-release-source.mjs',kind],{cwd:root,encoding:'utf8'});
 assert.equal(prepared.status,0,prepared.stderr);const source=prepared.stdout.trim();assert.ok(source.startsWith(path.join(root,'release')+path.sep));
 stages[kind]=path.dirname(source);
 await run(`${kind}-build`,'npm',['run','build'],source);
 await run(`${kind}-linux`,process.execPath,['node_modules/electron-builder/cli.js','--linux','--dir','--x64','--config','electron-builder-linux.cjs',`--config.electronDist=${path.resolve(linux)}`,'--config.directories.output=../linux-runtime'],source);
 if(kind==='next')continue;
 await run(`${kind}-windows`,process.execPath,['node_modules/electron-builder/cli.js','--win','--dir','--x64','--config','electron-builder-windows.cjs',`--config.electronDist=${path.resolve(windows)}`,'--config.directories.output=../windows-runtime'],source);
 await run(`${kind}-linux-share`,process.execPath,['scripts/linux-release.mjs','../linux-runtime/linux-unpacked'],source,{...process.env,BEAT_RELEASE_DIR:'../linux-share'});
 await run(`${kind}-windows-share`,process.execPath,['scripts/desktop-release.mjs','../windows-runtime/win-unpacked'],source,{...process.env,BEAT_RELEASE_DIR:'../windows-share'});
 await run(`${kind}-package-check`,process.execPath,['tests/smoke/linux-package.mjs'],source,{...process.env,BEAT_RELEASE_DIR:'../linux-share'});
}
await writeFile(path.join(runRoot,'CANDIDATES.json'),JSON.stringify({stages,uploadPerformed:false,runtimeTested:false},null,2)+'\n');
console.log(JSON.stringify({runRoot,stages}));
