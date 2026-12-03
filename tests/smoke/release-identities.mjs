// Steam-enabled release candidates: static checks only. Temporary disk profiles
// do not isolate Steam. All automated native execution uses the Next variant.
import { extractFile, getRawHeader } from '@electron/asar';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import * as PE from 'pe-library';import * as R from 'resedit';
assert.ok(process.argv.includes('--static-only'), 'Steam-enabled candidates are static-only; use SDK-disabled Next for native automation');
const stages=process.argv.slice(2).filter(a=>a!=='--static-only');assert.equal(stages.length,2);
let passed=0;const check=(name,ok)=>{assert.ok(ok,name);passed++;console.log(`PASS release: ${name}`);};
for(const [i,stage] of stages.entries()){
 const kind=i?'playtest':'main',name=i?'MusiCo-3-Playtest':'MusiCo-3';
 for(const platform of ['linux','windows']){
  const unpacked=path.resolve(stage,`${platform}-runtime`,platform==='linux'?'linux-unpacked':'win-unpacked');
  const asar=path.join(unpacked,'resources/app.asar');
  async function verify(relative){for(const e of await readdir(path.join(stage,'source',relative),{withFileTypes:true})){const f=`${relative}/${e.name}`;if(e.isDirectory())await verify(f);else if(f!=='desktop/launch-linux.sh')assert.deepEqual(extractFile(asar,f),await readFile(path.join(stage,'source',f)),`${kind}/${platform}/${f}`);}}
  await verify('desktop');await verify('dist');
  const identity=await import('data:text/javascript;base64,'+extractFile(asar,'desktop/variant.mjs').toString('base64'));
  check(`${kind}/${platform}: native identity and SDK policy`,identity.VARIANT.profileName===name&&identity.STEAM_WRITES_ENABLED===true);
  const steam=extractFile(asar,'desktop/steam-client.mjs').toString();
  check(`${kind}/${platform}: correct AppID`,steam.includes(`STEAM_APP_ID = ${i?5399950:5067350};`));
  if(i)check(`${platform}: child rewards/Cloud disabled`,steam.includes('Steam achievements are not enabled for this Playtest.')&&steam.includes("enabled: false, error: 'Playtest Cloud"));
  check(`${kind}/${platform}: exact packaged desktop/renderer source`,true);
  if(platform==='windows'){
   const res=PE.NtExecutableResource.from(PE.NtExecutable.from(await readFile(path.join(unpacked,'MusiCo-3.exe'))));
   const v=R.Resource.VersionInfo.fromEntries(res.entries)[0].getStringValues({lang:1033,codepage:1200});
   const build=JSON.parse(extractFile(asar,'dist/build-info.json'));
   check(`${kind}: Windows product metadata`,v.ProductName===identity.VARIANT.windowTitle&&v.FileDescription===identity.VARIANT.windowTitle&&v.ProductVersion===build.buildId&&v.OriginalFilename==='MusiCo-3.exe');
   check(`${kind}: approved icon bytes embedded`,res.entries.some(e=>e.type===3&&Buffer.from(e.bin).equals(extractFile(asar,'desktop/icon.png'))));
   const integrity=JSON.parse(Buffer.from(res.entries.find(e=>e.type==='INTEGRITY'&&e.id==='ELECTRONASAR').bin).toString());
   for(const record of integrity){const file=path.join(unpacked,...record.file.split('\\'));assert.equal(record.value,createHash('sha256').update(getRawHeader(file).headerString).digest('hex'));}
   check(`${kind}: ASAR integrity resource matches actual archives`,true);
  }
 }
}
console.log(`${passed}/${passed} package checks passed. No SDK/native runtime invoked.`);
